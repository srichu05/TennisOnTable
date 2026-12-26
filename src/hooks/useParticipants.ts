import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/apiClient';
import {
  DbMatch,
  DbMatchSet,
  DbParticipant,
  DbTournament,
  ParticipantInsert,
  ParticipantUpdate,
  RegistrationStatus,
} from '@/types/database';
import { useToast } from '@/hooks/use-toast';
import { handleError } from '@/lib/errorSanitizer';

export interface ParticipantDetailResponse extends DbParticipant {
  matches: (DbMatch & {
    tournament: { id: string; name: string };
    player1: { id: string; name: string } | null;
    player2: { id: string; name: string } | null;
    sets: DbMatchSet[];
  })[];
  tournaments: (DbTournament & {
    registrationStatus: string;
    seedNumber: number | null;
  })[];
}

export function useParticipants() {
  return useQuery({
    queryKey: ['participants'],
    queryFn: () => apiFetch<DbParticipant[]>('/api/participants'),
  });
}

export function useMyParticipant() {
  return useQuery({
    queryKey: ['participants', 'me'],
    queryFn: () => apiFetch<DbParticipant | null>('/api/participants/me'),
  });
}

export function useParticipant(id: string | undefined) {
  return useQuery({
    queryKey: ['participants', id],
    queryFn: () => {
      if (!id) throw new Error('Participant ID is required');
      return apiFetch<ParticipantDetailResponse>(`/api/participants/${id}`);
    },
    enabled: !!id,
  });
}

export function useParticipantWithMatches(id: string | undefined) {
  return useQuery({
    queryKey: ['participants', id, 'with-matches'],
    queryFn: () => {
      if (!id) throw new Error('Participant ID is required');
      return apiFetch<ParticipantDetailResponse>(`/api/participants/${id}`);
    },
    enabled: !!id,
  });
}

export function useCreateParticipant() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (
      participant: Omit<ParticipantInsert, 'user_id'> & { user_id?: string | null }
    ) =>
      apiFetch<DbParticipant>('/api/participants', {
        method: 'POST',
        body: {
          name: participant.name,
          email: participant.email,
          phone: participant.phone || null,
          avatar_url: participant.avatar_url || null,
          skill_level: participant.skill_level,
          preferred_categories: participant.preferred_categories,
          user_id: participant.user_id || null,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['participants'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      toast({
        title: 'Participant added',
        description: 'Participant has been added successfully.',
      });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useCreateParticipant');
      toast({
        title: 'Error adding participant',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}

export function useImportParticipants() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (
      participants: (Omit<ParticipantInsert, 'user_id'> & { user_id?: string | null })[]
    ) =>
      apiFetch<DbParticipant[]>('/api/participants/import', {
        method: 'POST',
        body: { participants },
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['participants'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      toast({
        title: 'Participants imported',
        description: `${data.length} participants imported successfully.`,
      });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useImportParticipants');
      toast({
        title: 'Error importing participants',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}

export function useUpdateParticipant() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: ParticipantUpdate }) =>
      apiFetch<DbParticipant>(`/api/participants/${id}`, {
        method: 'PATCH',
        body: updates,
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['participants'] });
      queryClient.invalidateQueries({ queryKey: ['participants', data.id] });
      queryClient.invalidateQueries({ queryKey: ['participants', data.id, 'with-matches'] });
      toast({
        title: 'Participant updated',
        description: 'Participant has been updated successfully.',
      });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useUpdateParticipant');
      toast({
        title: 'Error updating participant',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}

export function useDeleteParticipant() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ success: boolean }>(`/api/participants/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['participants'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      toast({
        title: 'Participant deleted',
        description: 'Participant has been deleted successfully.',
      });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useDeleteParticipant');
      toast({
        title: 'Error deleting participant',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}

export function useRegisterParticipant() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({
      tournamentId,
      participantId,
      seedNumber,
    }: {
      tournamentId: string;
      participantId: string;
      seedNumber?: number;
    }) =>
      apiFetch(`/api/tournaments/${tournamentId}/participants`, {
        method: 'POST',
        body: {
          participant_id: participantId,
          seed_number: seedNumber ?? null,
        },
      }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['tournaments', variables.tournamentId] });
      queryClient.invalidateQueries({
        queryKey: ['tournaments', variables.tournamentId, 'with-participants'],
      });
      queryClient.invalidateQueries({ queryKey: ['activities'] });
      toast({
        title: 'Participant registered',
        description: 'Participant has been registered for the tournament.',
      });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useRegisterParticipant');
      toast({
        title: 'Error registering participant',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}

export function useUnregisterParticipant() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({
      tournamentId,
      participantId,
    }: {
      tournamentId: string;
      participantId: string;
    }) =>
      apiFetch<{ success: boolean }>(
        `/api/tournaments/${tournamentId}/participants/${participantId}`,
        {
          method: 'DELETE',
        }
      ),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['tournaments', variables.tournamentId] });
      queryClient.invalidateQueries({
        queryKey: ['tournaments', variables.tournamentId, 'with-participants'],
      });
      toast({
        title: 'Participant removed',
        description: 'Participant has been removed from the tournament.',
      });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useUnregisterParticipant');
      toast({
        title: 'Error removing participant',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}

export function useUpdateRegistrationStatus() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({
      tournamentId,
      participantId,
      status,
    }: {
      tournamentId: string;
      participantId: string;
      status: RegistrationStatus;
    }) =>
      apiFetch(`/api/tournaments/${tournamentId}/participants/${participantId}`, {
        method: 'PATCH',
        body: { status },
      }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['tournaments'] });
      queryClient.invalidateQueries({
        queryKey: ['tournaments', variables.tournamentId, 'with-participants'],
      });
      toast({
        title: 'Registration updated',
        description: `Participant status changed to ${variables.status}.`,
      });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useUpdateRegistrationStatus');
      toast({
        title: 'Unable to update registration',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}
