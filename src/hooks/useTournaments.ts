import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/apiClient';
import {
  DbMatch,
  DbMatchSet,
  DbParticipant,
  DbTeam,
  DbTeamMember,
  DbTournament,
  TournamentInsert,
  TournamentUpdate,
} from '@/types/database';
import { useToast } from '@/hooks/use-toast';
import { handleError } from '@/lib/errorSanitizer';

export interface TournamentDetailsResponse extends DbTournament {
  participants: (DbParticipant & {
    registrationStatus: string;
    seedNumber: number | null;
    registration_date?: string;
  })[];
  matches: (DbMatch & {
    player1: { id: string; name: string; avatar_url: string | null } | null;
    player2: { id: string; name: string; avatar_url: string | null } | null;
    team1: { id: string; name: string } | null;
    team2: { id: string; name: string } | null;
    sets: DbMatchSet[];
  })[];
  teams: (DbTeam & {
    captain: Pick<DbParticipant, 'id' | 'name' | 'avatar_url'>;
    members: (DbTeamMember & {
      participant: Pick<DbParticipant, 'id' | 'name' | 'avatar_url' | 'skill_level'>;
    })[];
  })[];
}

export function useTournaments() {
  return useQuery({
    queryKey: ['tournaments'],
    queryFn: () => apiFetch<DbTournament[]>('/api/tournaments'),
  });
}

export function useTournament(id: string | undefined) {
  return useQuery({
    queryKey: ['tournaments', id],
    queryFn: () => {
      if (!id) throw new Error('Tournament ID is required');
      return apiFetch<DbTournament>(`/api/tournaments/${id}`);
    },
    enabled: !!id,
  });
}

export function useTournamentWithParticipants(id: string | undefined) {
  return useQuery({
    queryKey: ['tournaments', id, 'with-participants'],
    queryFn: () => {
      if (!id) throw new Error('Tournament ID is required');
      return apiFetch<TournamentDetailsResponse>(`/api/tournaments/${id}/details`);
    },
    enabled: !!id,
  });
}

export function useCreateTournament() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (tournament: Omit<TournamentInsert, 'organizer_id'> & { organizer_id?: string }) =>
      apiFetch<DbTournament>('/api/tournaments', {
        method: 'POST',
        body: {
          name: tournament.name,
          type: tournament.type,
          status: tournament.status || 'draft',
          points_per_set: tournament.points_per_set,
          number_of_sets: tournament.number_of_sets,
          max_participants: tournament.max_participants,
          start_date: tournament.start_date,
          end_date: tournament.end_date,
          idempotency_key: crypto.randomUUID(),
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tournaments'] });
      queryClient.invalidateQueries({ queryKey: ['activities'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      toast({
        title: 'Tournament created',
        description: 'Your tournament has been created successfully.',
      });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useCreateTournament');
      toast({
        title: 'Error creating tournament',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}

export function useUpdateTournament() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: TournamentUpdate }) =>
      apiFetch<DbTournament>(`/api/tournaments/${id}`, {
        method: 'PATCH',
        body: updates,
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['tournaments'] });
      queryClient.invalidateQueries({ queryKey: ['tournaments', data.id] });
      queryClient.invalidateQueries({ queryKey: ['tournaments', data.id, 'with-participants'] });
      toast({
        title: 'Tournament updated',
        description: 'Tournament has been updated successfully.',
      });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useUpdateTournament');
      toast({
        title: 'Error updating tournament',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}

export function useDeleteTournament() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ success: boolean }>(`/api/tournaments/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tournaments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      toast({
        title: 'Tournament deleted',
        description: 'Tournament has been deleted successfully.',
      });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useDeleteTournament');
      toast({
        title: 'Error deleting tournament',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}

export function useEnrollInTournament() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({ tournamentId, name }: { tournamentId: string; name: string }) =>
      apiFetch(`/api/tournaments/${tournamentId}/register`, {
        method: 'POST',
        body: { name },
      }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['participants'] });
      queryClient.invalidateQueries({ queryKey: ['participants', 'me'] });
      queryClient.invalidateQueries({ queryKey: ['tournaments'] });
      queryClient.invalidateQueries({
        queryKey: ['tournaments', variables.tournamentId, 'with-participants'],
      });
      toast({
        title: 'Registration received',
        description: 'You are registered for the tournament.',
      });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useEnrollInTournament');
      toast({
        title: 'Registration failed',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}

export function useGenerateFixtures() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (tournamentId: string) =>
      apiFetch<DbMatch[]>(`/api/tournaments/${tournamentId}/fixtures/generate`, {
        method: 'POST',
      }),
    onSuccess: (_, tournamentId) => {
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['matches', tournamentId] });
      queryClient.invalidateQueries({ queryKey: ['tournaments', tournamentId, 'with-participants'] });
      toast({
        title: 'Bracket Generated',
        description: 'Tournament fixtures have been generated successfully.',
      });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useGenerateFixtures');
      toast({
        title: 'Error generating fixtures',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}
