import { Request, Response, NextFunction } from 'express';
import { clerkMiddleware, getAuth, verifyToken } from '@clerk/express';
import { AppRole } from '@prisma/client';
import { env } from '../config/env.js';
import { AppError, asyncHandler } from './errorHandler.js';
import { ensureUserProfile, getUserRole } from '../services/userService.js';

export interface AuthenticatedRequest extends Request {
  userId?: string;
  userRole?: AppRole;
}

const rawClerkMiddleware = clerkMiddleware();

export function clerkAuthMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!env.clerkSecretKey || !env.clerkPublishableKey) {
    next();
    return;
  }
  rawClerkMiddleware(req, res, next);
}

/**
 * Verifies Clerk authentication via Authorization header / session cookie
 * (or ?token= query param for EventSource SSE connections).
 */
export const requireAuth = asyncHandler(
  async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!env.clerkSecretKey || !env.clerkPublishableKey) {
      throw new AppError(
        'Clerk authentication is not configured on the backend',
        503,
        'AUTH_NOT_CONFIGURED'
      );
    }

    const auth = getAuth(req);
    let userId = auth?.userId ?? null;

    if (!userId && typeof req.query.token === 'string' && req.query.token.trim()) {
      try {
        const verified = await verifyToken(req.query.token.trim(), {
          secretKey: env.clerkSecretKey,
        });
        userId = verified.sub || null;
      } catch {
        throw new AppError('Unauthorized: Invalid or expired session token', 401, 'UNAUTHORIZED');
      }
    }

    if (!userId) {
      throw new AppError('Unauthorized: Authentication required', 401, 'UNAUTHORIZED');
    }

    req.userId = userId;
    next();
  }
);

/**
 * Lazily ensures a local NeonDB profile exists for the verified Clerk user
 * and loads their application role ('organizer' or 'participant').
 */
export const attachUserContext = asyncHandler(
  async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.userId) {
      throw new AppError('Unauthorized: Authentication required', 401, 'UNAUTHORIZED');
    }

    await ensureUserProfile(req.userId);
    req.userRole = await getUserRole(req.userId);
    next();
  }
);

/**
 * Enforces organizer role on protected organizer endpoints.
 */
export const requireOrganizer = asyncHandler(
  async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.userId) {
      throw new AppError('Unauthorized: Authentication required', 401, 'UNAUTHORIZED');
    }

    const role = req.userRole ?? (await getUserRole(req.userId));
    req.userRole = role;

    if (role !== 'organizer') {
      throw new AppError(
        'Forbidden: Only organizers can perform this action',
        403,
        'FORBIDDEN'
      );
    }

    next();
  }
);
