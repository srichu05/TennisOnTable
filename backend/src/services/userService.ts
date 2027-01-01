import { clerkClient } from '@clerk/express';
import { AppRole, Profile } from '@prisma/client';
import { prisma } from '../config/database.js';
import { getVerifiedPrimaryEmail } from './clerkRole.js';
import {
  OrganizerRequestStatus,
  findOrganizerAccessForUser,
  linkPreapprovedOrganizerRecord,
  resolveOrganizerAccessFromRecord,
} from './organizerAccessService.js';

interface SyncUserInput {
  userId: string;
  fullName?: string;
  email?: string;
  avatarUrl?: string;
  phone?: string;
}

export interface ResolvedUserAccess {
  userId: string;
  email: string | null;
  verifiedEmail: string | null;
  name: string | null;
  role: AppRole;
  isMasterOrganizer: boolean;
  organizerRequestStatus: OrganizerRequestStatus;
}

/**
 * Reads profile data, verified primary email, and server-managed privateMetadata
 * directly from Clerk. unsafeMetadata and client-supplied roles are never trusted.
 */
async function fetchClerkUserDetails(userId: string): Promise<{
  email: string | null;
  verifiedEmail: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  privateMetadata: unknown;
}> {
  const clerkUser = await clerkClient.users.getUser(userId);
  const primaryEmail =
    clerkUser.emailAddresses.find((e) => e.id === clerkUser.primaryEmailAddressId)
      ?.emailAddress ??
    clerkUser.emailAddresses[0]?.emailAddress ??
    null;

  const verifiedEmail = getVerifiedPrimaryEmail(clerkUser);

  const fullName =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
    clerkUser.username ||
    null;

  return {
    email: primaryEmail ? primaryEmail.trim().toLowerCase() : null,
    verifiedEmail,
    fullName,
    avatarUrl: clerkUser.imageUrl || null,
    privateMetadata: clerkUser.privateMetadata,
  };
}

/**
 * Ensures the local profile and UserRole mirror the authoritative access
 * resolution (Master Organizer -> OrganizerAccess DB -> Clerk privateMetadata -> participant).
 */
export async function ensureUserProfileWithAccess(userId: string): Promise<{
  profile: Profile;
  access: ResolvedUserAccess;
}> {
  const details = await fetchClerkUserDetails(userId);
  const accessRecord = await findOrganizerAccessForUser(userId, details.verifiedEmail);

  const resolved = resolveOrganizerAccessFromRecord({
    verifiedEmail: details.verifiedEmail,
    privateMetadata: details.privateMetadata,
    record: accessRecord,
  });

  if (resolved.shouldLinkClerkUserId && resolved.matchedRecordId) {
    try {
      await linkPreapprovedOrganizerRecord(resolved.matchedRecordId, userId, details.fullName);
    } catch (error) {
      console.warn('[ORGANIZER_ACCESS] Unable to link pre-approved record:', error);
    }
  }

  const profile = await prisma.$transaction(async (tx) => {
    const upsertedProfile = await tx.profile.upsert({
      where: { user_id: userId },
      update: {},
      create: {
        user_id: userId,
        email: details.email,
        full_name: details.fullName,
        avatar_url: details.avatarUrl,
      },
    });

    await tx.userRole.deleteMany({
      where: { user_id: userId, role: { not: resolved.role } },
    });
    await tx.userRole.upsert({
      where: {
        user_id_role: {
          user_id: userId,
          role: resolved.role,
        },
      },
      update: {},
      create: {
        user_id: userId,
        role: resolved.role,
      },
    });

    return upsertedProfile;
  });

  const access: ResolvedUserAccess = {
    userId,
    email: details.verifiedEmail ?? details.email ?? profile.email ?? null,
    verifiedEmail: details.verifiedEmail,
    name: profile.full_name ?? details.fullName ?? null,
    role: resolved.role,
    isMasterOrganizer: resolved.isMasterOrganizer,
    organizerRequestStatus: resolved.organizerRequestStatus,
  };

  return { profile, access };
}

export async function ensureUserProfile(userId: string): Promise<Profile> {
  const { profile } = await ensureUserProfileWithAccess(userId);
  return profile;
}

/**
 * Returns the primary role for a user ('organizer' takes precedence over 'participant').
 */
export async function getUserRole(userId: string): Promise<AppRole> {
  const roles = await prisma.userRole.findMany({
    where: { user_id: userId },
  });

  if (roles.some((r) => r.role === 'organizer')) {
    return 'organizer';
  }

  return 'participant';
}

export async function syncUserRecord(input: SyncUserInput) {
  const { access } = await ensureUserProfileWithAccess(input.userId);

  const updatedProfile = await prisma.profile.update({
    where: { user_id: input.userId },
    data: {
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.fullName !== undefined ? { full_name: input.fullName } : {}),
      ...(input.avatarUrl !== undefined ? { avatar_url: input.avatarUrl } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
    },
  });

  return {
    profile: updatedProfile,
    role: access.role,
    access: {
      ...access,
      name: updatedProfile.full_name ?? access.name,
    },
  };
}
