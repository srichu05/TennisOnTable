import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/apiClient';
import { DbActivity } from '@/types/database';

export function useActivities(limit: number = 10) {
  return useQuery({
    queryKey: ['activities', limit],
    queryFn: () => apiFetch<DbActivity[]>(`/api/dashboard/activities?limit=${limit}`),
  });
}

export function useTournamentActivities(
  tournamentId: string | undefined,
  limit: number = 10
) {
  return useQuery({
    queryKey: ['activities', 'tournament', tournamentId, limit],
    queryFn: () => {
      if (!tournamentId) throw new Error('Tournament ID is required');
      return apiFetch<DbActivity[]>(
        `/api/dashboard/activities?tournamentId=${encodeURIComponent(tournamentId)}&limit=${limit}`
      );
    },
    enabled: !!tournamentId,
  });
}
