import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Tables } from '@/integrations/supabase/types';

type Match = Tables<'matches'>;
type Tournament = Tables<'tournaments'>;
type Activity = Tables<'activities'>;

interface DashboardStats {
  activeTournaments: number;
  ongoingMatches: number;
  totalParticipants: number;
  completedMatches: number;
}

interface LiveMatch extends Match {
  tournament?: { name: string } | null;
  player1?: { id: string; name: string } | null;
  player2?: { id: string; name: string } | null;
  currentSet?: {
    player1_score: number;
    player2_score: number;
    set_number: number;
  } | null;
  player1Sets: number;
  player2Sets: number;
}

interface UseRealtimeDashboardResult {
  stats: DashboardStats;
  liveMatches: LiveMatch[];
  upcomingMatches: Match[];
  recentActivities: Activity[];
  isLoading: boolean;
  error: string | null;
}

export function useRealtimeDashboard(): UseRealtimeDashboardResult {
  const [stats, setStats] = useState<DashboardStats>({
    activeTournaments: 0,
    ongoingMatches: 0,
    totalParticipants: 0,
    completedMatches: 0,
  });
  const [liveMatches, setLiveMatches] = useState<LiveMatch[]>([]);
  const [upcomingMatches, setUpcomingMatches] = useState<Match[]>([]);
  const [recentActivities, setRecentActivities] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboardData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Fetch stats in parallel
      const [
        { count: activeTournaments },
        { count: ongoingMatches },
        { count: totalParticipants },
        { count: completedMatches },
      ] = await Promise.all([
        supabase.from('tournaments').select('*', { count: 'exact', head: true }).eq('status', 'active'),
        supabase.from('matches').select('*', { count: 'exact', head: true }).eq('status', 'in_progress'),
        supabase.from('participants').select('*', { count: 'exact', head: true }),
        supabase.from('matches').select('*', { count: 'exact', head: true }).eq('status', 'completed'),
      ]);

      setStats({
        activeTournaments: activeTournaments || 0,
        ongoingMatches: ongoingMatches || 0,
        totalParticipants: totalParticipants || 0,
        completedMatches: completedMatches || 0,
      });

      // Fetch live matches with details
      const { data: liveMatchesData } = await supabase
        .from('matches')
        .select(`
          *,
          tournament:tournaments(name),
          player1:participants!matches_player1_id_fkey(id, name),
          player2:participants!matches_player2_id_fkey(id, name)
        `)
        .eq('status', 'in_progress')
        .order('actual_start_time', { ascending: false })
        .limit(5);

      // Get current sets for live matches
      if (liveMatchesData && liveMatchesData.length > 0) {
        const matchIds = liveMatchesData.map(m => m.id);
        const { data: setsData } = await supabase
          .from('match_sets')
          .select('*')
          .in('match_id', matchIds)
          .order('set_number', { ascending: true });

        const enrichedMatches: LiveMatch[] = liveMatchesData.map(match => {
          const matchSets = setsData?.filter(s => s.match_id === match.id) || [];
          const currentSet = matchSets.find(s => !s.winner_id);
          const player1Sets = matchSets.filter(s => s.winner_id === 'player1').length;
          const player2Sets = matchSets.filter(s => s.winner_id === 'player2').length;

          return {
            ...match,
            currentSet: currentSet ? {
              player1_score: currentSet.player1_score,
              player2_score: currentSet.player2_score,
              set_number: currentSet.set_number,
            } : null,
            player1Sets,
            player2Sets,
          };
        });

        setLiveMatches(enrichedMatches);
      } else {
        setLiveMatches([]);
      }

      // Fetch upcoming matches
      const { data: upcomingData } = await supabase
        .from('matches')
        .select(`
          *,
          tournament:tournaments(name),
          player1:participants!matches_player1_id_fkey(id, name),
          player2:participants!matches_player2_id_fkey(id, name)
        `)
        .eq('status', 'scheduled')
        .order('scheduled_time', { ascending: true })
        .limit(5);

      setUpcomingMatches(upcomingData || []);

      // Fetch recent activities
      const { data: activitiesData } = await supabase
        .from('activities')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(10);

      setRecentActivities(activitiesData || []);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load dashboard';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();

    // Set up real-time subscriptions
    const channel = supabase
      .channel('dashboard-updates')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'matches' },
        () => {
          console.log('Match update on dashboard');
          fetchDashboardData();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'match_sets' },
        () => {
          console.log('Set update on dashboard');
          fetchDashboardData();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tournaments' },
        () => {
          console.log('Tournament update on dashboard');
          fetchDashboardData();
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'activities' },
        (payload) => {
          console.log('New activity');
          setRecentActivities(prev => [payload.new as Activity, ...prev.slice(0, 9)]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchDashboardData]);

  return {
    stats,
    liveMatches,
    upcomingMatches,
    recentActivities,
    isLoading,
    error,
  };
}
