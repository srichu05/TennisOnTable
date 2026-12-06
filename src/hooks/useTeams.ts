import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/apiClient';
import {
  DbMatch,
  DbMatchSet,
  DbParticipant,
  DbTeam,
  DbTeamMember,
  TeamInsert,
  TeamMemberInsert,
  TeamUpdate,
} from '@/types/database';
import { useToast } from '@/hooks/use-toast';

export interface TeamWithMembers extends DbTeam {
  captain: DbParticipant;
  members: (DbTeamMember & { participant: DbParticipant })[];
  tournament?: { id: string; name: string; type: string };
}

export interface TeamDetailResponse extends TeamWithMembers {
  tournament: { id: string; name: string; type: string };
  matches: (DbMatch & {
    team1: { id: string; name: string } | null;
    team2: { id: string; name: string } | null;
    sets: DbMatchSet[];
  })[];
}

export function useTeams(tournamentId?: string) {
  return useQuery({
    queryKey: ['teams', tournamentId],
    queryFn: () => {
      const query = tournamentId ? `?tournamentId=${encodeURIComponent(tournamentId)}` : '';
      return apiFetch<TeamWithMembers[]>(`/api/teams${query}`);
    },
  });
}

export function useTeam(id: string | undefined) {
  return useQuery({
    queryKey: ['teams', 'detail', id],
    queryFn: () => {
      if (!id) throw new Error('Team ID is required');
      return apiFetch<TeamDetailResponse>(`/api/teams/${id}`);
    },
    enabled: !!id,
  });
}

export function useCreateTeam() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (team: TeamInsert) =>
      apiFetch<DbTeam>('/api/teams', {
        method: 'POST',
        body: {
          name: team.name,
          tournament_id: team.tournament_id,
          captain_id: team.captain_id,
        },
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      queryClient.invalidateQueries({ queryKey: ['teams', data.tournament_id] });
      toast({
        title: 'Team created',
        description: 'Team has been created successfully.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error creating team',
        description: error.message,
        variant: 'destructive',
      });
    },
  });
}

export function useUpdateTeam() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: TeamUpdate }) =>
      apiFetch<DbTeam>(`/api/teams/${id}`, {
        method: 'PATCH',
        body: updates,
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      queryClient.invalidateQueries({ queryKey: ['teams', 'detail', data.id] });
      toast({
        title: 'Team updated',
        description: 'Team has been updated successfully.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error updating team',
        description: error.message,
        variant: 'destructive',
      });
    },
  });
}

export function useDeleteTeam() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ success: boolean }>(`/api/teams/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      toast({
        title: 'Team deleted',
        description: 'Team has been deleted successfully.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error deleting team',
        description: error.message,
        variant: 'destructive',
      });
    },
  });
}

export function useAddTeamMember() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (member: TeamMemberInsert) =>
      apiFetch<DbTeamMember>(`/api/teams/${member.team_id}/members`, {
        method: 'POST',
        body: {
          participant_id: member.participant_id,
          position: member.position,
          is_substitute: member.is_substitute,
        },
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      queryClient.invalidateQueries({ queryKey: ['teams', 'detail', data.team_id] });
      toast({
        title: 'Member added',
        description: 'Team member has been added successfully.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error adding member',
        description: error.message,
        variant: 'destructive',
      });
    },
  });
}

export function useRemoveTeamMember() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({ teamId, participantId }: { teamId: string; participantId: string }) =>
      apiFetch<{ success: boolean }>(`/api/teams/${teamId}/members/${participantId}`, {
        method: 'DELETE',
      }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      queryClient.invalidateQueries({ queryKey: ['teams', 'detail', variables.teamId] });
      toast({
        title: 'Member removed',
        description: 'Team member has been removed successfully.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error removing member',
        description: error.message,
        variant: 'destructive',
      });
    },
  });
}

export function useUpdateTeamMemberPosition() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({
      teamId,
      participantId,
      position,
      isSubstitute,
    }: {
      teamId: string;
      participantId: string;
      position?: number;
      isSubstitute?: boolean;
    }) =>
      apiFetch<DbTeamMember>(`/api/teams/${teamId}/members/${participantId}`, {
        method: 'PATCH',
        body: {
          ...(position !== undefined ? { position } : {}),
          ...(isSubstitute !== undefined ? { is_substitute: isSubstitute } : {}),
        },
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      queryClient.invalidateQueries({ queryKey: ['teams', 'detail', data.team_id] });
      toast({
        title: 'Position updated',
        description: 'Team member position has been updated.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error updating position',
        description: error.message,
        variant: 'destructive',
      });
    },
  });
}
