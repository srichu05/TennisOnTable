import { getApiBaseUrl } from './apiClient';
import { MatchStatus, TournamentStatus, TournamentType } from '../types/database';
import type { SpectatorProfile } from './spectator';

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

export interface PublicMatchSet {
  id: string;
  set_number: number;
  player1_score: number;
  player2_score: number;
  winner_id: string | null;
  duration_seconds: number | null;
  started_at: string | null;
  ended_at: string | null;
}

export interface PublicMatch {
  id: string;
  tournament_id: string;
  round: string;
  match_order: number;
  status: MatchStatus;
  winner_id: string | null;
  scheduled_time: string | null;
  actual_start_time: string | null;
  end_time: string | null;
  court: string | null;
  points_per_set: number;
  number_of_sets: number;
  player1: { id: string; name: string; avatar_url: string | null } | null;
  player2: { id: string; name: string; avatar_url: string | null } | null;
  team1: { id: string; name: string } | null;
  team2: { id: string; name: string } | null;
  sets: PublicMatchSet[];
  current_set: PublicMatchSet | null;
  current_set_number: number;
  score: {
    player1_sets: number;
    player2_sets: number;
    player1_points: number;
    player2_points: number;
  };
  is_deuce: boolean;
  server: 'player1' | 'player2' | null;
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

export interface PublicSpectatorSnapshot {
  count: number;
  viewers: Array<{ label: string }>;
}

export interface PublicTournamentDetailsResponse {
  tournament: PublicTournamentSummary;
  matches: PublicMatch[];
  live_matches: PublicMatch[];
  upcoming_matches: PublicMatch[];
  completed_matches: PublicMatch[];
  standings: PublicStandingRow[];
  spectators: PublicSpectatorSnapshot;
}

/**
 * Strictly unauthenticated fetch helper for public spectator endpoints.
 * Never attaches Clerk credentials or Authorization headers.
 */
async function publicFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (body && typeof body.error === 'string') {
        message = body.error;
      }
    } catch {
      // ignore non-JSON body
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export function fetchPublicTournaments(): Promise<PublicTournamentSummary[]> {
  return publicFetch<PublicTournamentSummary[]>('/api/public/tournaments');
}

export function fetchPublicTournament(tournamentId: string): Promise<PublicTournamentDetailsResponse> {
  return publicFetch<PublicTournamentDetailsResponse>(
    `/api/public/tournaments/${encodeURIComponent(tournamentId)}`
  );
}

export function fetchPublicMatch(
  tournamentId: string,
  matchId: string
): Promise<PublicMatch> {
  return publicFetch<PublicMatch>(
    `/api/public/tournaments/${encodeURIComponent(tournamentId)}/matches/${encodeURIComponent(matchId)}`
  );
}

export function pingSpectatorPresence(
  tournamentId: string,
  payload: SpectatorProfile & { viewerId: string }
): Promise<PublicSpectatorSnapshot> {
  return publicFetch<PublicSpectatorSnapshot>(
    `/api/public/tournaments/${encodeURIComponent(tournamentId)}/spectators/ping`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export function buildPublicStreamUrl(
  tournamentId: string,
  params: SpectatorProfile & { viewerId?: string }
): string {
  const url = new URL(`${getApiBaseUrl()}/api/public/tournaments/${encodeURIComponent(tournamentId)}/stream`);
  if (params.viewerId) url.searchParams.set('viewerId', params.viewerId);
  if (params.name) url.searchParams.set('name', params.name);
  if (params.unit) url.searchParams.set('unit', params.unit);
  return url.toString();
}

export function getMatchSideNames(match: PublicMatch): { side1: string; side2: string } {
  return {
    side1: match.player1?.name || match.team1?.name || 'TBD',
    side2: match.player2?.name || match.team2?.name || 'TBD',
  };
}
