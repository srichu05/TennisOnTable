import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/apiClient';
import { useToast } from '@/hooks/use-toast';
import { handleError } from '@/lib/errorSanitizer';
import { Profile, useAuth } from '@/contexts/AuthContext';
import { SkillLevel } from '@/types/database';

export interface UserSettingsData {
  skill_level: SkillLevel;
  notifications: {
    matchReminders: boolean;
    scoreUpdates: boolean;
    tournamentUpdates: boolean;
    emailNotifications: boolean;
    pushNotifications: boolean;
  };
  tournament_defaults: {
    pointsPerSet: '11' | '21';
    setsPerMatch: '3' | '5' | '7';
    defaultTournamentType: 'singles' | 'doubles' | 'teams';
  };
  appearance: {
    theme: 'light' | 'dark' | 'system';
    accentColor: string;
    compactMode: boolean;
  };
  shortcuts: {
    enableKeyboardShortcuts: boolean;
    soundEffects: boolean;
    vibration: boolean;
  };
}

export interface SettingsResponse {
  profile: Profile | null;
  settings: UserSettingsData;
}

export function useSettings() {
  return useQuery({
    queryKey: ['user-settings'],
    queryFn: () => apiFetch<SettingsResponse>('/api/settings'),
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { refreshAuth } = useAuth();

  return useMutation({
    mutationFn: (payload: {
      profile?: {
        full_name?: string;
        email?: string;
        phone?: string | null;
      };
      skill_level?: SkillLevel;
      notifications?: UserSettingsData['notifications'];
      tournament_defaults?: UserSettingsData['tournament_defaults'];
      appearance?: UserSettingsData['appearance'];
      shortcuts?: UserSettingsData['shortcuts'];
    }) =>
      apiFetch<SettingsResponse>('/api/settings', {
        method: 'PUT',
        body: payload,
      }),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['user-settings'] });
      await refreshAuth();
      toast({
        title: 'Settings Saved',
        description: 'Your preferences have been updated successfully.',
      });
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useUpdateSettings');
      toast({
        title: 'Error Saving Settings',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}

export function useDeleteAccount() {
  const { signOut } = useAuth();
  const { toast } = useToast();

  return useMutation({
    mutationFn: () =>
      apiFetch<{ success: boolean }>('/api/auth/account', {
        method: 'DELETE',
      }),
    onSuccess: async () => {
      toast({
        title: 'Account Deleted',
        description: 'Your account data has been permanently removed.',
      });
      await signOut();
    },
    onError: (error: Error) => {
      const safeMessage = handleError(error, 'useDeleteAccount');
      toast({
        title: 'Error Deleting Account',
        description: safeMessage,
        variant: 'destructive',
      });
    },
  });
}
