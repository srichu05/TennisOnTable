import { AppRole } from '@prisma/client';

export interface ClerkEmailAddressLike {
  id: string;
  emailAddress: string;
  verification?: { status?: string | null } | null;
}

export function getRoleFromClerkMetadata(metadata: unknown): AppRole | null {
  if (!metadata || typeof metadata !== 'object') return null;

  const role = (metadata as Record<string, unknown>).role;
  return role === 'organizer' || role === 'participant' ? role : null;
}

export function resolveClerkRole(privateMetadata: unknown, publicMetadata: unknown): AppRole {
  return (
    getRoleFromClerkMetadata(privateMetadata) ??
    getRoleFromClerkMetadata(publicMetadata) ??
    'participant'
  );
}

/**
 * Extracts the authenticated Clerk user's primary email ONLY if it has been
 * verified by Clerk. Never returns an unverified email for privilege checks.
 */
export function getVerifiedPrimaryEmail(user: {
  primaryEmailAddressId?: string | null;
  emailAddresses?: ClerkEmailAddressLike[];
}): string | null {
  const addresses = user.emailAddresses ?? [];
  if (!addresses.length || !user.primaryEmailAddressId) return null;

  const primary = addresses.find((e) => e.id === user.primaryEmailAddressId);
  if (!primary || primary.verification?.status !== 'verified') return null;

  const normalized = primary.emailAddress.trim().toLowerCase();
  return normalized || null;
}

