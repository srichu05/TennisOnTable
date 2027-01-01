import { Router, Response } from 'express';
import { clerkClient } from '@clerk/express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import { ensureUserProfile, ensureUserProfileWithAccess, syncUserRecord } from '../services/userService.js';
import { syncAuthSchema, updateProfileSchema } from '../utils/validation.js';
import { prisma } from '../config/database.js';

const router = Router();

// GET /api/auth/me - Return verified Clerk user's NeonDB profile, role & organizer approval status
router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.userId!;
    const { profile, access } = await ensureUserProfileWithAccess(userId);

    res.json({
      userId,
      email: access.email,
      name: access.name,
      role: access.role,
      isMasterOrganizer: access.isMasterOrganizer,
      organizerRequestStatus: access.organizerRequestStatus,
      profile,
    });
  })
);

// POST /api/auth/sync - Sync user profile & authoritative role from login
router.post(
  '/sync',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.userId!;
    const parsed = syncAuthSchema.parse(req.body ?? {});

    const result = await syncUserRecord({
      userId,
      fullName: parsed.full_name,
      email: parsed.email,
      avatarUrl: parsed.avatar_url ?? undefined,
      phone: parsed.phone ?? undefined,
    });

    res.json({
      userId,
      email: result.access.email,
      name: result.access.name,
      role: result.role,
      isMasterOrganizer: result.access.isMasterOrganizer,
      organizerRequestStatus: result.access.organizerRequestStatus,
      profile: result.profile,
    });
  })
);

// PUT /api/auth/profile - Update authenticated user's profile
router.put(
  '/profile',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.userId!;
    await ensureUserProfile(userId);
    const parsed = updateProfileSchema.parse(req.body);

    const updated = await prisma.profile.update({
      where: { user_id: userId },
      data: {
        ...(parsed.full_name !== undefined ? { full_name: parsed.full_name } : {}),
        ...(parsed.email !== undefined ? { email: parsed.email } : {}),
        ...(parsed.phone !== undefined ? { phone: parsed.phone || null } : {}),
        ...(parsed.avatar_url !== undefined ? { avatar_url: parsed.avatar_url } : {}),
      },
    });

    res.json(updated);
  })
);

// DELETE /api/auth/account - Delete user's NeonDB account data (and Clerk user when possible)
router.delete(
  '/account',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.userId!;
    const existing = await prisma.profile.findUnique({ where: { user_id: userId } });
    if (!existing) {
      throw new AppError('Account not found', 404, 'NOT_FOUND');
    }

    await prisma.profile.delete({
      where: { user_id: userId },
    });

    try {
      await clerkClient.users.deleteUser(userId);
    } catch (err) {
      console.warn('[CLERK] Unable to delete user via Clerk API:', err);
    }

    res.json({ success: true });
  })
);

export default router;
