import { Prisma, Tournament } from '@prisma/client';
import { prisma } from '../config/database.js';
import { AppError } from '../middleware/errorHandler.js';

export function serializeTournament(t: Tournament) {
  return {
    ...t,
    start_date: t.start_date.toISOString().split('T')[0],
    end_date: t.end_date.toISOString().split('T')[0],
  };
}

/**
 * Generates the next YYYY-0001 sequence number matching the original Postgres trigger.
 */
async function generateTournamentNumber(tx: Prisma.TransactionClient): Promise<string> {
  const yearPrefix = new Date().getFullYear().toString();
  const existing = await tx.tournament.findMany({
    where: {
      tournament_number: {
        startsWith: `${yearPrefix}-`,
      },
    },
    select: { tournament_number: true },
  });

  let maxSeq = 0;
  for (const row of existing) {
    const num = Number.parseInt(row.tournament_number.slice(5), 10);
    if (!Number.isNaN(num) && num > maxSeq) {
      maxSeq = num;
    }
  }

  return `${yearPrefix}-${String(maxSeq + 1).padStart(4, '0')}`;
}

export async function createTournamentWithActivity(
  organizerId: string,
  input: {
    name: string;
    type: 'singles' | 'doubles' | 'teams';
    status?: 'draft' | 'active' | 'completed' | 'cancelled';
    points_per_set: number;
    number_of_sets: number;
    max_participants: number;
    start_date: string;
    end_date: string;
  }
) {
  return prisma.$transaction(async (tx) => {
    const tournamentNumber = await generateTournamentNumber(tx);

    const created = await tx.tournament.create({
      data: {
        name: input.name,
        tournament_number: tournamentNumber,
        type: input.type,
        status: input.status ?? 'draft',
        points_per_set: input.points_per_set,
        number_of_sets: input.number_of_sets,
        max_participants: input.max_participants,
        start_date: new Date(input.start_date),
        end_date: new Date(input.end_date),
        organizer_id: organizerId,
      },
    });

    await tx.activity.create({
      data: {
        type: 'tournament_created',
        description: `Tournament "${created.name}" was created`,
        tournament_id: created.id,
        created_by: organizerId,
      },
    });

    return serializeTournament(created);
  });
}

export async function verifyTournamentOwnership(
  tournamentId: string,
  organizerId: string
): Promise<Tournament> {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
  });

  if (!tournament) {
    throw new AppError('Tournament not found', 404, 'NOT_FOUND');
  }

  if (tournament.organizer_id !== organizerId) {
    throw new AppError(
      'Forbidden: Only the tournament organizer can modify this tournament',
      403,
      'FORBIDDEN'
    );
  }

  return tournament;
}

export async function registerParticipantInTournament(
  tournamentId: string,
  organizerId: string,
  participantId: string,
  seedNumber?: number | null
) {
  return prisma.$transaction(async (tx) => {
    const tournament = await tx.tournament.findUnique({
      where: { id: tournamentId },
    });

    if (!tournament) {
      throw new AppError('Tournament not found', 404, 'NOT_FOUND');
    }

    if (tournament.organizer_id !== organizerId) {
      throw new AppError(
        'Forbidden: Only the tournament organizer can manage participants',
        403,
        'FORBIDDEN'
      );
    }

    if (tournament.current_participants >= tournament.max_participants) {
      throw new AppError('Tournament has reached maximum participants', 400, 'CAPACITY_REACHED');
    }

    const participant = await tx.participant.findUnique({
      where: { id: participantId },
    });

    if (!participant) {
      throw new AppError('Participant not found', 404, 'NOT_FOUND');
    }

    const registration = await tx.tournamentParticipant.create({
      data: {
        tournament_id: tournamentId,
        participant_id: participantId,
        seed_number: seedNumber ?? null,
        status: 'registered',
      },
    });

    await tx.tournament.update({
      where: { id: tournamentId },
      data: {
        current_participants: { increment: 1 },
      },
    });

    await tx.activity.create({
      data: {
        type: 'participant_registered',
        description: `${participant.name} registered for the tournament`,
        tournament_id: tournamentId,
        created_by: organizerId,
      },
    });

    return registration;
  });
}

export async function unregisterParticipantFromTournament(
  tournamentId: string,
  organizerId: string,
  participantId: string
) {
  return prisma.$transaction(async (tx) => {
    const tournament = await tx.tournament.findUnique({
      where: { id: tournamentId },
    });

    if (!tournament) {
      throw new AppError('Tournament not found', 404, 'NOT_FOUND');
    }

    if (tournament.organizer_id !== organizerId) {
      throw new AppError(
        'Forbidden: Only the tournament organizer can manage participants',
        403,
        'FORBIDDEN'
      );
    }

    const existing = await tx.tournamentParticipant.findUnique({
      where: {
        tournament_id_participant_id: {
          tournament_id: tournamentId,
          participant_id: participantId,
        },
      },
    });

    if (!existing) {
      throw new AppError('Participant registration not found', 404, 'NOT_FOUND');
    }

    await tx.tournamentParticipant.delete({
      where: { id: existing.id },
    });

    await tx.tournament.update({
      where: { id: tournamentId },
      data: {
        current_participants: Math.max(0, tournament.current_participants - 1),
      },
    });
  });
}

function getRoundName(totalSlots: number, roundIndex: number, totalRounds: number): string {
  const remainingFromEnd = totalRounds - 1 - roundIndex;
  if (remainingFromEnd === 0) return 'Finals';
  if (remainingFromEnd === 1) return 'Semi-Finals';
  if (remainingFromEnd === 2) return 'Quarter-Finals';
  return `Round ${roundIndex + 1} (Top ${totalSlots / Math.pow(2, roundIndex)})`;
}

/**
 * Generates a single-elimination bracket for a tournament using its registered participants
 * (or teams for team tournaments), replacing scheduled/unstarted fixtures.
 */
export async function generateTournamentFixtures(
  tournamentId: string,
  organizerId: string
) {
  return prisma.$transaction(async (tx) => {
    const tournament = await tx.tournament.findUnique({
      where: { id: tournamentId },
      include: {
        participants: {
          include: { participant: true },
          orderBy: [{ seed_number: 'asc' }, { registration_date: 'asc' }],
        },
        teams: {
          orderBy: { created_at: 'asc' },
        },
      },
    });

    if (!tournament) {
      throw new AppError('Tournament not found', 404, 'NOT_FOUND');
    }

    if (tournament.organizer_id !== organizerId) {
      throw new AppError(
        'Forbidden: Only the tournament organizer can generate fixtures',
        403,
        'FORBIDDEN'
      );
    }

    // Do not wipe matches that are already in progress or completed
    const activeMatchesCount = await tx.match.count({
      where: {
        tournament_id: tournamentId,
        status: { in: ['in_progress', 'paused', 'completed'] },
      },
    });

    if (activeMatchesCount > 0) {
      throw new AppError(
        'Cannot regenerate fixtures while matches are in progress or completed',
        400,
        'MATCHES_ACTIVE'
      );
    }

    // Clear previously scheduled matches
    await tx.match.deleteMany({
      where: { tournament_id: tournamentId, status: 'scheduled' },
    });

    const isTeamTournament = tournament.type === 'teams';
    const entrants = isTeamTournament
      ? tournament.teams.map((t) => t.id)
      : tournament.participants.map((tp) => tp.participant_id);

    if (entrants.length < 2) {
      throw new AppError(
        `At least 2 ${isTeamTournament ? 'teams' : 'registered participants'} are required to generate fixtures`,
        400,
        'INSUFFICIENT_ENTRANTS'
      );
    }

    // Next power of 2 >= entrants.length (minimum 2)
    let bracketSize = 2;
    while (bracketSize < entrants.length) {
      bracketSize *= 2;
    }

    const totalRounds = Math.log2(bracketSize);
    const createdMatches = [];

    // First round pairs
    const firstRoundName = getRoundName(bracketSize, 0, totalRounds);
    const firstRoundCount = bracketSize / 2;

    for (let i = 0; i < firstRoundCount; i++) {
      const entrant1 = entrants[i * 2] ?? null;
      const entrant2 = entrants[i * 2 + 1] ?? null;

      const match = await tx.match.create({
        data: {
          tournament_id: tournamentId,
          round: firstRoundName,
          match_order: i + 1,
          status: 'scheduled',
          court: `Table ${(i % 4) + 1}`,
          ...(isTeamTournament
            ? { team1_id: entrant1, team2_id: entrant2 }
            : { player1_id: entrant1, player2_id: entrant2 }),
        },
      });
      createdMatches.push(match);
    }

    // Placeholder matches for subsequent rounds up to Finals
    for (let r = 1; r < totalRounds; r++) {
      const roundName = getRoundName(bracketSize, r, totalRounds);
      const matchesInRound = bracketSize / Math.pow(2, r + 1);
      for (let i = 0; i < matchesInRound; i++) {
        const match = await tx.match.create({
          data: {
            tournament_id: tournamentId,
            round: roundName,
            match_order: i + 1,
            status: 'scheduled',
          },
        });
        createdMatches.push(match);
      }
    }

    return createdMatches;
  });
}
