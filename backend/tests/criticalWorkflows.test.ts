import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { prisma } from '../src/config/database.js';
import { createApp } from '../src/app.js';
import { recordPoint, startMatch, undoLastPoint } from '../src/services/matchService.js';
import {
  createTournamentWithActivity,
  registerCurrentUserInTournament,
  registerParticipantInTournament,
  updateTournamentRegistrationStatus,
} from '../src/services/tournamentService.js';

const createdTournamentIds: string[] = [];
const createdParticipantIds: string[] = [];
let testUserId: string | null = null;
let testParticipantUserId: string | null = null;

after(async () => {
  if (createdTournamentIds.length) {
    await prisma.tournament.deleteMany({ where: { id: { in: createdTournamentIds } } });
  }
  if (createdParticipantIds.length) {
    await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
  }
  if (testUserId) {
    await prisma.profile.deleteMany({ where: { user_id: testUserId } });
  }
  if (testParticipantUserId) {
    await prisma.profile.deleteMany({ where: { user_id: testParticipantUserId } });
  }
  await prisma.$disconnect();
});

test('PostgreSQL serializes counters, registrations, and idempotent match commands', async () => {
  testUserId = `test-${randomUUID()}`;
  await prisma.profile.create({
    data: {
      user_id: testUserId,
      email: `${randomUUID()}@example.test`,
      full_name: 'Integration Organizer',
    },
  });
  testParticipantUserId = `participant-${randomUUID()}`;
  await prisma.profile.create({
    data: {
      user_id: testParticipantUserId,
      email: `${randomUUID()}@example.test`,
      full_name: 'Integration Participant',
    },
  });

  const participants = await Promise.all(
    Array.from({ length: 3 }, (_, index) =>
      prisma.participant.create({
        data: {
          name: `Integration Player ${index}`,
          email: `${randomUUID()}@example.test`,
        },
      })
    )
  );
  createdParticipantIds.push(...participants.map((participant) => participant.id));

  const makeTournament = (idempotencyKey: string, name: string, capacity = 16) =>
    createTournamentWithActivity(testUserId!, {
      name,
      type: 'singles',
      points_per_set: 11,
      number_of_sets: 3,
      max_participants: capacity,
      start_date: '2099-01-01',
      end_date: '2099-01-01',
      idempotency_key: idempotencyKey,
    });

  const createKey = randomUUID();
  const [created, retried] = await Promise.all([
    makeTournament(createKey, 'Idempotent Integration Tournament', 2),
    makeTournament(createKey, 'Changed Retry Payload', 2),
  ]);
  createdTournamentIds.push(created.id);
  assert.equal(retried.id, created.id);
  assert.equal(retried.name, created.name);
  assert.equal('creation_key' in created, false);

  const registrations = await Promise.allSettled(
    participants.map((participant) =>
      registerParticipantInTournament(created.id, testUserId!, participant.id)
    )
  );
  assert.equal(registrations.filter((result) => result.status === 'fulfilled').length, 2);
  assert.equal(registrations.filter((result) => result.status === 'rejected').length, 1);
  const rejectedRegistration = registrations.find((result) => result.status === 'rejected');
  assert.equal(
    (rejectedRegistration as PromiseRejectedResult | undefined)?.reason?.code,
    'CAPACITY_REACHED'
  );

  const selfRegistrationTournament = await createTournamentWithActivity(testUserId, {
    name: 'Self Registration Integration Tournament',
    type: 'singles',
    status: 'active',
    points_per_set: 11,
    number_of_sets: 3,
    max_participants: 2,
    start_date: '2099-01-01',
    end_date: '2099-01-01',
    idempotency_key: randomUUID(),
  });
  createdTournamentIds.push(selfRegistrationTournament.id);
  const [selfRegistration, selfRegistrationRetry] = await Promise.all([
    registerCurrentUserInTournament(
      selfRegistrationTournament.id,
      testParticipantUserId,
      'Integration Participant'
    ),
    registerCurrentUserInTournament(
      selfRegistrationTournament.id,
      testParticipantUserId,
      'Integration Participant'
    ),
  ]);
  assert.equal(selfRegistration.id, selfRegistrationRetry.id);
  const selfParticipant = await prisma.participant.findFirstOrThrow({
    where: { user_id: testParticipantUserId },
  });
  createdParticipantIds.push(selfParticipant.id);
  assert.equal(
    await prisma.tournamentParticipant.count({
      where: { tournament_id: selfRegistrationTournament.id },
    }),
    1
  );
  assert.equal(
    (await prisma.tournament.findUniqueOrThrow({
      where: { id: selfRegistrationTournament.id },
    })).current_participants,
    1
  );

  const existingRegistration = await registerParticipantInTournament(
    created.id,
    testUserId,
    participants[0].id
  );
  assert.ok(existingRegistration.id);
  const tournamentAfterRetry = await prisma.tournament.findUniqueOrThrow({
    where: { id: created.id },
  });
  assert.equal(tournamentAfterRetry.current_participants, 2);

  await updateTournamentRegistrationStatus(created.id, testUserId, participants[0].id, 'withdrawn');
  assert.equal(
    (await prisma.tournament.findUniqueOrThrow({ where: { id: created.id } }))
      .current_participants,
    1
  );
  assert.equal(
    (
      await prisma.tournamentParticipant.findUniqueOrThrow({
        where: {
          tournament_id_participant_id: {
            tournament_id: created.id,
            participant_id: participants[0].id,
          },
        },
      })
    ).status,
    'withdrawn'
  );

  await registerParticipantInTournament(created.id, testUserId, participants[2].id);
  await assert.rejects(
    updateTournamentRegistrationStatus(created.id, testUserId, participants[0].id, 'confirmed'),
    (error: { code?: string }) => error.code === 'CAPACITY_REACHED'
  );
  assert.equal(
    (
      await prisma.tournamentParticipant.findUniqueOrThrow({
        where: {
          tournament_id_participant_id: {
            tournament_id: created.id,
            participant_id: participants[0].id,
          },
        },
      })
    ).status,
    'withdrawn'
  );

  await updateTournamentRegistrationStatus(created.id, testUserId, participants[2].id, 'withdrawn');
  await updateTournamentRegistrationStatus(created.id, testUserId, participants[0].id, 'confirmed');
  assert.equal(
    (
      await prisma.tournamentParticipant.findUniqueOrThrow({
        where: {
          tournament_id_participant_id: {
            tournament_id: created.id,
            participant_id: participants[0].id,
          },
        },
      })
    ).status,
    'confirmed'
  );
  assert.equal(
    (await prisma.tournament.findUniqueOrThrow({ where: { id: created.id } }))
      .current_participants,
    2
  );

  const numberedTournaments = await Promise.all(
    Array.from({ length: 6 }, (_, index) =>
      makeTournament(randomUUID(), `Concurrent Number ${index}`)
    )
  );
  createdTournamentIds.push(...numberedTournaments.map((tournament) => tournament.id));
  assert.equal(
    new Set(numberedTournaments.map((tournament) => tournament.tournament_number)).size,
    numberedTournaments.length
  );

  const match = await prisma.match.create({
    data: {
      tournament_id: created.id,
      round: 'Integration',
      player1_id: participants[0].id,
      player2_id: participants[1].id,
    },
  });
  await startMatch(match.id, testUserId);

  const scoringKey = randomUUID();
  const [scoreFirst, scoreRetry] = await Promise.all([
    recordPoint(match.id, testUserId, 'player1', scoringKey),
    recordPoint(match.id, testUserId, 'player1', scoringKey),
  ]);
  assert.deepEqual(scoreRetry, scoreFirst);

  const sameMatchPoint = await prisma.matchSet.findFirstOrThrow({
    where: { match_id: match.id, set_number: 1 },
  });
  assert.equal(sameMatchPoint.player1_score, 1);
  assert.equal(await prisma.matchPoint.count({ where: { match_id: match.id } }), 1);

  const undoKey = randomUUID();
  const [undoFirst, undoRetry] = await Promise.all([
    undoLastPoint(match.id, testUserId, undoKey),
    undoLastPoint(match.id, testUserId, undoKey),
  ]);
  assert.deepEqual(undoRetry, undoFirst);
  assert.equal(await prisma.matchPoint.count({ where: { match_id: match.id } }), 0);

  const server = createApp().listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  try {
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const readyResponse = await fetch(`http://127.0.0.1:${address.port}/api/health/ready`);
    assert.equal(readyResponse.status, 200);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
  }
});
