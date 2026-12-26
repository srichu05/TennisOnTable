import { clerkClient } from '@clerk/express';
import { AppRole, Profile } from '@prisma/client';
import { prisma } from '../config/database.js';
import { resolveClerkRole } from './clerkRole.js';

interface SyncUserInput {
  userId: string;
  fullName?: string;
  email?: string;
  avatarUrl?: string;
  phone?: string;
}

/**
 * Reads profile data and the server-managed Clerk role. unsafeMetadata is
 * deliberately excluded because it can be changed by the signed-in user.
 */
async function fetchClerkUserDetails(userId: string): Promise<{
  email: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  role: AppRole;
}> {
  const clerkUser = await clerkClient.users.getUser(userId);
  const primaryEmail =
    clerkUser.emailAddresses.find((e) => e.id === clerkUser.primaryEmailAddressId)
      ?.emailAddress ??
    clerkUser.emailAddresses[0]?.emailAddress ??
    null;

  const fullName =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
    clerkUser.username ||
    null;

  const role = resolveClerkRole(clerkUser.privateMetadata, clerkUser.publicMetadata);

  return {
    email: primaryEmail,
    fullName,
    avatarUrl: clerkUser.imageUrl || null,
    role,
  };
}

/**
 * Ensures the local profile and role mirror Clerk's server-managed metadata.
 */
export async function ensureUserProfile(userId: string): Promise<Profile> {
  const details = await fetchClerkUserDetails(userId);

  return prisma.$transaction(async (tx) => {
    const profile = await tx.profile.upsert({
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
      where: { user_id: userId, role: { not: details.role } },
    });
    await tx.userRole.upsert({
      where: {
        user_id_role: {
          user_id: userId,
          role: details.role,
        },
      },
      update: {},
      create: {
        user_id: userId,
        role: details.role,
      },
    });

    return profile;
  });
}

/**
 * Returns the primary role for a user ('organizer' takes precedence over 'participant'),
 * matching the original SQL get_user_role() function.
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
  await ensureUserProfile(input.userId);

  const updatedProfile = await prisma.profile.update({
    where: { user_id: input.userId },
    data: {
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.fullName !== undefined ? { full_name: input.fullName } : {}),
      ...(input.avatarUrl !== undefined ? { avatar_url: input.avatarUrl } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
    },
  });

  const role = await getUserRole(input.userId);

  return {
    profile: updatedProfile,
    role,
  };
}
