import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/apiClient';

export interface LeaderboardEntry {
  rank: number;
  id: string;
  name: string;
  wins: number;
  losses: number;
  points: number;
  streak: string;
  avatar: string;
}

export interface LeaderboardResponse {
  tournaments: { id: string; name: string; status: string }[];
  leaderboard: LeaderboardEntry[];
  liveMatches: {
    id: string;
    player1: string;
    player2: string;
    score: string;
    currentSet: string;
    tournament: string;
  }[];
  upcomingMatches: {
    id: string;
    player1: string;
    player2: string;
    opponent: string;
    tournament: string;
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
    date: string;
    tournament: string;
  }[];
  currentParticipantId: string | null;
}

export function useLeaderboards(tournamentId: string = 'all') {
  return useQuery({
    queryKey: ['leaderboards', tournamentId],
    queryFn: () => {
      const query =
        tournamentId && tournamentId !== 'all'
          ? `?tournamentId=${encodeURIComponent(tournamentId)}`
          : '';
      return apiFetch<LeaderboardResponse>(`/api/leaderboards${query}`);
    },
    refetchInterval: 10_000,
  });
}
