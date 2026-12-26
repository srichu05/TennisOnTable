import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { AppError } from '../middleware/errorHandler.js';

const recordPointResultSchema = z.object({
  match_status: z.enum(['in_progress', 'completed']),
  set_completed: z.boolean(),
  match_completed: z.boolean(),
  current_set_id: z.string(),
  new_set_id: z.string().nullable(),
  tournament_id: z.string(),
});

const undoPointResultSchema = z.object({
  success: z.boolean(),
  restored_set_id: z.string().nullable(),
  previous_set_restored: z.boolean(),
  tournament_id: z.string(),
});

async function lockMatch(tx: Prisma.TransactionClient, matchId: string): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "matches" WHERE "id" = ${matchId}::uuid FOR UPDATE`;
}

async function findCommandResult<T>(
  tx: Prisma.TransactionClient,
  matchId: string,
  idempotencyKey: string,
  commandType: string,
  schema: z.ZodType<T>
): Promise<T | null> {
  const command = await tx.matchCommand.findUnique({
    where: {
      match_id_idempotency_key: {
        match_id: matchId,
        idempotency_key: idempotencyKey,
      },
    },
  });
  if (!command) return null;
  if (command.command_type !== commandType) {
    throw new AppError('Idempotency key was already used for a different action', 409, 'IDEMPOTENCY_KEY_REUSED');
  }

  const parsed = schema.safeParse(command.result);
  if (!parsed.success) {
    throw new Error('Stored match command result is invalid');
  }
  return parsed.data;
}

async function verifyMatchOrganizer(
  tx: Prisma.TransactionClient,
  matchId: string,
  userId: string
) {
  const match = await tx.match.findUnique({
    where: { id: matchId },
    include: {
      tournament: true,
    },
  });

  if (!match) {
    throw new AppError('Match not found', 404, 'NOT_FOUND');
  }

  if (match.tournament.organizer_id !== userId) {
    throw new AppError(
      'Unauthorized: Only tournament organizer can manage this match',
      403,
      'FORBIDDEN'
    );
  }

  return match;
}

async function applyMatchCompletionStats(
  tx: Prisma.TransactionClient,
  match: {
    player1_id: string | null;
    player2_id: string | null;
    team1_id: string | null;
    team2_id: string | null;
  },
  winnerSide: 'player1' | 'player2',
  delta: 1 | -1
) {
  if (match.player1_id) {
    await tx.participant.update({
      where: { id: match.player1_id },
      data: {
        matches_played: { increment: delta },
        ...(winnerSide === 'player1' ? { matches_won: { increment: delta } } : {}),
      },
    });
  }

  if (match.player2_id) {
    await tx.participant.update({
      where: { id: match.player2_id },
      data: {
        matches_played: { increment: delta },
        ...(winnerSide === 'player2' ? { matches_won: { increment: delta } } : {}),
      },
    });
  }

  if (match.team1_id) {
    await tx.team.update({
      where: { id: match.team1_id },
      data: {
        matches_played: { increment: delta },
        ...(winnerSide === 'player1' ? { matches_won: { increment: delta } } : {}),
      },
    });
  }

  if (match.team2_id) {
    await tx.team.update({
      where: { id: match.team2_id },
      data: {
        matches_played: { increment: delta },
        ...(winnerSide === 'player2' ? { matches_won: { increment: delta } } : {}),
      },
    });
  }
}

export async function startMatch(matchId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    await lockMatch(tx, matchId);
    const existing = await verifyMatchOrganizer(tx, matchId, userId);

    if (existing.status !== 'scheduled') {
      throw new AppError('Match not found or already started', 400, 'ALREADY_STARTED');
    }

    const updatedMatch = await tx.match.update({
      where: { id: matchId },
      data: {
        status: 'in_progress',
        actual_start_time: new Date(),
      },
    });

    const existingSet = await tx.matchSet.findFirst({
      where: { match_id: matchId, set_number: 1 },
    });

    if (!existingSet) {
      await tx.matchSet.create({
        data: {
          match_id: matchId,
          set_number: 1,
          started_at: new Date(),
        },
      });
    }

    await tx.activity.create({
      data: {
        type: 'match_started',
        description: 'Match started',
        match_id: matchId,
        tournament_id: existing.tournament_id,
        created_by: userId,
      },
    });

    return updatedMatch;
  });
}

export async function toggleMatchPause(matchId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    await lockMatch(tx, matchId);
    const match = await verifyMatchOrganizer(tx, matchId, userId);

    if (match.status === 'in_progress') {
      return tx.match.update({
        where: { id: matchId },
        data: { status: 'paused' },
      });
    }

    if (match.status === 'paused') {
      return tx.match.update({
        where: { id: matchId },
        data: { status: 'in_progress' },
      });
    }

    throw new AppError(
      `Match cannot be paused/resumed in current status: ${match.status}`,
      400,
      'INVALID_MATCH_STATUS'
    );
  });
}

export async function recordPoint(
  matchId: string,
  userId: string,
  scorer: 'player1' | 'player2',
  idempotencyKey: string,
  pointsToWinOverride?: number,
  setsToWinOverride?: number
) {
  return prisma.$transaction(async (tx) => {
    await lockMatch(tx, matchId);
    const match = await verifyMatchOrganizer(tx, matchId, userId);

    const previousResult = await findCommandResult(
      tx,
      matchId,
      idempotencyKey,
      'record_point',
      recordPointResultSchema
    );
    if (previousResult) return previousResult;

    if (match.status !== 'in_progress') {
      throw new AppError('Match is not currently in progress', 400, 'MATCH_NOT_IN_PROGRESS');
    }

    const pointsToWin = pointsToWinOverride ?? match.tournament.points_per_set ?? 11;
    const setsToWin =
      setsToWinOverride ?? Math.ceil((match.tournament.number_of_sets || 5) / 2);

    const currentSet = await tx.matchSet.findFirst({
      where: { match_id: matchId, winner_id: null },
      orderBy: { set_number: 'desc' },
    });

    if (!currentSet) {
      throw new AppError('No active set found for this match', 400, 'NO_ACTIVE_SET');
    }

    const newP1Score = currentSet.player1_score + (scorer === 'player1' ? 1 : 0);
    const newP2Score = currentSet.player2_score + (scorer === 'player2' ? 1 : 0);
    const isDeuce = newP1Score >= pointsToWin - 1 && newP2Score >= pointsToWin - 1;

    const lastPoint = await tx.matchPoint.findFirst({
      where: { set_id: currentSet.id },
      orderBy: { point_number: 'desc' },
      select: { point_number: true },
    });
    const pointNumber = (lastPoint?.point_number ?? 0) + 1;

    await tx.matchPoint.create({
      data: {
        match_id: matchId,
        set_id: currentSet.id,
        point_number: pointNumber,
        scorer,
        player1_score_after: newP1Score,
        player2_score_after: newP2Score,
        is_deuce: isDeuce,
      },
    });

    await tx.matchSet.update({
      where: { id: currentSet.id },
      data: {
        player1_score: newP1Score,
        player2_score: newP2Score,
      },
    });

    let setCompleted = false;
    let matchCompleted = false;
    let newSetId: string | null = null;
    let matchStatus: 'in_progress' | 'completed' = 'in_progress';

    let setWinner: 'player1' | 'player2' | null = null;
    if (newP1Score >= pointsToWin && newP1Score - newP2Score >= 2) {
      setWinner = 'player1';
    } else if (newP2Score >= pointsToWin && newP2Score - newP1Score >= 2) {
      setWinner = 'player2';
    }

    if (setWinner) {
      setCompleted = true;
      const now = new Date();
      const durationSeconds = currentSet.started_at
        ? Math.max(0, Math.round((now.getTime() - currentSet.started_at.getTime()) / 1000))
        : 0;

      await tx.matchSet.update({
        where: { id: currentSet.id },
        data: {
          winner_id: setWinner,
          ended_at: now,
          duration_seconds: durationSeconds,
        },
      });

      const completedSets = await tx.matchSet.findMany({
        where: { match_id: matchId, winner_id: { not: null } },
        select: { winner_id: true },
      });

      const p1Sets = completedSets.filter((s) => s.winner_id === 'player1').length;
      const p2Sets = completedSets.filter((s) => s.winner_id === 'player2').length;

      let matchWinner: 'player1' | 'player2' | null = null;
      if (p1Sets >= setsToWin) {
        matchWinner = 'player1';
      } else if (p2Sets >= setsToWin) {
        matchWinner = 'player2';
      }

      if (matchWinner) {
        matchCompleted = true;
        matchStatus = 'completed';

        await tx.match.update({
          where: { id: matchId },
          data: {
            status: 'completed',
            end_time: now,
            winner_id: matchWinner,
          },
        });

        await applyMatchCompletionStats(tx, match, matchWinner, 1);

        await tx.activity.create({
          data: {
            type: 'match_completed',
            description: 'Match completed',
            match_id: matchId,
            tournament_id: match.tournament_id,
            created_by: userId,
          },
        });
      } else {
        const nextSet = await tx.matchSet.create({
          data: {
            match_id: matchId,
            set_number: currentSet.set_number + 1,
            started_at: now,
          },
        });
        newSetId = nextSet.id;
      }
    }

    const result = {
      match_status: matchStatus,
      set_completed: setCompleted,
      match_completed: matchCompleted,
      current_set_id: currentSet.id,
      new_set_id: newSetId,
      tournament_id: match.tournament_id,
    };

    await tx.matchCommand.create({
      data: {
        match_id: matchId,
        idempotency_key: idempotencyKey,
        command_type: 'record_point',
        result,
      },
    });

    return result;
  });
}

export async function undoLastPoint(matchId: string, userId: string, idempotencyKey: string) {
  return prisma.$transaction(async (tx) => {
    await lockMatch(tx, matchId);
    const match = await verifyMatchOrganizer(tx, matchId, userId);

    const previousResult = await findCommandResult(
      tx,
      matchId,
      idempotencyKey,
      'undo_point',
      undoPointResultSchema
    );
    if (previousResult) return previousResult;

    const currentSet = await tx.matchSet.findFirst({
      where: { match_id: matchId, winner_id: null },
      orderBy: { set_number: 'desc' },
    });

    const lastPoint = await tx.matchPoint.findFirst({
      where: { match_id: matchId },
      orderBy: [{ timestamp: 'desc' }, { point_number: 'desc' }],
    });

    if (!lastPoint) {
      const result = {
        success: false,
        restored_set_id: null,
        previous_set_restored: false,
        tournament_id: match.tournament_id,
      };
      await tx.matchCommand.create({
        data: {
          match_id: matchId,
          idempotency_key: idempotencyKey,
          command_type: 'undo_point',
          result,
        },
      });
      return result;
    }

    let restoredSetId: string | null = null;
    let previousSetRestored = false;

    const restoredP1 =
      lastPoint.player1_score_after - (lastPoint.scorer === 'player1' ? 1 : 0);
    const restoredP2 =
      lastPoint.player2_score_after - (lastPoint.scorer === 'player2' ? 1 : 0);

    // If current set is empty (0-0) OR the match was just completed on the last point
    if (
      (currentSet && currentSet.player1_score === 0 && currentSet.player2_score === 0) ||
      match.status === 'completed'
    ) {
      const previousSet = await tx.matchSet.findFirst({
        where: { match_id: matchId, winner_id: { not: null } },
        orderBy: { set_number: 'desc' },
      });

      if (previousSet) {
        if (currentSet && currentSet.player1_score === 0 && currentSet.player2_score === 0) {
          await tx.matchSet.delete({ where: { id: currentSet.id } });
        }

        await tx.matchSet.update({
          where: { id: previousSet.id },
          data: {
            winner_id: null,
            ended_at: null,
            duration_seconds: null,
            player1_score: restoredP1,
            player2_score: restoredP2,
          },
        });

        if (match.status === 'completed') {
          const prevWinner = match.winner_id === 'player1' || match.winner_id === 'player2'
            ? match.winner_id
            : null;

          await tx.match.update({
            where: { id: matchId },
            data: {
              status: 'in_progress',
              winner_id: null,
              end_time: null,
            },
          });

          if (prevWinner) {
            await applyMatchCompletionStats(tx, match, prevWinner, -1);
          }
        }

        restoredSetId = previousSet.id;
        previousSetRestored = true;
      }
    } else {
      await tx.matchSet.update({
        where: { id: lastPoint.set_id },
        data: {
          player1_score: restoredP1,
          player2_score: restoredP2,
        },
      });
      restoredSetId = lastPoint.set_id;
    }

    await tx.matchPoint.delete({ where: { id: lastPoint.id } });

    const result = {
      success: true,
      restored_set_id: restoredSetId,
      previous_set_restored: previousSetRestored,
      tournament_id: match.tournament_id,
    };

    await tx.matchCommand.create({
      data: {
        match_id: matchId,
        idempotency_key: idempotencyKey,
        command_type: 'undo_point',
        result,
      },
    });

    return result;
  });
}

export async function endMatchEarly(
  matchId: string,
  userId: string,
  explicitWinnerId?: string
) {
  return prisma.$transaction(async (tx) => {
    await lockMatch(tx, matchId);
    const match = await verifyMatchOrganizer(tx, matchId, userId);

    if (match.status === 'completed') {
      return match;
    }

    const sets = await tx.matchSet.findMany({
      where: { match_id: matchId },
    });

    const p1Sets = sets.filter((s) => s.winner_id === 'player1').length;
    const p2Sets = sets.filter((s) => s.winner_id === 'player2').length;

    const winnerSide: 'player1' | 'player2' =
      explicitWinnerId === 'player1' || explicitWinnerId === 'player2'
        ? explicitWinnerId
        : p1Sets >= p2Sets
          ? 'player1'
          : 'player2';

    const updated = await tx.match.update({
      where: { id: matchId },
      data: {
        status: 'completed',
        end_time: new Date(),
        winner_id: winnerSide,
      },
    });

    await applyMatchCompletionStats(tx, match, winnerSide, 1);

    await tx.activity.create({
      data: {
        type: 'match_completed',
        description: 'A match has been completed',
        tournament_id: match.tournament_id,
        match_id: matchId,
        created_by: userId,
      },
    });

    return updated;
  });
}
