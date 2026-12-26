import { useEffect, useState, useCallback } from 'react';
import { apiFetch, AuthenticatedEventSource, openAuthenticatedEventSource } from '@/lib/apiClient';
import { DbActivity, DbMatch } from '@/types/database';

interface DashboardStats {
  activeTournaments: number;
  ongoingMatches: number;
  totalParticipants: number;
  completedMatches: number;
}

interface LiveMatch extends DbMatch {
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

interface DashboardResponse {
  stats: DashboardStats;
  liveMatches: LiveMatch[];
  upcomingMatches: (DbMatch & {
    tournament?: { name: string } | null;
    player1?: { id: string; name: string } | null;
    player2?: { id: string; name: string } | null;
  })[];
  recentActivities: DbActivity[];
}

interface UseRealtimeDashboardResult {
  stats: DashboardStats;
  liveMatches: LiveMatch[];
  upcomingMatches: DashboardResponse['upcomingMatches'];
  recentActivities: DbActivity[];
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
  const [upcomingMatches, setUpcomingMatches] = useState<DashboardResponse['upcomingMatches']>([]);
  const [recentActivities, setRecentActivities] = useState<DbActivity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboardData = useCallback(async (showSpinner = false) => {
    try {
      if (showSpinner) setIsLoading(true);
      setError(null);

      const data = await apiFetch<DashboardResponse>('/api/dashboard');
      setStats(data.stats);
      setLiveMatches(data.liveMatches);
      setUpcomingMatches(data.upcomingMatches);
      setRecentActivities(data.recentActivities);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load dashboard';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData(true);

    let eventSource: AuthenticatedEventSource | null = null;
    let isCancelled = false;

    openAuthenticatedEventSource('/api/events/dashboard').then((es) => {
      if (!es || isCancelled) {
        es?.close();
        return;
      }
      eventSource = es;
      es.addEventListener('update', () => {
        fetchDashboardData(false);
      });
    });

    const pollInterval = setInterval(() => {
      fetchDashboardData(false);
    }, 10_000);

    return () => {
      isCancelled = true;
      eventSource?.close();
      clearInterval(pollInterval);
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
