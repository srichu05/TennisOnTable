import { describe, expect, it } from 'vitest';
import { getNextTournamentAction, getTournamentStages } from './tournamentJourney';
import type { DbTournament, TournamentType } from '@/types/database';

function makeTournament(type: TournamentType = 'singles'): DbTournament {
  return {
    id: 'tournament-1',
    name: 'Spring Open',
    tournament_number: '2026-0001',
    type,
    status: 'active',
    points_per_set: 11,
    number_of_sets: 3,
    max_participants: 16,
    current_participants: 2,
    start_date: '2026-05-01',
    end_date: '2026-05-02',
    organizer_id: 'organizer-1',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  };
}

describe('tournament organizer journey', () => {
  it('does not require teams for individual formats and guides setup toward fixtures', () => {
    const stages = getTournamentStages({
      tournament: makeTournament('singles'),
      participants: 2,
      teams: 0,
      matches: [],
    });

    expect(stages.find((stage) => stage.id === 'teams')?.complete).toBe(true);
    expect(getNextTournamentAction('tournament-1', stages, []).title).toBe('Build the schedule');
  });

  it('keeps team organization as the next required step for team tournaments', () => {
    const stages = getTournamentStages({
      tournament: makeTournament('teams'),
      participants: 8,
      teams: 0,
      matches: [],
    });

    expect(stages.find((stage) => stage.id === 'teams')?.complete).toBe(false);
    expect(getNextTournamentAction('tournament-1', stages, []).title).toBe('Organize teams');
  });

  it('marks completed tournaments fully done and recommends reviewing the archive', () => {
    const tournament = { ...makeTournament(), status: 'completed' as const };
    const matches = [{ id: 'match-1', status: 'completed' as const }];
    const stages = getTournamentStages({
      tournament,
      participants: 2,
      teams: 0,
      matches,
    });

    expect(stages.every((stage) => stage.complete)).toBe(true);
    expect(getNextTournamentAction('tournament-1', stages, matches).title).toBe(
      'Tournament complete'
    );
  });
});
