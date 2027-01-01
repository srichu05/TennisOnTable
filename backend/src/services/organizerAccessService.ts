import { AppRole, OrganizerAccessStatus } from '@prisma/client';
import { prisma } from '../config/database.js';
import { isMasterOrganizerEmail } from '../config/masterOrganizer.js';
import { getRoleFromClerkMetadata } from './clerkRole.js';

export type OrganizerRequestStatus = 'NONE' | OrganizerAccessStatus;

export interface OrganizerAccessRecordLike {
  id: string;
  email: string;
  clerkUserId: string | null;
  status: OrganizerAccessStatus;
  requestedAt: Date;
  reviewedAt: Date | null;
  note: string | null;
}

export interface AccessResolutionResult {
  role: AppRole;
  isMasterOrganizer: boolean;
  organizerRequestStatus: OrganizerRequestStatus;
  shouldLinkClerkUserId: boolean;
  matchedRecordId: string | null;
}

/**
 * Pure access resolution following the strict priority order:
 * 1. Master Organizer (verified primary email)
 * 2. OrganizerAccess DB record (by clerkUserId or verified email)
 * 3. Existing Clerk privateMetadata.role === "organizer" fallback
 * 4. Default participant with status "NONE"
 */
export function resolveOrganizerAccessFromRecord(params: {
  verifiedEmail: string | null;
  privateMetadata: unknown;
  record: OrganizerAccessRecordLike | null;
}): AccessResolutionResult {
  if (isMasterOrganizerEmail(params.verifiedEmail)) {
    return {
      role: 'organizer',
      isMasterOrganizer: true,
      organizerRequestStatus: 'APPROVED',
      shouldLinkClerkUserId: false,
      matchedRecordId: null,
    };
  }

  if (params.record) {
    if (params.record.status === 'APPROVED') {
      return {
        role: 'organizer',
        isMasterOrganizer: false,
        organizerRequestStatus: 'APPROVED',
        shouldLinkClerkUserId: !params.record.clerkUserId,
        matchedRecordId: params.record.id,
      };
    }

    return {
      role: 'participant',
      isMasterOrganizer: false,
      organizerRequestStatus: params.record.status,
      shouldLinkClerkUserId: false,
      matchedRecordId: params.record.id,
    };
  }

  const privateRole = getRoleFromClerkMetadata(params.privateMetadata);
  if (privateRole === 'organizer') {
    return {
      role: 'organizer',
      isMasterOrganizer: false,
      organizerRequestStatus: 'NONE',
      shouldLinkClerkUserId: false,
      matchedRecordId: null,
    };
  }

  return {
    role: 'participant',
    isMasterOrganizer: false,
    organizerRequestStatus: 'NONE',
    shouldLinkClerkUserId: false,
    matchedRecordId: null,
  };
}

export async function findOrganizerAccessForUser(
  clerkUserId: string,
  verifiedEmail: string | null
) {
  const byUserId = await prisma.organizerAccess.findUnique({
    where: { clerkUserId },
  });
  if (byUserId) return byUserId;

  if (verifiedEmail) {
    return prisma.organizerAccess.findUnique({
      where: { email: verifiedEmail.trim().toLowerCase() },
    });
  }

  return null;
}

export async function linkPreapprovedOrganizerRecord(
  recordId: string,
  clerkUserId: string,
  displayName?: string | null
): Promise<void> {
  await prisma.organizerAccess.updateMany({
    where: {
      id: recordId,
      clerkUserId: null,
    },
    data: {
      clerkUserId,
      ...(displayName ? { displayName } : {}),
    },
  });
}
