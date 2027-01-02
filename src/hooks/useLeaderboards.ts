import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/apiClient';
import type { PlayerTitle } from '@/hooks/usePlayerAnalytics';

export type LeaderboardSortBy =
  | 'wins'
  | 'elo'
  | 'winRate'
  | 'pointDiff'
  | 'deuceWinRate'
  | 'titles';

export interface LeaderboardTournamentOption {
  id: string;
  name: string;
  shortName: string;
  tournamentNumber: number | null;
  slug: string | null;
  status: string;
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  name: string;
  wins: number;
  losses: number;
  walkoverWins?: number;
  walkoverLosses?: number;
  winRate: number;
  points: number;
  pointDiff: number;
  deuceSetsWon: number;
  deuceSetsPlayed: number;
  deuceWinRate: number;
  titlesCount: number;
  titles: PlayerTitle[];
  eloRating: number;
  peakElo: number;
  streak: string;
  avatar: string;
  tournamentsPlayed: Array<{
    tournamentId: string;
    tournamentNumber: number | null;
    shortName: string;
  }>;
  debutTournamentNumber?: number | null;
  isDebutInLatest?: boolean;
}

export interface LeaderboardResponse {
  tournaments: LeaderboardTournamentOption[];
  sortBy?: LeaderboardSortBy;
  latestTournamentNumber?: number | null;
  leaderboard: LeaderboardEntry[];
  liveMatches: {
    id: string;
    player1: string;
    player2: string;
    score: string;
    currentSet: string;
    tournament: string;
    tournamentNumber?: number | null;
  }[];
  upcomingMatches: {
    id: string;
    player1: string;
    player2: string;
    opponent: string;
    tournament: string;
    tournamentNumber?: number | null;
    time: string;
    court: string;
  }[];
  recentResults: {
    id: string;
    player1: string;
    player2: string;
    opponent: string;
    result: string;
    score: string;
    isWalkover?: boolean;
    date: string;
    tournament: string;
    tournamentNumber?: number | null;
  }[];
  currentParticipantId: string | null;
}

export function useLeaderboards(
  tournamentId: string = 'all',
  sortBy: LeaderboardSortBy = 'wins'
) {
  return useQuery({
    queryKey: ['leaderboards', tournamentId, sortBy],
    queryFn: () => {
      const params = new URLSearchParams();
      if (tournamentId && tournamentId !== 'all') {
        params.set('tournamentId', tournamentId);
      }
      if (sortBy && sortBy !== 'wins') {
        params.set('sortBy', sortBy);
      }
      const query = params.toString() ? `?${params.toString()}` : '';
      return apiFetch<LeaderboardResponse>(`/api/leaderboards${query}`);
    },
    refetchInterval: 10_000,
  });
}
