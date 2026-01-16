import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { DbMatch, DbMatchSet, DbMatchPoint, MatchInsert, MatchUpdate, MatchStatus } from '@/types/database';
import { useToast } from '@/hooks/use-toast';
import { handleError } from '@/lib/errorSanitizer';

export interface MatchWithDetails extends DbMatch {
  tournament: { name: string; points_per_set: number; number_of_sets: number };
  player1: { id: string; name: string; avatar_url: string | null } | null;
  player2: { id: string; name: string; avatar_url: string | null } | null;
  team1: { id: string; name: string } | null;
  team2: { id: string; name: string } | null;
  sets: DbMatchSet[];
}

export function useMatches(tournamentId?: string) {
  return useQuery({
    queryKey: ['matches', tournamentId],
    queryFn: async () => {
      let query = supabase
        .from('matches')
        .select(`
          *,
          tournament:tournaments(name, points_per_set, number_of_sets),
          player1:participants!matches_player1_id_fkey(id, name, avatar_url),
          player2:participants!matches_player2_id_fkey(id, name, avatar_url),
          team1:teams!matches_team1_id_fkey(id, name),
          team2:teams!matches_team2_id_fkey(id, name),
          sets:match_sets(*)
        `)
        .order('scheduled_time', { ascending: true });

      if (tournamentId) {
        query = query.eq('tournament_id', tournamentId);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data as MatchWithDetails[];
    },
  });
}

export function useMatch(id: string | undefined) {
  return useQuery({
    queryKey: ['matches', 'detail', id],
    queryFn: async () => {
      if (!id) throw new Error('Match ID is required');
      
      const { data, error } = await supabase
        .from('matches')
        .select(`
          *,
          tournament:tournaments(name, points_per_set, number_of_sets),
          player1:participants!matches_player1_id_fkey(id, name, avatar_url),
          player2:participants!matches_player2_id_fkey(id, name, avatar_url),
          team1:teams!matches_team1_id_fkey(id, name),
          team2:teams!matches_team2_id_fkey(id, name),
          sets:match_sets(*),
          points:match_points(*)
        `)
        .eq('id', id)
        .single();

      if (error) throw error;
      return data as MatchWithDetails & { points: DbMatchPoint[] };
    },
    enabled: !!id,
  });
}

export function useLiveMatches() {
  return useQuery({
    queryKey: ['matches', 'live'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('matches')
        .select(`
          *,
          tournament:tournaments(name, points_per_set, number_of_sets),
          player1:participants!matches_player1_id_fkey(id, name, avatar_url),
          player2:participants!matches_player2_id_fkey(id, name, avatar_url),
          sets:match_sets(*)
        `)
        .eq('status', 'in_progress')
        .order('actual_start_time', { ascending: false });

      if (error) throw error;
      return data as MatchWithDetails[];
    },
    refetchInterval: 5000, // Refresh every 5 seconds for live updates
  });
}

export function useUpcomingMatches(limit: number = 5) {
  return useQuery({
    queryKey: ['matches', 'upcoming', limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('matches')
        .select(`
          *,
          tournament:tournaments(name),
          player1:participants!matches_player1_id_fkey(id, name, avatar_url),
          player2:participants!matches_player2_id_fkey(id, name, avatar_url)
        `)
        .eq('status', 'scheduled')
        .gte('scheduled_time', new Date().toISOString())
        .order('scheduled_time', { ascending: true })
        .limit(limit);

      if (error) throw error;
      return data as MatchWithDetails[];
    },
  });
}

export function useCreateMatch() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (match: MatchInsert) => {
      const { data, error } = await supabase
        .from('matches')
        .insert({
          tournament_id: match.tournament_id,
          round: match.round,
          match_order: match.match_order,
          status: match.status,
          scheduled_time: match.scheduled_time,
          court: match.court,
          player1_id: match.player1_id,
          player2_id: match.player2_id,
          team1_id: match.team1_id,
          team2_id: match.team2_id,
        })
        .select()
        .single();

      if (error) throw error;
      return data as DbMatch;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['matches', data.tournament_id] });
      toast({
        title: 'Match created',
        description: 'Match has been created successfully.',
      });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useCreateMatch');
      toast({
        title: 'Error creating match',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}

export function useUpdateMatch() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: MatchUpdate }) => {
      const updateData: Record<string, unknown> = {};
      if (updates.round !== undefined) updateData.round = updates.round;
      if (updates.match_order !== undefined) updateData.match_order = updates.match_order;
      if (updates.status !== undefined) updateData.status = updates.status;
      if (updates.scheduled_time !== undefined) updateData.scheduled_time = updates.scheduled_time;
      if (updates.actual_start_time !== undefined) updateData.actual_start_time = updates.actual_start_time;
      if (updates.end_time !== undefined) updateData.end_time = updates.end_time;
      if (updates.court !== undefined) updateData.court = updates.court;
      if (updates.winner_id !== undefined) updateData.winner_id = updates.winner_id;
      if (updates.player1_id !== undefined) updateData.player1_id = updates.player1_id;
      if (updates.player2_id !== undefined) updateData.player2_id = updates.player2_id;

      const { data, error } = await supabase
        .from('matches')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as DbMatch;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['matches', 'detail', data.id] });
      queryClient.invalidateQueries({ queryKey: ['matches', 'live'] });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useUpdateMatch');
      toast({
        title: 'Error updating match',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}

export function useStartMatch() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (matchId: string) => {
      const { data: { user } } = await supabase.auth.getUser();

      // Update match status
      const { data: match, error: matchError } = await supabase
        .from('matches')
        .update({
          status: 'in_progress' as MatchStatus,
          actual_start_time: new Date().toISOString(),
        })
        .eq('id', matchId)
        .select()
        .single();

      if (matchError) throw matchError;

      // Create first set
      const { error: setError } = await supabase
        .from('match_sets')
        .insert({
          match_id: matchId,
          set_number: 1,
          started_at: new Date().toISOString(),
        });

      if (setError) throw setError;

      // Create activity
      if (user) {
        await supabase.from('activities').insert({
          type: 'match_started',
          description: 'A match has started',
          tournament_id: match.tournament_id,
          match_id: matchId,
          created_by: user.id,
        });
      }

      return match as DbMatch;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['matches', 'detail', data.id] });
      queryClient.invalidateQueries({ queryKey: ['matches', 'live'] });
      queryClient.invalidateQueries({ queryKey: ['activities'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      toast({
        title: 'Match started',
        description: 'The match has begun!',
      });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useStartMatch');
      toast({
        title: 'Error starting match',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}

export function useCompleteMatch() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ matchId, winnerId }: { matchId: string; winnerId: string }) => {
      const { data: { user } } = await supabase.auth.getUser();

      const { data: match, error } = await supabase
        .from('matches')
        .update({
          status: 'completed' as MatchStatus,
          end_time: new Date().toISOString(),
          winner_id: winnerId,
        })
        .eq('id', matchId)
        .select()
        .single();

      if (error) throw error;

      // Create activity
      if (user) {
        await supabase.from('activities').insert({
          type: 'match_completed',
          description: 'A match has been completed',
          tournament_id: match.tournament_id,
          match_id: matchId,
          created_by: user.id,
        });
      }

      return match as DbMatch;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['matches', 'detail', data.id] });
      queryClient.invalidateQueries({ queryKey: ['matches', 'live'] });
      queryClient.invalidateQueries({ queryKey: ['activities'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      toast({
        title: 'Match completed',
        description: 'The match has been completed.',
      });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useCompleteMatch');
      toast({
        title: 'Error completing match',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}

// Set management
export function useCreateSet() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ matchId, setNumber }: { matchId: string; setNumber: number }) => {
      const { data, error } = await supabase
        .from('match_sets')
        .insert({
          match_id: matchId,
          set_number: setNumber,
          started_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      return data as DbMatchSet;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['matches', 'detail', data.match_id] });
    },
  });
}

export function useUpdateSet() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ setId, updates }: { 
      setId: string; 
      updates: Partial<Pick<DbMatchSet, 'player1_score' | 'player2_score' | 'winner_id' | 'ended_at' | 'duration_seconds'>>
    }) => {
      const { data, error } = await supabase
        .from('match_sets')
        .update(updates)
        .eq('id', setId)
        .select()
        .single();

      if (error) throw error;
      return data as DbMatchSet;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['matches', 'detail', data.match_id] });
    },
  });
}

// Point recording
export function useRecordPoint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (point: {
      matchId: string;
      setId: string;
      pointNumber: number;
      scorer: 'player1' | 'player2';
      player1Score: number;
      player2Score: number;
      isDeuce: boolean;
    }) => {
      const { data, error } = await supabase
        .from('match_points')
        .insert({
          match_id: point.matchId,
          set_id: point.setId,
          point_number: point.pointNumber,
          scorer: point.scorer,
          player1_score_after: point.player1Score,
          player2_score_after: point.player2Score,
          is_deuce: point.isDeuce,
        })
        .select()
        .single();

      if (error) throw error;
      return data as DbMatchPoint;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['matches', 'detail', data.match_id] });
    },
  });
}
