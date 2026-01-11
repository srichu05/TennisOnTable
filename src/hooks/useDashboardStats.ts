import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface DashboardStats {
  activeTournaments: number;
  ongoingMatches: number;
  totalParticipants: number;
  completedMatches: number;
}

export function useDashboardStats() {
  return useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      // Get active tournaments count
      const { count: activeTournaments, error: tournamentsError } = await supabase
        .from('tournaments')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'active');

      if (tournamentsError) throw tournamentsError;

      // Get ongoing matches count
      const { count: ongoingMatches, error: ongoingError } = await supabase
        .from('matches')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'in_progress');

      if (ongoingError) throw ongoingError;

      // Get total participants count
      const { count: totalParticipants, error: participantsError } = await supabase
        .from('participants')
        .select('*', { count: 'exact', head: true });

      if (participantsError) throw participantsError;

      // Get completed matches count
      const { count: completedMatches, error: completedError } = await supabase
        .from('matches')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'completed');

      if (completedError) throw completedError;

      return {
        activeTournaments: activeTournaments || 0,
        ongoingMatches: ongoingMatches || 0,
        totalParticipants: totalParticipants || 0,
        completedMatches: completedMatches || 0,
      } as DashboardStats;
    },
  });
}
