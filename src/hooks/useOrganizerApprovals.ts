import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/apiClient';
import { OrganizerRequestStatus, UserRole, useAuth } from '@/contexts/AuthContext';

export const ORGANIZER_REQUEST_INTENT_KEY = 'tennisontable_request_organizer_intent';

export function getOrganizerRequestIntent(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(ORGANIZER_REQUEST_INTENT_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setOrganizerRequestIntent(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) {
      window.sessionStorage.setItem(ORGANIZER_REQUEST_INTENT_KEY, 'true');
    } else {
      window.sessionStorage.removeItem(ORGANIZER_REQUEST_INTENT_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function clearOrganizerRequestIntent(): void {
  setOrganizerRequestIntent(false);
}

export interface OrganizerApprovalRecord {
  id: string;
  email: string;
  clerkUserId: string | null;
  displayName: string | null;
  note: string | null;
  status: Exclude<OrganizerRequestStatus, 'NONE'>;
  requestedAt: string;
  reviewedAt: string | null;
  reviewedByEmail: string | null;
  updatedAt: string;
}

export interface MyOrganizerApprovalResponse {
  userId: string;
  email: string | null;
  name: string | null;
  role: UserRole;
  isMasterOrganizer: boolean;
  organizerRequestStatus: OrganizerRequestStatus;
  requestedAt: string | null;
  reviewedAt: string | null;
  note: string | null;
}

export interface OrganizerApprovalsListResponse {
  masterOrganizerEmail: string;
  pendingCount: number;
  records: OrganizerApprovalRecord[];
}

export function useMyOrganizerApproval(enabled = true) {
  return useQuery({
    queryKey: ['organizer-approvals', 'me'],
    queryFn: () => apiFetch<MyOrganizerApprovalResponse>('/api/organizer-approvals/me'),
    enabled,
  });
}

export function useRequestOrganizerAccess() {
  const queryClient = useQueryClient();
  const { refreshAuth } = useAuth();

  return useMutation({
    mutationFn: (payload: { note?: string }) =>
      apiFetch<OrganizerApprovalRecord>('/api/organizer-approvals/request', {
        method: 'POST',
        body: payload.note?.trim() ? { note: payload.note.trim() } : {},
      }),
    onSuccess: async () => {
      clearOrganizerRequestIntent();
      await queryClient.invalidateQueries({ queryKey: ['organizer-approvals'] });
      await refreshAuth();
      toast.success('Organizer access request submitted for approval.');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Unable to submit organizer access request');
    },
  });
}

export function useOrganizerApprovalsList(enabled: boolean) {
  return useQuery({
    queryKey: ['organizer-approvals', 'list'],
    queryFn: () => apiFetch<OrganizerApprovalsListResponse>('/api/organizer-approvals'),
    enabled,
    refetchInterval: 30_000,
  });
}

export function useApproveOrganizer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<OrganizerApprovalRecord>(`/api/organizer-approvals/${id}/approve`, {
        method: 'POST',
      }),
    onSuccess: (record) => {
      queryClient.invalidateQueries({ queryKey: ['organizer-approvals'] });
      toast.success(`Approved ${record.email} as an organizer.`);
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to approve request');
    },
  });
}

export function useRejectOrganizer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<OrganizerApprovalRecord>(`/api/organizer-approvals/${id}/reject`, {
        method: 'POST',
      }),
    onSuccess: (record) => {
      queryClient.invalidateQueries({ queryKey: ['organizer-approvals'] });
      toast.success(`Rejected request from ${record.email}.`);
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to reject request');
    },
  });
}

export function useRevokeOrganizer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<OrganizerApprovalRecord>(`/api/organizer-approvals/${id}/revoke`, {
        method: 'POST',
      }),
    onSuccess: (record) => {
      queryClient.invalidateQueries({ queryKey: ['organizer-approvals'] });
      toast.success(`Revoked organizer access for ${record.email}.`);
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to revoke organizer access');
    },
  });
}

export function usePreapproveOrganizer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { email: string; displayName?: string }) =>
      apiFetch<OrganizerApprovalRecord>('/api/organizer-approvals/preapprove', {
        method: 'POST',
        body: {
          email: payload.email.trim(),
          ...(payload.displayName?.trim() ? { displayName: payload.displayName.trim() } : {}),
        },
      }),
    onSuccess: (record) => {
      queryClient.invalidateQueries({ queryKey: ['organizer-approvals'] });
      toast.success(`Pre-approved ${record.email} as an organizer.`);
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to pre-approve email');
    },
  });
}
