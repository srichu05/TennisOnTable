import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/apiClient';

export interface DashboardStats {
  activeTournaments: number;
  ongoingMatches: number;
  totalParticipants: number;
  completedMatches: number;
}

export function useDashboardStats() {
  return useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => apiFetch<DashboardStats>('/api/dashboard/stats'),
  });
}
