import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { DbTeam, DbTeamMember, TeamInsert, TeamUpdate, TeamMemberInsert, DbParticipant } from '@/types/database';
import { useToast } from '@/hooks/use-toast';

export interface TeamWithMembers extends DbTeam {
  captain: DbParticipant;
  members: (DbTeamMember & { participant: DbParticipant })[];
}

export function useTeams(tournamentId?: string) {
  return useQuery({
    queryKey: ['teams', tournamentId],
    queryFn: async () => {
      let query = supabase
        .from('teams')
        .select(`
          *,
          captain:participants!teams_captain_id_fkey(*),
          members:team_members(
            *,
            participant:participants(*)
          )
        `)
        .order('name');

      if (tournamentId) {
        query = query.eq('tournament_id', tournamentId);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data as TeamWithMembers[];
    },
  });
}

export function useTeam(id: string | undefined) {
  return useQuery({
    queryKey: ['teams', 'detail', id],
    queryFn: async () => {
      if (!id) throw new Error('Team ID is required');
      
      const { data, error } = await supabase
        .from('teams')
        .select(`
          *,
          captain:participants!teams_captain_id_fkey(*),
          members:team_members(
            *,
            participant:participants(*)
          ),
          tournament:tournaments(*)
        `)
        .eq('id', id)
        .single();

      if (error) throw error;
      return data as TeamWithMembers & { tournament: { name: string; type: string } };
    },
    enabled: !!id,
  });
}

export function useCreateTeam() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (team: TeamInsert) => {
      const { data, error } = await supabase
        .from('teams')
        .insert({
          name: team.name,
          tournament_id: team.tournament_id,
          captain_id: team.captain_id,
        })
        .select()
        .single();

      if (error) throw error;
      return data as DbTeam;
    },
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
    mutationFn: async ({ id, updates }: { id: string; updates: TeamUpdate }) => {
      const updateData: Record<string, unknown> = {};
      if (updates.name !== undefined) updateData.name = updates.name;
      if (updates.captain_id !== undefined) updateData.captain_id = updates.captain_id;

      const { data, error } = await supabase
        .from('teams')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as DbTeam;
    },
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
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('teams')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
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

// Team member management
export function useAddTeamMember() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (member: TeamMemberInsert) => {
      const { data, error } = await supabase
        .from('team_members')
        .insert({
          team_id: member.team_id,
          participant_id: member.participant_id,
          position: member.position,
          is_substitute: member.is_substitute,
        })
        .select()
        .single();

      if (error) throw error;
      return data as DbTeamMember;
    },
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
    mutationFn: async ({ teamId, participantId }: { teamId: string; participantId: string }) => {
      const { error } = await supabase
        .from('team_members')
        .delete()
        .eq('team_id', teamId)
        .eq('participant_id', participantId);

      if (error) throw error;
    },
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
    mutationFn: async ({ teamId, participantId, position, isSubstitute }: { 
      teamId: string; 
      participantId: string;
      position?: number;
      isSubstitute?: boolean;
    }) => {
      const updateData: Record<string, unknown> = {};
      if (position !== undefined) updateData.position = position;
      if (isSubstitute !== undefined) updateData.is_substitute = isSubstitute;

      const { data, error } = await supabase
        .from('team_members')
        .update(updateData)
        .eq('team_id', teamId)
        .eq('participant_id', participantId)
        .select()
        .single();

      if (error) throw error;
      return data as DbTeamMember;
    },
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
