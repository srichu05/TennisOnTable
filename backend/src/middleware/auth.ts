import { Request, Response, NextFunction } from 'express';
import { clerkMiddleware, getAuth } from '@clerk/express';
import { AppRole } from '@prisma/client';
import { env } from '../config/env.js';
import { AppError, asyncHandler } from './errorHandler.js';
import { ensureUserProfileWithAccess, ResolvedUserAccess } from '../services/userService.js';

export interface AuthenticatedRequest extends Request {
  userId?: string;
  userRole?: AppRole;
  user?: ResolvedUserAccess;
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
 * Verifies Clerk authentication from the request's Authorization header or
 * Clerk session cookie. SSE uses fetch streaming so it can send the header.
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
    const userId = auth?.userId ?? null;

    if (!userId) {
      throw new AppError('Unauthorized: Authentication required', 401, 'UNAUTHORIZED');
    }

    req.userId = userId;
    next();
  }
);

/**
 * Lazily ensures a local NeonDB profile exists for the verified Clerk user
 * and resolves their authoritative role, master-organizer flag, and request status.
 */
export const attachUserContext = asyncHandler(
  async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.userId) {
      throw new AppError('Unauthorized: Authentication required', 401, 'UNAUTHORIZED');
    }

    const { access } = await ensureUserProfileWithAccess(req.userId);
    req.userRole = access.role;
    req.user = access;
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

    const role = req.user?.role ?? req.userRole ?? 'participant';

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

/**
 * Enforces Master Organizer access exclusively (e.g., approving/revoking organizers).
 */
export const requireMasterOrganizer = asyncHandler(
  async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.userId) {
      throw new AppError('Unauthorized: Authentication required', 401, 'UNAUTHORIZED');
    }

    if (!req.user?.isMasterOrganizer) {
      throw new AppError(
        'Forbidden: Only the Master Organizer can manage organizer approvals',
        403,
        'FORBIDDEN'
      );
    }

    next();
  }
);

export const requireParticipant = asyncHandler(
  async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.userId) {
      throw new AppError('Unauthorized: Authentication required', 401, 'UNAUTHORIZED');
    }

    if ((req.userRole ?? 'participant') !== 'participant') {
      throw new AppError(
        'Forbidden: Participant accounts only',
        403,
        'FORBIDDEN'
      );
    }

    next();
  }
);
