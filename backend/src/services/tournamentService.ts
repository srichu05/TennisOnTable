import { Prisma, RegistrationStatus, Tournament } from '@prisma/client';
import { prisma } from '../config/database.js';
import { AppError } from '../middleware/errorHandler.js';

export function serializeTournament(t: Tournament) {
  const { creation_key: _creationKey, ...publicTournament } = t;
  return {
    ...publicTournament,
    start_date: t.start_date.toISOString().split('T')[0],
    end_date: t.end_date.toISOString().split('T')[0],
  };
}

async function generateTournamentNumber(tx: Prisma.TransactionClient): Promise<string> {
  const year = new Date().getFullYear();
  const rows = await tx.$queryRaw<Array<{ last_number: number }>>`
    INSERT INTO "tournament_counters" ("year", "last_number")
    VALUES (${year}, 1)
    ON CONFLICT ("year")
    DO UPDATE SET "last_number" = "tournament_counters"."last_number" + 1
    RETURNING "last_number"
  `;
  const nextNumber = rows[0]?.last_number;
  if (nextNumber === undefined) {
    throw new Error('Unable to allocate tournament number');
  }
  return `${year}-${String(nextNumber).padStart(4, '0')}`;
}

async function lockTournament(
  tx: Prisma.TransactionClient,
  tournamentId: string
): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "tournaments" WHERE "id" = ${tournamentId}::uuid FOR UPDATE`;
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
    idempotency_key: string;
  }
) {
  const idempotencyWhere = {
    organizer_id_creation_key: {
      organizer_id: organizerId,
      creation_key: input.idempotency_key,
    },
  };
  const existing = await prisma.tournament.findUnique({ where: idempotencyWhere });
  if (existing) return serializeTournament(existing);

  try {
    return await prisma.$transaction(async (tx) => {
      const tournamentNumber = await generateTournamentNumber(tx);

      const created = await tx.tournament.create({
        data: {
          name: input.name,
          tournament_number: tournamentNumber,
          creation_key: input.idempotency_key,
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
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const idempotentResult = await prisma.tournament.findUnique({ where: idempotencyWhere });
      if (idempotentResult) return serializeTournament(idempotentResult);
    }
    throw error;
  }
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
    await lockTournament(tx, tournamentId);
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

    const existingRegistration = await tx.tournamentParticipant.findUnique({
      where: {
        tournament_id_participant_id: {
          tournament_id: tournamentId,
          participant_id: participantId,
        },
      },
    });
    if (existingRegistration) return existingRegistration;

    const participant = await tx.participant.findUnique({
      where: { id: participantId },
    });

    if (!participant) {
      throw new AppError('Participant not found', 404, 'NOT_FOUND');
    }

    const capacityUpdate = await tx.tournament.updateMany({
      where: {
        id: tournamentId,
        current_participants: { lt: tournament.max_participants },
      },
      data: { current_participants: { increment: 1 } },
    });
    if (capacityUpdate.count !== 1) {
      throw new AppError('Tournament has reached maximum participants', 400, 'CAPACITY_REACHED');
    }

    const registration = await tx.tournamentParticipant.create({
      data: {
        tournament_id: tournamentId,
        participant_id: participantId,
        seed_number: seedNumber ?? null,
        status: 'registered',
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

export async function registerCurrentUserInTournament(
  tournamentId: string,
  userId: string,
  name: string
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
    await lockTournament(tx, tournamentId);
    const tournament = await tx.tournament.findUnique({
      where: { id: tournamentId },
    });

    if (!tournament) {
      throw new AppError('Tournament not found', 404, 'NOT_FOUND');
    }
    if (tournament.status !== 'active') {
      throw new AppError('Registration is not open for this tournament', 409, 'REGISTRATION_CLOSED');
    }

    const profile = await tx.profile.findUnique({ where: { user_id: userId } });
    if (!profile?.email) {
      throw new AppError(
        'Add a verified email address to your account before registering',
        400,
        'PROFILE_EMAIL_REQUIRED'
      );
    }

    let participant = await tx.participant.findFirst({
      where: { user_id: userId },
      orderBy: { created_at: 'asc' },
    });
    if (!participant) {
      participant = await tx.participant.create({
        data: {
          user_id: userId,
          name,
          email: profile.email,
          phone: profile.phone,
          avatar_url: profile.avatar_url,
          preferred_categories: [tournament.type],
        },
      });
    }

    const existingRegistration = await tx.tournamentParticipant.findUnique({
      where: {
        tournament_id_participant_id: {
          tournament_id: tournamentId,
          participant_id: participant.id,
        },
      },
    });
    if (existingRegistration) {
      if (existingRegistration.status !== 'withdrawn') return existingRegistration;
      const restoredCapacity = await tx.tournament.updateMany({
        where: {
          id: tournamentId,
          current_participants: { lt: tournament.max_participants },
        },
        data: { current_participants: { increment: 1 } },
      });
      if (restoredCapacity.count !== 1) {
        throw new AppError('Tournament has reached maximum participants', 400, 'CAPACITY_REACHED');
      }
      return tx.tournamentParticipant.update({
        where: { id: existingRegistration.id },
        data: { status: 'registered' },
      });
    }

    const capacityUpdate = await tx.tournament.updateMany({
      where: {
        id: tournamentId,
        current_participants: { lt: tournament.max_participants },
      },
      data: { current_participants: { increment: 1 } },
    });
    if (capacityUpdate.count !== 1) {
      throw new AppError('Tournament has reached maximum participants', 400, 'CAPACITY_REACHED');
    }

    const registration = await tx.tournamentParticipant.create({
      data: {
        tournament_id: tournamentId,
        participant_id: participant.id,
        status: 'registered',
      },
    });
    await tx.activity.create({
      data: {
        type: 'participant_registered',
        description: `${participant.name} registered for the tournament`,
        tournament_id: tournamentId,
        created_by: userId,
      },
    });

    return registration;
  });
}

export async function updateTournamentRegistrationStatus(
  tournamentId: string,
  organizerId: string,
  participantId: string,
  status: RegistrationStatus
) {
  return prisma.$transaction(async (tx) => {
    await lockTournament(tx, tournamentId);
    const tournament = await tx.tournament.findUnique({ where: { id: tournamentId } });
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

    const registration = await tx.tournamentParticipant.findUnique({
      where: {
        tournament_id_participant_id: {
          tournament_id: tournamentId,
          participant_id: participantId,
        },
      },
    });
    if (!registration) {
      throw new AppError('Participant registration not found', 404, 'NOT_FOUND');
    }
    if (registration.status === status) return registration;

    if (status === 'withdrawn' && registration.status !== 'withdrawn') {
      const result = await tx.tournament.updateMany({
        where: { id: tournamentId, current_participants: { gt: 0 } },
        data: { current_participants: { decrement: 1 } },
      });
      if (result.count !== 1) {
        throw new AppError('Tournament registration count is inconsistent', 409, 'COUNT_INCONSISTENT');
      }
    } else if (registration.status === 'withdrawn' && status !== 'withdrawn') {
      const result = await tx.tournament.updateMany({
        where: {
          id: tournamentId,
          current_participants: { lt: tournament.max_participants },
        },
        data: { current_participants: { increment: 1 } },
      });
      if (result.count !== 1) {
        throw new AppError('Tournament has reached maximum participants', 400, 'CAPACITY_REACHED');
      }
    }

    return tx.tournamentParticipant.update({
      where: { id: registration.id },
      data: { status },
    });
  });
}

export async function unregisterParticipantFromTournament(
  tournamentId: string,
  organizerId: string,
  participantId: string
) {
  return prisma.$transaction(async (tx) => {
    await lockTournament(tx, tournamentId);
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

    const countUpdate = await tx.tournament.updateMany({
      where: { id: tournamentId, current_participants: { gt: 0 } },
      data: { current_participants: { decrement: 1 } },
    });
    if (countUpdate.count !== 1) {
      throw new AppError('Tournament registration count is inconsistent', 409, 'COUNT_INCONSISTENT');
    }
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
    await lockTournament(tx, tournamentId);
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
