import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useMemo } from 'react';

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
  topPlayers: { id: string; name: string; matchesWon: number; matchesPlayed: number; winRate: number }[];
  matchesByMonth: { month: string; count: number }[];
}

export interface MatchAnalytics {
  matchesByStatus: { status: string; count: number }[];
  averageMatchDuration: number;
  averageSetsPerMatch: number;
  deucePercentage: number;
}

export function useReportingAnalytics() {
  // Fetch tournaments
  const { data: tournaments = [], isLoading: tournamentsLoading } = useQuery({
    queryKey: ['reporting', 'tournaments'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tournaments')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Fetch participants
  const { data: participants = [], isLoading: participantsLoading } = useQuery({
    queryKey: ['reporting', 'participants'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('participants')
        .select('*')
        .order('matches_won', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Fetch matches with sets
  const { data: matches = [], isLoading: matchesLoading } = useQuery({
    queryKey: ['reporting', 'matches'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('matches')
        .select(`
          *,
          tournament:tournaments(name),
          player1:participants!matches_player1_id_fkey(id, name),
          player2:participants!matches_player2_id_fkey(id, name),
          sets:match_sets(*)
        `)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Fetch match points for deuce analysis
  const { data: matchPoints = [], isLoading: pointsLoading } = useQuery({
    queryKey: ['reporting', 'match-points'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('match_points')
        .select('is_deuce')
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });

  // Compute tournament analytics
  const tournamentAnalytics = useMemo<TournamentAnalytics>(() => {
    const totalTournaments = tournaments.length;
    const activeTournaments = tournaments.filter(t => t.status === 'active').length;
    const completedTournaments = tournaments.filter(t => t.status === 'completed').length;
    const totalMatches = matches.length;
    const completedMatches = matches.filter(m => m.status === 'completed').length;

    // Group by type
    const typeGroups = tournaments.reduce((acc, t) => {
      acc[t.type] = (acc[t.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const tournamentsByType = Object.entries(typeGroups).map(([type, count]) => ({
      type: type.charAt(0).toUpperCase() + type.slice(1),
      count,
    }));

    // Group by status
    const statusGroups = tournaments.reduce((acc, t) => {
      acc[t.status] = (acc[t.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const tournamentsByStatus = Object.entries(statusGroups).map(([status, count]) => ({
      status: status.charAt(0).toUpperCase() + status.slice(1),
      count,
    }));

    // Monthly tournaments (last 6 months)
    const monthlyGroups: Record<string, number> = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = month.toLocaleString('default', { month: 'short', year: '2-digit' });
      monthlyGroups[key] = 0;
    }
    tournaments.forEach(t => {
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

    // Average participants
    const averageParticipants = totalTournaments > 0
      ? Math.round(tournaments.reduce((sum, t) => sum + t.current_participants, 0) / totalTournaments)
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

  // Compute player analytics
  const playerAnalytics = useMemo<PlayerAnalytics>(() => {
    const totalPlayers = participants.length;

    // Group by skill level
    const levelGroups = participants.reduce((acc, p) => {
      acc[p.skill_level] = (acc[p.skill_level] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const playersBySkillLevel = Object.entries(levelGroups).map(([level, count]) => ({
      level: level.charAt(0).toUpperCase() + level.slice(1),
      count,
    }));

    // Top players by win rate (min 5 matches)
    const topPlayers = participants
      .filter(p => p.matches_played >= 5)
      .map(p => ({
        id: p.id,
        name: p.name,
        matchesWon: p.matches_won,
        matchesPlayed: p.matches_played,
        winRate: p.matches_played > 0 ? (p.matches_won / p.matches_played) * 100 : 0,
      }))
      .sort((a, b) => b.winRate - a.winRate)
      .slice(0, 10);

    // Matches by month (last 6 months)
    const monthlyGroups: Record<string, number> = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = month.toLocaleString('default', { month: 'short', year: '2-digit' });
      monthlyGroups[key] = 0;
    }
    matches.forEach(m => {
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

  // Compute match analytics
  const matchAnalytics = useMemo<MatchAnalytics>(() => {
    // Group by status
    const statusGroups = matches.reduce((acc, m) => {
      acc[m.status] = (acc[m.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const matchesByStatus = Object.entries(statusGroups).map(([status, count]) => ({
      status: status.replace('_', ' ').charAt(0).toUpperCase() + status.replace('_', ' ').slice(1),
      count,
    }));

    // Average match duration (only completed matches with times)
    const completedWithTimes = matches.filter(
      m => m.status === 'completed' && m.actual_start_time && m.end_time
    );
    const totalDuration = completedWithTimes.reduce((sum, m) => {
      const start = new Date(m.actual_start_time!).getTime();
      const end = new Date(m.end_time!).getTime();
      return sum + (end - start);
    }, 0);
    const averageMatchDuration = completedWithTimes.length > 0
      ? Math.round(totalDuration / completedWithTimes.length / 60000) // in minutes
      : 0;

    // Average sets per match
    const matchesWithSets = matches.filter(m => m.sets && m.sets.length > 0);
    const totalSets = matchesWithSets.reduce((sum, m) => sum + (m.sets?.length || 0), 0);
    const averageSetsPerMatch = matchesWithSets.length > 0
      ? Math.round((totalSets / matchesWithSets.length) * 10) / 10
      : 0;

    // Deuce percentage
    const totalPoints = matchPoints.length;
    const deucePoints = matchPoints.filter(p => p.is_deuce).length;
    const deucePercentage = totalPoints > 0
      ? Math.round((deucePoints / totalPoints) * 1000) / 10
      : 0;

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
    isLoading: tournamentsLoading || participantsLoading || matchesLoading || pointsLoading,
  };
}

// Tournament-specific analytics for reports
export function useTournamentReportData(tournamentId: string | undefined) {
  return useQuery({
    queryKey: ['tournament-report', tournamentId],
    queryFn: async () => {
      if (!tournamentId) throw new Error('Tournament ID required');

      // Fetch tournament
      const { data: tournament, error: tournamentError } = await supabase
        .from('tournaments')
        .select('*')
        .eq('id', tournamentId)
        .single();
      if (tournamentError) throw tournamentError;

      // Fetch tournament participants with details
      const { data: tournamentParticipants, error: tpError } = await supabase
        .from('tournament_participants')
        .select(`
          *,
          participant:participants(*)
        `)
        .eq('tournament_id', tournamentId);
      if (tpError) throw tpError;

      // Fetch matches
      const { data: matches, error: matchesError } = await supabase
        .from('matches')
        .select(`
          *,
          player1:participants!matches_player1_id_fkey(id, name),
          player2:participants!matches_player2_id_fkey(id, name),
          sets:match_sets(*)
        `)
        .eq('tournament_id', tournamentId)
        .order('round', { ascending: true })
        .order('match_order', { ascending: true });
      if (matchesError) throw matchesError;

      // Calculate standings
      const standings = tournamentParticipants?.map(tp => {
        const playerMatches = matches?.filter(
          m => m.player1_id === tp.participant_id || m.player2_id === tp.participant_id
        ) || [];
        
        const completedMatches = playerMatches.filter(m => m.status === 'completed');
        const matchesWon = completedMatches.filter(m => m.winner_id === (m.player1_id === tp.participant_id ? 'player1' : 'player2')).length;
        
        let setsWon = 0;
        let setsLost = 0;
        let pointsWon = 0;
        let pointsLost = 0;

        completedMatches.forEach(m => {
          const isPlayer1 = m.player1_id === tp.participant_id;
          m.sets?.forEach(s => {
            if (s.winner_id === (isPlayer1 ? 'player1' : 'player2')) {
              setsWon++;
            } else if (s.winner_id) {
              setsLost++;
            }
            pointsWon += isPlayer1 ? s.player1_score : s.player2_score;
            pointsLost += isPlayer1 ? s.player2_score : s.player1_score;
          });
        });

        return {
          participantId: tp.participant_id,
          playerName: tp.participant?.name || 'Unknown',
          matchesPlayed: completedMatches.length,
          matchesWon,
          matchesLost: completedMatches.length - matchesWon,
          setsWon,
          setsLost,
          pointsWon,
          pointsLost,
          seedNumber: tp.seed_number,
        };
      }).sort((a, b) => {
        // Sort by matches won, then sets diff, then points diff
        if (b.matchesWon !== a.matchesWon) return b.matchesWon - a.matchesWon;
        const aSetDiff = a.setsWon - a.setsLost;
        const bSetDiff = b.setsWon - b.setsLost;
        if (bSetDiff !== aSetDiff) return bSetDiff - aSetDiff;
        const aPointDiff = a.pointsWon - a.pointsLost;
        const bPointDiff = b.pointsWon - b.pointsLost;
        return bPointDiff - aPointDiff;
      }).map((s, i) => ({ ...s, position: i + 1 })) || [];

      return {
        tournament,
        participants: tournamentParticipants,
        matches,
        standings,
      };
    },
    enabled: !!tournamentId,
  });
}
