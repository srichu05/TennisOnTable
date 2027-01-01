import { MatchStatus, TournamentStatus, TournamentType } from '@prisma/client';

export interface RawPublicTournament {
  id: string;
  name: string;
  tournament_number: string;
  type: TournamentType;
  status: TournamentStatus;
  points_per_set: number;
  number_of_sets: number;
  max_participants: number;
  current_participants: number;
  start_date: Date;
  end_date: Date;
  stream_url: string | null;
  stream_title: string | null;
  is_public_spectator_enabled: boolean;
}

export interface RawPublicMatchSet {
  id: string;
  set_number: number;
  player1_score: number;
  player2_score: number;
  winner_id: string | null;
  duration_seconds: number | null;
  started_at: Date | null;
  ended_at: Date | null;
}

export interface RawPublicMatch {
  id: string;
  tournament_id: string;
  round: string;
  match_order: number;
  status: MatchStatus;
  winner_id: string | null;
  scheduled_time: Date | null;
  actual_start_time: Date | null;
  end_time: Date | null;
  court: string | null;
  player1: { id: string; name: string; avatar_url: string | null } | null;
  player2: { id: string; name: string; avatar_url: string | null } | null;
  team1: { id: string; name: string } | null;
  team2: { id: string; name: string } | null;
  sets: RawPublicMatchSet[];
  tournament?: {
    id: string;
    name: string;
    points_per_set: number;
    number_of_sets: number;
    stream_url: string | null;
    stream_title: string | null;
    is_public_spectator_enabled: boolean;
  };
}

export interface PublicTournamentSummary {
  id: string;
  name: string;
  tournament_number: string;
  type: TournamentType;
  status: TournamentStatus;
  points_per_set: number;
  number_of_sets: number;
  max_participants: number;
  current_participants: number;
  start_date: string;
  end_date: string;
  stream_url: string | null;
  stream_title: string | null;
  is_public_spectator_enabled: boolean;
  live_match_count: number;
  watching_count: number;
}

export interface PublicStandingRow {
  rank: number;
  id: string;
  name: string;
  wins: number;
  losses: number;
  sets_won: number;
  sets_lost: number;
  points_won: number;
  points_lost: number;
  points: number;
  streak: string;
}

function toIsoDate(value: Date): string {
  return value.toISOString().split('T')[0];
}

function toSafeUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    if (['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password) {
      return value;
    }
    return null;
  } catch {
    return null;
  }
}

export function computeCurrentServer(
  status: MatchStatus,
  setNumber: number,
  player1Score: number,
  player2Score: number,
  pointsPerSet: number
): 'player1' | 'player2' | null {
  if (status !== 'in_progress') return null;

  const startingSide: 'player1' | 'player2' = setNumber % 2 === 1 ? 'player1' : 'player2';
  const otherSide: 'player1' | 'player2' = startingSide === 'player1' ? 'player2' : 'player1';
  const totalPoints = player1Score + player2Score;
  const deuceThreshold = Math.max(1, pointsPerSet - 1);

  if (player1Score >= deuceThreshold && player2Score >= deuceThreshold) {
    const deucePoints = totalPoints - deuceThreshold * 2;
    const baseSide: 'player1' | 'player2' =
      Math.floor((deuceThreshold * 2) / 2) % 2 === 0 ? startingSide : otherSide;
    return deucePoints % 2 === 0
      ? baseSide
      : baseSide === 'player1'
        ? 'player2'
        : 'player1';
  }

  return Math.floor(totalPoints / 2) % 2 === 0 ? startingSide : otherSide;
}

export function sanitizePublicTournamentSummary(
  tournament: RawPublicTournament,
  liveMatchCount: number,
  watchingCount: number
): PublicTournamentSummary {
  return {
    id: tournament.id,
    name: tournament.name,
    tournament_number: tournament.tournament_number,
    type: tournament.type,
    status: tournament.status,
    points_per_set: tournament.points_per_set,
    number_of_sets: tournament.number_of_sets,
    max_participants: tournament.max_participants,
    current_participants: tournament.current_participants,
    start_date: toIsoDate(tournament.start_date),
    end_date: toIsoDate(tournament.end_date),
    stream_url: toSafeUrl(tournament.stream_url),
    stream_title: tournament.stream_title ?? null,
    is_public_spectator_enabled: tournament.is_public_spectator_enabled,
    live_match_count: liveMatchCount,
    watching_count: watchingCount,
  };
}

export function sanitizePublicMatch(
  match: RawPublicMatch,
  pointsPerSet = 11,
  numberOfSets = 3
) {
  const effectivePointsPerSet = match.tournament?.points_per_set ?? pointsPerSet;
  const effectiveNumberOfSets = match.tournament?.number_of_sets ?? numberOfSets;

  const sortedSets = [...match.sets]
    .sort((a, b) => a.set_number - b.set_number)
    .map((set) => ({
      id: set.id,
      set_number: set.set_number,
      player1_score: set.player1_score,
      player2_score: set.player2_score,
      winner_id: set.winner_id,
      duration_seconds: set.duration_seconds,
      started_at: set.started_at ? set.started_at.toISOString() : null,
      ended_at: set.ended_at ? set.ended_at.toISOString() : null,
    }));

  const activeSet = sortedSets.find((set) => !set.winner_id) ?? null;
  const lastSet = sortedSets.length > 0 ? sortedSets[sortedSets.length - 1] : null;
  const scoreSet = activeSet ?? lastSet;

  const player1Sets = sortedSets.filter((set) => set.winner_id === 'player1').length;
  const player2Sets = sortedSets.filter((set) => set.winner_id === 'player2').length;
  const player1Points = scoreSet?.player1_score ?? 0;
  const player2Points = scoreSet?.player2_score ?? 0;

  const deuceThreshold = Math.max(1, effectivePointsPerSet - 1);
  const isDeuce =
    Boolean(activeSet) &&
    match.status === 'in_progress' &&
    player1Points >= deuceThreshold &&
    player2Points >= deuceThreshold;

  const server = activeSet
    ? computeCurrentServer(
        match.status,
        activeSet.set_number,
        activeSet.player1_score,
        activeSet.player2_score,
        effectivePointsPerSet
      )
    : null;

  return {
    id: match.id,
    tournament_id: match.tournament_id,
    round: match.round,
    match_order: match.match_order,
    status: match.status,
    winner_id: match.winner_id,
    scheduled_time: match.scheduled_time ? match.scheduled_time.toISOString() : null,
    actual_start_time: match.actual_start_time ? match.actual_start_time.toISOString() : null,
    end_time: match.end_time ? match.end_time.toISOString() : null,
    court: match.court ?? null,
    points_per_set: effectivePointsPerSet,
    number_of_sets: effectiveNumberOfSets,
    player1: match.player1
      ? {
          id: match.player1.id,
          name: match.player1.name,
          avatar_url: toSafeUrl(match.player1.avatar_url),
        }
      : null,
    player2: match.player2
      ? {
          id: match.player2.id,
          name: match.player2.name,
          avatar_url: toSafeUrl(match.player2.avatar_url),
        }
      : null,
    team1: match.team1 ? { id: match.team1.id, name: match.team1.name } : null,
    team2: match.team2 ? { id: match.team2.id, name: match.team2.name } : null,
    sets: sortedSets,
    current_set: activeSet,
    current_set_number: activeSet?.set_number ?? lastSet?.set_number ?? 1,
    score: {
      player1_sets: player1Sets,
      player2_sets: player2Sets,
      player1_points: player1Points,
      player2_points: player2Points,
    },
    is_deuce: isDeuce,
    server,
  };
}

export function computePublicStandings(
  tournamentType: TournamentType,
  registeredParticipants: Array<{ id: string; name: string }>,
  teams: Array<{ id: string; name: string }>,
  matches: Array<{
    status: MatchStatus;
    winner_id: string | null;
    end_time: Date | null;
    player1: { id: string; name: string } | null;
    player2: { id: string; name: string } | null;
    team1: { id: string; name: string } | null;
    team2: { id: string; name: string } | null;
    sets: Array<{ winner_id: string | null; player1_score: number; player2_score: number }>;
  }>
): PublicStandingRow[] {
  const isTeamTournament = tournamentType === 'teams';
  const statsMap = new Map<
    string,
    {
      id: string;
      name: string;
      wins: number;
      losses: number;
      sets_won: number;
      sets_lost: number;
      points_won: number;
      points_lost: number;
      results: Array<'W' | 'L'>;
    }
  >();

  const seedList = isTeamTournament ? teams : registeredParticipants;
  for (const entry of seedList) {
    statsMap.set(entry.id, {
      id: entry.id,
      name: entry.name,
      wins: 0,
      losses: 0,
      sets_won: 0,
      sets_lost: 0,
      points_won: 0,
      points_lost: 0,
      results: [],
    });
  }

  const completedMatches = matches
    .filter((m) => m.status === 'completed')
    .sort((a, b) => (b.end_time?.getTime() ?? 0) - (a.end_time?.getTime() ?? 0));

  for (const match of completedMatches) {
    const side1 = isTeamTournament ? match.team1 : match.player1;
    const side2 = isTeamTournament ? match.team2 : match.player2;
    if (!side1 || !side2) continue;

    if (!statsMap.has(side1.id)) {
      statsMap.set(side1.id, {
        id: side1.id,
        name: side1.name,
        wins: 0,
        losses: 0,
        sets_won: 0,
        sets_lost: 0,
        points_won: 0,
        points_lost: 0,
        results: [],
      });
    }
    if (!statsMap.has(side2.id)) {
      statsMap.set(side2.id, {
        id: side2.id,
        name: side2.name,
        wins: 0,
        losses: 0,
        sets_won: 0,
        sets_lost: 0,
        points_won: 0,
        points_lost: 0,
        results: [],
      });
    }

    const row1 = statsMap.get(side1.id)!;
    const row2 = statsMap.get(side2.id)!;

    if (match.winner_id === 'player1') {
      row1.wins += 1;
      row1.results.push('W');
      row2.losses += 1;
      row2.results.push('L');
    } else if (match.winner_id === 'player2') {
      row2.wins += 1;
      row2.results.push('W');
      row1.losses += 1;
      row1.results.push('L');
    }

    for (const set of match.sets) {
      if (set.winner_id === 'player1') {
        row1.sets_won += 1;
        row2.sets_lost += 1;
      } else if (set.winner_id === 'player2') {
        row2.sets_won += 1;
        row1.sets_lost += 1;
      }
      row1.points_won += set.player1_score;
      row1.points_lost += set.player2_score;
      row2.points_won += set.player2_score;
      row2.points_lost += set.player1_score;
    }
  }

  return Array.from(statsMap.values())
    .sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      const setDiff = b.sets_won - b.sets_lost - (a.sets_won - a.sets_lost);
      if (setDiff !== 0) return setDiff;
      const pointDiff = b.points_won - b.points_lost - (a.points_won - a.points_lost);
      if (pointDiff !== 0) return pointDiff;
      return a.name.localeCompare(b.name);
    })
    .map((row, idx) => {
      const streakType = row.results[0];
      let streakCount = 0;
      for (const result of row.results) {
        if (result === streakType) streakCount += 1;
        else break;
      }
      return {
        rank: idx + 1,
        id: row.id,
        name: row.name,
        wins: row.wins,
        losses: row.losses,
        sets_won: row.sets_won,
        sets_lost: row.sets_lost,
        points_won: row.points_won,
        points_lost: row.points_lost,
        points: row.wins * 3,
        streak: streakType ? `${streakType}${streakCount}` : '-',
      };
    });
}
