import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { DbParticipant, ParticipantInsert, ParticipantUpdate, SkillLevel, TournamentType } from '@/types/database';
import { useToast } from '@/hooks/use-toast';
import { handleError } from '@/lib/errorSanitizer';

export function useParticipants() {
  return useQuery({
    queryKey: ['participants'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('participants')
        .select('*')
        .order('name');

      if (error) throw error;
      return data as DbParticipant[];
    },
  });
}

export function useParticipant(id: string | undefined) {
  return useQuery({
    queryKey: ['participants', id],
    queryFn: async () => {
      if (!id) throw new Error('Participant ID is required');
      
      const { data, error } = await supabase
        .from('participants')
        .select('*')
        .eq('id', id)
        .single();

      if (error) throw error;
      return data as DbParticipant;
    },
    enabled: !!id,
  });
}

export function useParticipantWithMatches(id: string | undefined) {
  return useQuery({
    queryKey: ['participants', id, 'with-matches'],
    queryFn: async () => {
      if (!id) throw new Error('Participant ID is required');
      
      const { data: participant, error: participantError } = await supabase
        .from('participants')
        .select('*')
        .eq('id', id)
        .single();

      if (participantError) throw participantError;

      // Get matches where this participant played
      const { data: matches, error: matchesError } = await supabase
        .from('matches')
        .select(`
          *,
          tournament:tournaments(name)
        `)
        .or(`player1_id.eq.${id},player2_id.eq.${id}`)
        .order('scheduled_time', { ascending: false });

      if (matchesError) throw matchesError;

      return {
        ...participant,
        matches: matches || [],
      };
    },
    enabled: !!id,
  });
}

export function useCreateParticipant() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (participant: Omit<ParticipantInsert, 'user_id'> & { user_id?: string | null }) => {
      const insertData = {
        name: participant.name,
        email: participant.email,
        phone: participant.phone || null,
        avatar_url: participant.avatar_url || null,
        skill_level: participant.skill_level as SkillLevel,
        preferred_categories: participant.preferred_categories as TournamentType[],
        user_id: participant.user_id || null,
      };

      const { data, error } = await supabase
        .from('participants')
        .insert(insertData)
        .select()
        .single();

      if (error) throw error;
      return data as DbParticipant;
    },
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

export function useUpdateParticipant() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: ParticipantUpdate }) => {
      const updateData: Record<string, unknown> = {};
      if (updates.name !== undefined) updateData.name = updates.name;
      if (updates.email !== undefined) updateData.email = updates.email;
      if (updates.phone !== undefined) updateData.phone = updates.phone;
      if (updates.avatar_url !== undefined) updateData.avatar_url = updates.avatar_url;
      if (updates.skill_level !== undefined) updateData.skill_level = updates.skill_level;
      if (updates.preferred_categories !== undefined) updateData.preferred_categories = updates.preferred_categories;

      const { data, error } = await supabase
        .from('participants')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as DbParticipant;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['participants'] });
      queryClient.invalidateQueries({ queryKey: ['participants', data.id] });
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
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('participants')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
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

// Tournament participant registration
export function useRegisterParticipant() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ tournamentId, participantId, seedNumber }: { 
      tournamentId: string; 
      participantId: string;
      seedNumber?: number;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      
      const { data, error } = await supabase
        .from('tournament_participants')
        .insert({
          tournament_id: tournamentId,
          participant_id: participantId,
          seed_number: seedNumber || null,
          status: 'registered',
        })
        .select()
        .single();

      if (error) throw error;

      // Get participant name for activity
      const { data: participant } = await supabase
        .from('participants')
        .select('name')
        .eq('id', participantId)
        .single();

      // Create activity
      if (user) {
        await supabase.from('activities').insert({
          type: 'participant_registered',
          description: `${participant?.name || 'A participant'} registered for the tournament`,
          tournament_id: tournamentId,
          created_by: user.id,
        });
      }

      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['tournaments', variables.tournamentId] });
      queryClient.invalidateQueries({ queryKey: ['tournament-participants', variables.tournamentId] });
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
    mutationFn: async ({ tournamentId, participantId }: { tournamentId: string; participantId: string }) => {
      const { error } = await supabase
        .from('tournament_participants')
        .delete()
        .eq('tournament_id', tournamentId)
        .eq('participant_id', participantId);

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['tournaments', variables.tournamentId] });
      queryClient.invalidateQueries({ queryKey: ['tournament-participants', variables.tournamentId] });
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
