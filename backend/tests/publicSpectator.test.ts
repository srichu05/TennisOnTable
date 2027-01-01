import assert from 'node:assert/strict';
import { AddressInfo } from 'node:net';
import test from 'node:test';
import { createApp } from '../src/app.js';
import type { PublicDataClient } from '../src/routes/publicRoutes.js';
import { SpectatorPresenceStore } from '../src/services/spectatorPresenceService.js';
import { computeCurrentServer } from '../src/services/publicSpectatorService.js';
import { broadcastMatchUpdate, broadcastTournamentUpdate } from '../src/services/realtimeService.js';
import { spectatorPingSchema, streamUrlSchema } from '../src/utils/validation.js';

const TOURNAMENT_ID = '11111111-1111-4111-8111-111111111111';
const PRIVATE_TOURNAMENT_ID = '22222222-2222-4222-8222-222222222222';
const MATCH_ID = '33333333-3333-4333-8333-333333333333';
const PLAYER1_ID = '44444444-4444-4444-8444-444444444444';
const PLAYER2_ID = '55555555-5555-4555-8555-555555555555';

function createMockDataClient(): PublicDataClient {
  const publicTournament = {
    id: TOURNAMENT_ID,
    name: 'Clubhouse Open',
    tournament_number: '2026-0001',
    type: 'singles' as const,
    status: 'active' as const,
    points_per_set: 11,
    number_of_sets: 3,
    max_participants: 16,
    current_participants: 2,
    start_date: new Date('2026-12-30'),
    end_date: new Date('2026-12-31'),
    stream_url: 'https://example.com/live/ttroom.m3u8',
    stream_title: 'TT Room Table 1',
    is_public_spectator_enabled: true,
    // Intentionally attach extra PII fields simulating an accidental wide DB fetch;
    // the serializer must still strip them!
    organizer_id: 'user_secret_organizer',
    creation_key: '99999999-9999-4999-8999-999999999999',
  };

  const liveMatch = {
    id: MATCH_ID,
    tournament_id: TOURNAMENT_ID,
    round: 'Finals',
    match_order: 1,
    status: 'in_progress' as const,
    winner_id: null,
    scheduled_time: new Date('2026-12-30T14:00:00Z'),
    actual_start_time: new Date('2026-12-30T14:05:00Z'),
    end_time: null,
    court: 'Table 1',
    player1: {
      id: PLAYER1_ID,
      name: 'Arjun',
      avatar_url: 'https://example.com/a.png',
      email: 'arjun@secret.example',
      phone: '+919999999999',
      user_id: 'user_secret_p1',
    },
    player2: {
      id: PLAYER2_ID,
      name: 'Meera',
      avatar_url: null,
      email: 'meera@secret.example',
      phone: '+918888888888',
      user_id: 'user_secret_p2',
    },
    team1: null,
    team2: null,
    sets: [
      {
        id: '66666666-6666-4666-8666-666666666666',
        set_number: 1,
        player1_score: 11,
        player2_score: 8,
        winner_id: 'player1',
        duration_seconds: 240,
        started_at: new Date('2026-12-30T14:05:00Z'),
        ended_at: new Date('2026-12-30T14:09:00Z'),
      },
      {
        id: '77777777-7777-4777-8777-777777777777',
        set_number: 2,
        player1_score: 10,
        player2_score: 10,
        winner_id: null,
        duration_seconds: null,
        started_at: new Date('2026-12-30T14:10:00Z'),
        ended_at: null,
      },
    ],
    tournament: {
      id: TOURNAMENT_ID,
      name: 'Clubhouse Open',
      points_per_set: 11,
      number_of_sets: 3,
      stream_url: 'https://example.com/live/ttroom.m3u8',
      stream_title: 'TT Room Table 1',
      is_public_spectator_enabled: true,
    },
  };

  return {
    async listPublicTournaments() {
      return [{ ...publicTournament, live_match_count: 1 }];
    },
    async getPublicTournamentDetails(id) {
      if (id !== TOURNAMENT_ID) return null;
      return {
        tournament: publicTournament,
        participants: [
          { id: PLAYER1_ID, name: 'Arjun' },
          { id: PLAYER2_ID, name: 'Meera' },
        ],
        teams: [],
        matches: [liveMatch],
      };
    },
    async getPublicMatch(tournamentId, matchId) {
      if (tournamentId !== TOURNAMENT_ID || matchId !== MATCH_ID) return null;
      return liveMatch;
    },
    async isTournamentPublic(tournamentId) {
      return tournamentId === TOURNAMENT_ID;
    },
    async isMatchPublic(matchId) {
      return matchId === MATCH_ID ? { tournamentId: TOURNAMENT_ID } : null;
    },
  };
}

function assertNoPii(payload: unknown) {
  const serialized = JSON.stringify(payload);
  for (const forbidden of [
    'arjun@secret.example',
    'meera@secret.example',
    '+919999999999',
    '+918888888888',
    'user_secret_organizer',
    'user_secret_p1',
    'user_secret_p2',
    'creation_key',
    'organizer_id',
    '"email"',
    '"phone"',
    '"user_id"',
  ]) {
    assert.equal(serialized.includes(forbidden), false, `Response leaked forbidden token: ${forbidden}`);
  }
}

test('streamUrlSchema allows http(s) URLs and rejects unsafe schemes or credentials', () => {
  assert.equal(streamUrlSchema.parse('https://example.com/live.m3u8'), 'https://example.com/live.m3u8');
  assert.equal(streamUrlSchema.parse('http://192.168.1.50:81/stream'), 'http://192.168.1.50:81/stream');
  assert.equal(streamUrlSchema.parse('   '), null);
  assert.equal(streamUrlSchema.safeParse('javascript:alert(1)').success, false);
  assert.equal(streamUrlSchema.safeParse('data:text/html,hi').success, false);
  assert.equal(streamUrlSchema.safeParse('https://user:pass@example.com/stream').success, false);
});

test('spectatorPingSchema strips markup/control chars and limits length to 32', () => {
  const parsed = spectatorPingSchema.parse({
    viewerId: 'viewer_123',
    unit: '  <b>B-402</b>\n  ',
    name: 'Rahul<script>',
  });
  assert.equal(parsed.unit, 'bB-402/b');
  assert.equal(parsed.name, 'Rahulscript');

  assert.equal(
    spectatorPingSchema.safeParse({ name: 'x'.repeat(33) }).success,
    false
  );
  assert.equal(
    spectatorPingSchema.safeParse({ unit: 'B-'.repeat(20) }).success,
    false
  );
});

test('computeCurrentServer follows table tennis rotation including deuce', () => {
  assert.equal(computeCurrentServer('scheduled', 1, 0, 0, 11), null);
  assert.equal(computeCurrentServer('in_progress', 1, 0, 0, 11), 'player1');
  assert.equal(computeCurrentServer('in_progress', 1, 1, 0, 11), 'player1');
  assert.equal(computeCurrentServer('in_progress', 1, 2, 0, 11), 'player2');
  assert.equal(computeCurrentServer('in_progress', 2, 0, 0, 11), 'player2');
  assert.equal(computeCurrentServer('in_progress', 1, 10, 10, 11), 'player1');
  assert.equal(computeCurrentServer('in_progress', 1, 11, 10, 11), 'player2');
  assert.equal(computeCurrentServer('in_progress', 1, 11, 11, 11), 'player1');
});

test('public spectator REST/SSE/presence routes work without auth, strip PII, and leave protected routes guarded', async () => {
  const presence = new SpectatorPresenceStore();
  const app = createApp({
    publicRoutesDeps: {
      dataClient: createMockDataClient(),
      presence,
    },
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));

  try {
    const address = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    // 1. Public tournaments list (no auth header)
    const listRes = await fetch(`${baseUrl}/api/public/tournaments`);
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.length, 1);
    assert.equal(listBody[0].stream_url, 'https://example.com/live/ttroom.m3u8');
    assert.equal(listBody[0].live_match_count, 1);
    assertNoPii(listBody);

    // 2. Public tournament details (no auth header)
    const detailRes = await fetch(`${baseUrl}/api/public/tournaments/${TOURNAMENT_ID}`);
    assert.equal(detailRes.status, 200);
    const detailBody = await detailRes.json();
    assert.equal(detailBody.live_matches.length, 1);
    assert.equal(detailBody.live_matches[0].score.player1_sets, 1);
    assert.equal(detailBody.live_matches[0].score.player1_points, 10);
    assert.equal(detailBody.live_matches[0].is_deuce, true);
    assert.equal(detailBody.live_matches[0].server, 'player2');
    assertNoPii(detailBody);

    // 3. Disabled/private tournament returns 404
    const privateRes = await fetch(`${baseUrl}/api/public/tournaments/${PRIVATE_TOURNAMENT_ID}`);
    assert.equal(privateRes.status, 404);

    // 4. Single public match state
    const matchRes = await fetch(
      `${baseUrl}/api/public/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}`
    );
    assert.equal(matchRes.status, 200);
    const matchBody = await matchRes.json();
    assert.equal(matchBody.player1.name, 'Arjun');
    assertNoPii(matchBody);

    // 5. Presence ping deduplicates by viewerId and omits raw viewerId
    const ping1 = await fetch(`${baseUrl}/api/public/tournaments/${TOURNAMENT_ID}/spectators/ping`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ viewerId: 'viewer_abc', unit: 'B-402', name: 'Rahul' }),
    });
    assert.equal(ping1.status, 200);
    const ping1Body = await ping1.json();
    assert.equal(ping1Body.count, 1);
    assert.deepEqual(ping1Body.viewers, [{ label: 'B-402' }]);
    assert.equal(JSON.stringify(ping1Body).includes('viewer_abc'), false);

    const ping2 = await fetch(`${baseUrl}/api/public/tournaments/${TOURNAMENT_ID}/spectators/ping`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ viewerId: 'viewer_abc', unit: 'B-402', name: 'Rahul' }),
    });
    assert.equal((await ping2.json()).count, 1);

    // 6. Invalid ping payload rejected
    const badPing = await fetch(`${baseUrl}/api/public/tournaments/${TOURNAMENT_ID}/spectators/ping`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'a'.repeat(50) }),
    });
    assert.equal(badPing.status, 400);

    // 7. Public SSE connects without auth and broadcasts sanitized updates (no raw PII payload)
    const abortController = new AbortController();
    const sseRes = await fetch(
      `${baseUrl}/api/public/tournaments/${TOURNAMENT_ID}/stream?viewerId=viewer_sse&unit=A-101`,
      { signal: abortController.signal }
    );
    assert.equal(sseRes.status, 200);
    assert.match(sseRes.headers.get('content-type') || '', /text\/event-stream/);
    assert.ok(sseRes.body);

    const reader = sseRes.body.getReader();
    const decoder = new TextDecoder();
    let collected = '';

    const readUntil = async (needle: string) => {
      const deadline = Date.now() + 2_000;
      while (!collected.includes(needle) && Date.now() < deadline) {
        const chunk = await reader.read();
        if (chunk.done) break;
        collected += decoder.decode(chunk.value, { stream: true });
      }
      assert.ok(collected.includes(needle), `Expected SSE output to include "${needle}", got:\n${collected}`);
    };

    await readUntil('event: connected');
    await readUntil('event: spectators');

    broadcastMatchUpdate(MATCH_ID, TOURNAMENT_ID, 'point_recorded', {
      email: 'arjun@secret.example',
      organizer_id: 'user_secret_organizer',
    });
    broadcastTournamentUpdate(TOURNAMENT_ID, 'tournament_updated', {
      organizer_id: 'user_secret_organizer',
    });

    await readUntil('point_recorded');
    await readUntil('tournament_updated');
    assert.equal(collected.includes('arjun@secret.example'), false);
    assert.equal(collected.includes('user_secret_organizer'), false);

    abortController.abort();
    await reader.cancel().catch(() => {});

    // 8. Existing protected endpoints STILL reject unauthenticated requests
    for (const protectedPath of [
      '/api/tournaments',
      '/api/matches',
      '/api/participants',
      '/api/events/dashboard',
    ]) {
      const res = await fetch(`${baseUrl}${protectedPath}`);
      assert.ok(
        [401, 503].includes(res.status),
        `Expected protected route ${protectedPath} to reject unauthenticated request, got ${res.status}`
      );
    }
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
  }
});
