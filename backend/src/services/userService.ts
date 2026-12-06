import { clerkClient } from '@clerk/express';
import { AppRole, Profile } from '@prisma/client';
import { prisma } from '../config/database.js';

interface SyncUserInput {
  userId: string;
  role?: AppRole;
  fullName?: string;
  email?: string;
  avatarUrl?: string;
  phone?: string;
}

/**
 * Fetches user details from Clerk when available, falling back gracefully
 * to request metadata if Clerk API is unreachable.
 */
async function fetchClerkUserDetails(userId: string): Promise<{
  email: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  metadataRole: AppRole | null;
}> {
  try {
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

    const rawRole =
      (clerkUser.publicMetadata?.role as string | undefined) ||
      (clerkUser.unsafeMetadata?.role as string | undefined);

    const metadataRole: AppRole | null =
      rawRole === 'organizer' || rawRole === 'participant' ? rawRole : null;

    return {
      email: primaryEmail,
      fullName,
      avatarUrl: clerkUser.imageUrl || null,
      metadataRole,
    };
  } catch {
    return {
      email: null,
      fullName: null,
      avatarUrl: null,
      metadataRole: null,
    };
  }
}

/**
 * Lazily ensures a Profile record exists in NeonDB for the given Clerk userId.
 * Also assigns an initial UserRole if the user has no role yet.
 */
export async function ensureUserProfile(
  userId: string,
  preferredRole?: AppRole
): Promise<Profile> {
  const existing = await prisma.profile.findUnique({
    where: { user_id: userId },
  });

  if (existing) {
    // Ensure at least one role exists even if profile was created separately
    const existingRole = await prisma.userRole.findFirst({
      where: { user_id: userId },
    });

    if (!existingRole) {
      const details = await fetchClerkUserDetails(userId);
      await prisma.userRole.create({
        data: {
          user_id: userId,
          role: preferredRole || details.metadataRole || 'participant',
        },
      });
    }

    return existing;
  }

  const details = await fetchClerkUserDetails(userId);
  const initialRole: AppRole = preferredRole || details.metadataRole || 'participant';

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

    await tx.userRole.upsert({
      where: {
        user_id_role: {
          user_id: userId,
          role: initialRole,
        },
      },
      update: {},
      create: {
        user_id: userId,
        role: initialRole,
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

/**
 * Synchronizes profile fields and assigns initial role if none exists yet.
 */
export async function syncUserRecord(input: SyncUserInput) {
  const profile = await ensureUserProfile(input.userId, input.role);

  const updatedProfile = await prisma.profile.update({
    where: { user_id: input.userId },
    data: {
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.fullName !== undefined ? { full_name: input.fullName } : {}),
      ...(input.avatarUrl !== undefined ? { avatar_url: input.avatarUrl } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
    },
  });

  // Allow setting initial role during onboarding if user only has default role and explicitly passes one on first sync
  const roleCount = await prisma.userRole.count({
    where: { user_id: input.userId },
  });

  if (input.role && roleCount === 0) {
    await prisma.userRole.create({
      data: {
        user_id: input.userId,
        role: input.role,
      },
    });
  } else if (input.role && profile.created_at.getTime() > Date.now() - 60_000) {
    // Allow initial role selection within 60s of first profile creation if onboarding completes right after Clerk signup
    await prisma.userRole.deleteMany({
      where: { user_id: input.userId },
    });
    await prisma.userRole.create({
      data: {
        user_id: input.userId,
        role: input.role,
      },
    });
  }

  const role = await getUserRole(input.userId);

  return {
    profile: updatedProfile,
    role,
  };
}
