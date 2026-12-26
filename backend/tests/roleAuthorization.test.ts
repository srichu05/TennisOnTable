import assert from 'node:assert/strict';
import test from 'node:test';
import { getRoleFromClerkMetadata, resolveClerkRole } from '../src/services/clerkRole.js';
import { createTournamentSchema, recordPointSchema, syncAuthSchema } from '../src/utils/validation.js';

test('only server-managed Clerk metadata can provide an application role', () => {
  assert.equal(getRoleFromClerkMetadata({ role: 'organizer' }), 'organizer');
  assert.equal(getRoleFromClerkMetadata({ role: 'participant' }), 'participant');
  assert.equal(getRoleFromClerkMetadata({ role: 'admin' }), null);
  assert.equal(getRoleFromClerkMetadata({}), null);
  assert.equal(getRoleFromClerkMetadata(null), null);
  assert.equal(resolveClerkRole({ role: 'participant' }, { role: 'organizer' }), 'participant');
  assert.equal(resolveClerkRole({}, { role: 'organizer' }), 'organizer');
});

test('auth sync rejects role values submitted by the browser', () => {
  const result = syncAuthSchema.safeParse({
    role: 'organizer',
    full_name: 'Player One',
  });

  assert.equal(result.success, false);
});

test('creation and scoring commands require idempotency keys', () => {
  const tournament = createTournamentSchema.safeParse({
    name: 'Valid Tournament',
    type: 'singles',
    points_per_set: 11,
    number_of_sets: 3,
    max_participants: 8,
    start_date: '2099-01-01',
    end_date: '2099-01-01',
  });
  const point = recordPointSchema.safeParse({ scorer: 'player1' });

  assert.equal(tournament.success, false);
  assert.equal(point.success, false);
});
