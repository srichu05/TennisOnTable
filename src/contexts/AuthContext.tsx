import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth as useClerkAuth, useClerk, useUser } from '@clerk/clerk-react';
import { apiFetch, registerTokenGetter } from '@/lib/apiClient';

export type UserRole = 'organizer' | 'participant';

export const PENDING_ROLE_STORAGE_KEY = 'tot_pending_role';

export interface AuthUser {
  id: string;
  email: string | null;
  fullName: string | null;
  avatarUrl: string | null;
}

export interface Profile {
  id: string;
  user_id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
}

interface AuthContextType {
  user: AuthUser | null;
  userRole: UserRole | null;
  profile: Profile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshAuth: () => Promise<void>;
  isOrganizer: boolean;
  isParticipant: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthMeResponse {
  userId: string;
  role: UserRole;
  profile: Profile;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, getToken } = useClerkAuth();
  const { user: clerkUser } = useUser();
  const { signOut: clerkSignOut } = useClerk();

  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [syncLoading, setSyncLoading] = useState<boolean>(true);

  useEffect(() => {
    registerTokenGetter(() => getToken());
    return () => registerTokenGetter(null);
  }, [getToken]);

  const syncUserWithBackend = useCallback(async () => {
    if (!isLoaded) return;

    if (!isSignedIn || !clerkUser) {
      setUserRole(null);
      setProfile(null);
      setSyncLoading(false);
      return;
    }

    setSyncLoading(true);
    try {
      const pendingRoleRaw = localStorage.getItem(PENDING_ROLE_STORAGE_KEY);
      const pendingRole: UserRole | undefined =
        pendingRoleRaw === 'organizer' || pendingRoleRaw === 'participant'
          ? pendingRoleRaw
          : undefined;

      const primaryEmail =
        clerkUser.primaryEmailAddress?.emailAddress ||
        clerkUser.emailAddresses?.[0]?.emailAddress ||
        undefined;

      const fullName =
        clerkUser.fullName ||
        [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
        undefined;

      const data = await apiFetch<AuthMeResponse>('/api/auth/sync', {
        method: 'POST',
        body: {
          ...(pendingRole ? { role: pendingRole } : {}),
          ...(fullName ? { full_name: fullName } : {}),
          ...(primaryEmail ? { email: primaryEmail } : {}),
          ...(clerkUser.imageUrl ? { avatar_url: clerkUser.imageUrl } : {}),
        },
      });

      if (pendingRole) {
        localStorage.removeItem(PENDING_ROLE_STORAGE_KEY);
      }

      setUserRole(data.role);
      setProfile(data.profile);
    } catch (error) {
      console.error('Error syncing user with backend:', error);
      // Fallback to basic user state if backend is temporarily unreachable
      setUserRole((prev) => prev ?? 'participant');
    } finally {
      setSyncLoading(false);
    }
  }, [isLoaded, isSignedIn, clerkUser]);

  useEffect(() => {
    syncUserWithBackend();
  }, [syncUserWithBackend]);

  const signOut = async () => {
    localStorage.removeItem(PENDING_ROLE_STORAGE_KEY);
    await clerkSignOut({ redirectUrl: '/login' });
    setUserRole(null);
    setProfile(null);
  };

  const authUser: AuthUser | null =
    isSignedIn && clerkUser
      ? {
          id: clerkUser.id,
          email:
            clerkUser.primaryEmailAddress?.emailAddress ||
            clerkUser.emailAddresses?.[0]?.emailAddress ||
            profile?.email ||
            null,
          fullName: clerkUser.fullName || profile?.full_name || null,
          avatarUrl: clerkUser.imageUrl || profile?.avatar_url || null,
        }
      : null;

  const loading = !isLoaded || (Boolean(isSignedIn) && syncLoading);

  const value: AuthContextType = {
    user: authUser,
    userRole,
    profile,
    loading,
    signOut,
    refreshAuth: syncUserWithBackend,
    isOrganizer: userRole === 'organizer',
    isParticipant: userRole === 'participant',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
