import { AppRole } from '@prisma/client';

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
