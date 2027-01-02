import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/apiClient';
import {
  DbMatch,
  DbMatchPoint,
  DbMatchSet,
  MatchInsert,
  MatchUpdate,
} from '@/types/database';
import { useToast } from '@/hooks/use-toast';
import { handleError } from '@/lib/errorSanitizer';

export interface MatchWithDetails extends DbMatch {
  tournament: {
    id?: string;
    name: string;
    shortName?: string | null;
    tournamentNumber?: number | null;
    points_per_set: number;
    number_of_sets: number;
  };
  player1: { id: string; name: string; avatar_url: string | null } | null;
  player2: { id: string; name: string; avatar_url: string | null } | null;
  team1: { id: string; name: string } | null;
  team2: { id: string; name: string } | null;
  sets: DbMatchSet[];
}

export function useMatches(tournamentId?: string) {
  return useQuery({
    queryKey: ['matches', tournamentId],
    queryFn: () => {
      const query = tournamentId ? `?tournamentId=${encodeURIComponent(tournamentId)}` : '';
      return apiFetch<MatchWithDetails[]>(`/api/matches${query}`);
    },
  });
}

export function useMatch(id: string | undefined) {
  return useQuery({
    queryKey: ['matches', 'detail', id],
    queryFn: () => {
      if (!id) throw new Error('Match ID is required');
      return apiFetch<MatchWithDetails & { points: DbMatchPoint[] }>(`/api/matches/${id}`);
    },
    enabled: !!id,
  });
}

export function useLiveMatches() {
  return useQuery({
    queryKey: ['matches', 'live'],
    queryFn: () => apiFetch<MatchWithDetails[]>('/api/matches/live'),
    refetchInterval: 5000,
  });
}

export function useUpcomingMatches(limit: number = 5) {
  return useQuery({
    queryKey: ['matches', 'upcoming', limit],
    queryFn: () => apiFetch<MatchWithDetails[]>(`/api/matches/upcoming?limit=${limit}`),
  });
}

export function useCreateMatch() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (match: MatchInsert) =>
      apiFetch<DbMatch>('/api/matches', {
        method: 'POST',
        body: match,
      }),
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
    mutationFn: ({ id, updates }: { id: string; updates: MatchUpdate }) =>
      apiFetch<DbMatch>(`/api/matches/${id}`, {
        method: 'PATCH',
        body: updates,
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['matches', 'detail', data.id] });
      queryClient.invalidateQueries({ queryKey: ['matches', 'live'] });
      queryClient.invalidateQueries({ queryKey: ['tournaments', data.tournament_id, 'with-participants'] });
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
    mutationFn: (matchId: string) =>
      apiFetch<DbMatch>(`/api/matches/${matchId}/start`, {
        method: 'POST',
      }),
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
    mutationFn: ({ matchId, winnerId }: { matchId: string; winnerId: string }) =>
      apiFetch<DbMatch>(`/api/matches/${matchId}/end`, {
        method: 'POST',
        body: { winner_id: winnerId },
      }),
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
