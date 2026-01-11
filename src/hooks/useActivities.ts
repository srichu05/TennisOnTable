import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { DbActivity } from '@/types/database';

export function useActivities(limit: number = 10) {
  return useQuery({
    queryKey: ['activities', limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('activities')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data as DbActivity[];
    },
  });
}

export function useTournamentActivities(tournamentId: string | undefined, limit: number = 10) {
  return useQuery({
    queryKey: ['activities', 'tournament', tournamentId, limit],
    queryFn: async () => {
      if (!tournamentId) throw new Error('Tournament ID is required');
      
      const { data, error } = await supabase
        .from('activities')
        .select('*')
        .eq('tournament_id', tournamentId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data as DbActivity[];
    },
    enabled: !!tournamentId,
  });
}
