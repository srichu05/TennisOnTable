import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth as useClerkAuth, useClerk, useUser } from '@clerk/react';
import { apiFetch, registerTokenGetter } from '@/lib/apiClient';

export type UserRole = 'organizer' | 'participant';
export type OrganizerRequestStatus = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVOKED';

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
  isMasterOrganizer: boolean;
  organizerRequestStatus: OrganizerRequestStatus;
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
  email?: string | null;
  name?: string | null;
  role: UserRole;
  isMasterOrganizer?: boolean;
  organizerRequestStatus?: OrganizerRequestStatus;
  profile: Profile;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, getToken } = useClerkAuth();
  const { user: clerkUser } = useUser();
  const { signOut: clerkSignOut } = useClerk();

  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [isMasterOrganizer, setIsMasterOrganizer] = useState<boolean>(false);
  const [organizerRequestStatus, setOrganizerRequestStatus] =
    useState<OrganizerRequestStatus>('NONE');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [syncLoading, setSyncLoading] = useState<boolean>(true);

  useEffect(() => {
    registerTokenGetter((skipCache) =>
      getToken(skipCache ? { skipCache: true } : undefined)
    );
    return () => registerTokenGetter(null);
  }, [getToken]);

  const syncUserWithBackend = useCallback(async () => {
    if (!isLoaded) return;

    if (!isSignedIn || !clerkUser) {
      setUserRole(null);
      setIsMasterOrganizer(false);
      setOrganizerRequestStatus('NONE');
      setProfile(null);
      setSyncLoading(false);
      return;
    }

    setSyncLoading(true);
    try {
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
          ...(fullName ? { full_name: fullName } : {}),
          ...(primaryEmail ? { email: primaryEmail } : {}),
          ...(clerkUser.imageUrl ? { avatar_url: clerkUser.imageUrl } : {}),
        },
      });

      setUserRole(data.role);
      setIsMasterOrganizer(Boolean(data.isMasterOrganizer));
      setOrganizerRequestStatus(data.organizerRequestStatus ?? 'NONE');
      setProfile(data.profile);
    } catch (error) {
      console.error('Error syncing user with backend:', error);
      // Fallback safely to least-privilege participant state if backend is unreachable
      setUserRole((prev) => prev ?? 'participant');
      setIsMasterOrganizer(false);
    } finally {
      setSyncLoading(false);
    }
  }, [isLoaded, isSignedIn, clerkUser]);

  useEffect(() => {
    syncUserWithBackend();
  }, [syncUserWithBackend]);

  const signOut = async () => {
    await clerkSignOut({ redirectUrl: '/login' });
    setUserRole(null);
    setIsMasterOrganizer(false);
    setOrganizerRequestStatus('NONE');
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
    isMasterOrganizer,
    organizerRequestStatus,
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
