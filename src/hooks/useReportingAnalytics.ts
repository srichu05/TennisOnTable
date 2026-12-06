import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { apiFetch } from '@/lib/apiClient';
import { DbMatchSet, DbParticipant, DbTournament, DbMatch } from '@/types/database';

export interface TournamentAnalytics {
  totalTournaments: number;
  activeTournaments: number;
  completedTournaments: number;
  totalMatches: number;
  completedMatches: number;
  tournamentsByType: { type: string; count: number }[];
  tournamentsByStatus: { status: string; count: number }[];
  monthlyTournaments: { month: string; count: number }[];
  averageParticipants: number;
}

export interface PlayerAnalytics {
  totalPlayers: number;
  playersBySkillLevel: { level: string; count: number }[];
  topPlayers: {
    id: string;
    name: string;
    matchesWon: number;
    matchesPlayed: number;
    winRate: number;
  }[];
  matchesByMonth: { month: string; count: number }[];
}

export interface MatchAnalytics {
  matchesByStatus: { status: string; count: number }[];
  averageMatchDuration: number;
  averageSetsPerMatch: number;
  deucePercentage: number;
}

interface ReportMatchRow extends DbMatch {
  tournament: { name: string } | null;
  player1: { id: string; name: string } | null;
  player2: { id: string; name: string } | null;
  sets: DbMatchSet[];
}

interface ReportingAnalyticsResponse {
  tournaments: DbTournament[];
  participants: DbParticipant[];
  matches: ReportMatchRow[];
  matchPoints: { is_deuce: boolean }[];
}

interface TournamentReportResponse {
  tournament: DbTournament;
  participants: Array<{
    id: string;
    tournament_id: string;
    participant_id: string;
    seed_number: number | null;
    status: string;
    participant: DbParticipant;
  }>;
  matches: ReportMatchRow[];
  standings: Array<{
    position: number;
    participantId: string;
    playerName: string;
    matchesPlayed: number;
    matchesWon: number;
    matchesLost: number;
    setsWon: number;
    setsLost: number;
    pointsWon: number;
    pointsLost: number;
    seedNumber: number | null;
  }>;
}

export function useReportingAnalytics() {
  const { data, isLoading } = useQuery({
    queryKey: ['reporting', 'analytics'],
    queryFn: () => apiFetch<ReportingAnalyticsResponse>('/api/reports/analytics'),
  });

  const tournaments = useMemo(() => data?.tournaments ?? [], [data]);
  const participants = useMemo(() => data?.participants ?? [], [data]);
  const matches = useMemo(() => data?.matches ?? [], [data]);
  const matchPoints = useMemo(() => data?.matchPoints ?? [], [data]);

  const tournamentAnalytics = useMemo<TournamentAnalytics>(() => {
    const totalTournaments = tournaments.length;
    const activeTournaments = tournaments.filter((t) => t.status === 'active').length;
    const completedTournaments = tournaments.filter((t) => t.status === 'completed').length;
    const totalMatches = matches.length;
    const completedMatches = matches.filter((m) => m.status === 'completed').length;

    const typeGroups = tournaments.reduce(
      (acc, t) => {
        acc[t.type] = (acc[t.type] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );
    const tournamentsByType = Object.entries(typeGroups).map(([type, count]) => ({
      type: type.charAt(0).toUpperCase() + type.slice(1),
      count,
    }));

    const statusGroups = tournaments.reduce(
      (acc, t) => {
        acc[t.status] = (acc[t.status] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );
    const tournamentsByStatus = Object.entries(statusGroups).map(([status, count]) => ({
      status: status.charAt(0).toUpperCase() + status.slice(1),
      count,
    }));

    const monthlyGroups: Record<string, number> = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = month.toLocaleString('default', { month: 'short', year: '2-digit' });
      monthlyGroups[key] = 0;
    }
    tournaments.forEach((t) => {
      const date = new Date(t.created_at);
      const key = date.toLocaleString('default', { month: 'short', year: '2-digit' });
      if (key in monthlyGroups) {
        monthlyGroups[key]++;
      }
    });
    const monthlyTournaments = Object.entries(monthlyGroups).map(([month, count]) => ({
      month,
      count,
    }));

    const averageParticipants =
      totalTournaments > 0
        ? Math.round(
            tournaments.reduce((sum, t) => sum + t.current_participants, 0) / totalTournaments
          )
        : 0;

    return {
      totalTournaments,
      activeTournaments,
      completedTournaments,
      totalMatches,
      completedMatches,
      tournamentsByType,
      tournamentsByStatus,
      monthlyTournaments,
      averageParticipants,
    };
  }, [tournaments, matches]);

  const playerAnalytics = useMemo<PlayerAnalytics>(() => {
    const totalPlayers = participants.length;

    const levelGroups = participants.reduce(
      (acc, p) => {
        acc[p.skill_level] = (acc[p.skill_level] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );
    const playersBySkillLevel = Object.entries(levelGroups).map(([level, count]) => ({
      level: level.charAt(0).toUpperCase() + level.slice(1),
      count,
    }));

    const topPlayers = participants
      .filter((p) => p.matches_played >= 5)
      .map((p) => ({
        id: p.id,
        name: p.name,
        matchesWon: p.matches_won,
        matchesPlayed: p.matches_played,
        winRate: p.matches_played > 0 ? (p.matches_won / p.matches_played) * 100 : 0,
      }))
      .sort((a, b) => b.winRate - a.winRate)
      .slice(0, 10);

    const monthlyGroups: Record<string, number> = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = month.toLocaleString('default', { month: 'short', year: '2-digit' });
      monthlyGroups[key] = 0;
    }
    matches.forEach((m) => {
      const date = new Date(m.created_at);
      const key = date.toLocaleString('default', { month: 'short', year: '2-digit' });
      if (key in monthlyGroups) {
        monthlyGroups[key]++;
      }
    });
    const matchesByMonth = Object.entries(monthlyGroups).map(([month, count]) => ({
      month,
      count,
    }));

    return {
      totalPlayers,
      playersBySkillLevel,
      topPlayers,
      matchesByMonth,
    };
  }, [participants, matches]);

  const matchAnalytics = useMemo<MatchAnalytics>(() => {
    const statusGroups = matches.reduce(
      (acc, m) => {
        acc[m.status] = (acc[m.status] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );
    const matchesByStatus = Object.entries(statusGroups).map(([status, count]) => ({
      status: status.replace('_', ' ').charAt(0).toUpperCase() + status.replace('_', ' ').slice(1),
      count,
    }));

    const completedWithTimes = matches.filter(
      (m) => m.status === 'completed' && m.actual_start_time && m.end_time
    );
    const totalDuration = completedWithTimes.reduce((sum, m) => {
      const start = new Date(m.actual_start_time!).getTime();
      const end = new Date(m.end_time!).getTime();
      return sum + (end - start);
    }, 0);
    const averageMatchDuration =
      completedWithTimes.length > 0
        ? Math.round(totalDuration / completedWithTimes.length / 60000)
        : 0;

    const matchesWithSets = matches.filter((m) => m.sets && m.sets.length > 0);
    const totalSets = matchesWithSets.reduce((sum, m) => sum + (m.sets?.length || 0), 0);
    const averageSetsPerMatch =
      matchesWithSets.length > 0 ? Math.round((totalSets / matchesWithSets.length) * 10) / 10 : 0;

    const totalPoints = matchPoints.length;
    const deucePoints = matchPoints.filter((p) => p.is_deuce).length;
    const deucePercentage =
      totalPoints > 0 ? Math.round((deucePoints / totalPoints) * 1000) / 10 : 0;

    return {
      matchesByStatus,
      averageMatchDuration,
      averageSetsPerMatch,
      deucePercentage,
    };
  }, [matches, matchPoints]);

  return {
    tournaments,
    participants,
    matches,
    tournamentAnalytics,
    playerAnalytics,
    matchAnalytics,
    isLoading,
  };
}

export function useTournamentReportData(tournamentId: string | undefined) {
  return useQuery({
    queryKey: ['tournament-report', tournamentId],
    queryFn: () => {
      if (!tournamentId) throw new Error('Tournament ID required');
      return apiFetch<TournamentReportResponse>(`/api/reports/tournaments/${tournamentId}`);
    },
    enabled: !!tournamentId,
  });
}
