import { Router, RequestHandler, Response } from 'express';
import { clerkClient } from '@clerk/express';
import { AppRole, OrganizerAccess, OrganizerAccessStatus } from '@prisma/client';
import { prisma as defaultPrisma } from '../config/database.js';
import {
  MASTER_ORGANIZER_EMAIL,
  isMasterOrganizerEmail,
} from '../config/masterOrganizer.js';
import {
  AuthenticatedRequest,
  attachUserContext,
  requireAuth,
  requireMasterOrganizer,
} from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import {
  organizerRequestSchema,
  preapproveOrganizerSchema,
  uuidSchema,
} from '../utils/validation.js';

export interface OrganizerAccessDataClient {
  findByUserOrEmail: (
    clerkUserId: string,
    email: string | null
  ) => Promise<OrganizerAccess | null>;
  findById: (id: string) => Promise<OrganizerAccess | null>;
  findByEmail: (email: string) => Promise<OrganizerAccess | null>;
  listAll: () => Promise<OrganizerAccess[]>;
  submitRequest: (params: {
    email: string;
    clerkUserId: string;
    displayName: string | null;
    note: string | null;
    existingId?: string;
  }) => Promise<OrganizerAccess>;
  updateStatus: (params: {
    id: string;
    status: OrganizerAccessStatus;
    reviewedByEmail: string;
    syncUserRole?: AppRole;
    clerkUserId?: string | null;
  }) => Promise<OrganizerAccess>;
  preapprove: (params: {
    email: string;
    displayName?: string;
    reviewedByEmail: string;
  }) => Promise<OrganizerAccess>;
}

async function syncLocalUserRoleIfProfileExists(
  clerkUserId: string | null | undefined,
  role: AppRole
) {
  if (!clerkUserId) return;
  const profile = await defaultPrisma.profile.findUnique({
    where: { user_id: clerkUserId },
    select: { user_id: true },
  });
  if (!profile) return;

  await defaultPrisma.userRole.deleteMany({
    where: { user_id: clerkUserId, role: { not: role } },
  });
  await defaultPrisma.userRole.upsert({
    where: {
      user_id_role: {
        user_id: clerkUserId,
        role,
      },
    },
    update: {},
    create: {
      user_id: clerkUserId,
      role,
    },
  });
}

const defaultDataClient: OrganizerAccessDataClient = {
  async findByUserOrEmail(clerkUserId, email) {
    const byUserId = await defaultPrisma.organizerAccess.findUnique({
      where: { clerkUserId },
    });
    if (byUserId) return byUserId;
    if (!email) return null;
    return defaultPrisma.organizerAccess.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
  },

  findById(id) {
    return defaultPrisma.organizerAccess.findUnique({ where: { id } });
  },

  findByEmail(email) {
    return defaultPrisma.organizerAccess.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
  },

  listAll() {
    return defaultPrisma.organizerAccess.findMany({
      orderBy: [{ requestedAt: 'desc' }, { updatedAt: 'desc' }],
    });
  },

  async submitRequest({ email, clerkUserId, displayName, note, existingId }) {
    const normalizedEmail = email.trim().toLowerCase();
    if (existingId) {
      return defaultPrisma.organizerAccess.update({
        where: { id: existingId },
        data: {
          email: normalizedEmail,
          clerkUserId,
          displayName,
          note,
          status: 'PENDING',
          requestedAt: new Date(),
          reviewedAt: null,
          reviewedByEmail: null,
        },
      });
    }

    return defaultPrisma.organizerAccess.create({
      data: {
        email: normalizedEmail,
        clerkUserId,
        displayName,
        note,
        status: 'PENDING',
        requestedAt: new Date(),
      },
    });
  },

  async updateStatus({ id, status, reviewedByEmail, syncUserRole, clerkUserId }) {
    const updated = await defaultPrisma.organizerAccess.update({
      where: { id },
      data: {
        status,
        reviewedAt: new Date(),
        reviewedByEmail,
      },
    });

    if (syncUserRole) {
      await syncLocalUserRoleIfProfileExists(clerkUserId ?? updated.clerkUserId, syncUserRole);
    }

    return updated;
  },

  async preapprove({ email, displayName, reviewedByEmail }) {
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await defaultPrisma.organizerAccess.findUnique({
      where: { email: normalizedEmail },
    });
    const now = new Date();

    const record = existing
      ? await defaultPrisma.organizerAccess.update({
          where: { id: existing.id },
          data: {
            status: 'APPROVED',
            reviewedAt: now,
            reviewedByEmail,
            ...(displayName !== undefined ? { displayName } : {}),
          },
        })
      : await defaultPrisma.organizerAccess.create({
          data: {
            email: normalizedEmail,
            displayName: displayName ?? null,
            status: 'APPROVED',
            requestedAt: now,
            reviewedAt: now,
            reviewedByEmail,
          },
        });

    if (record.clerkUserId) {
      await syncLocalUserRoleIfProfileExists(record.clerkUserId, 'organizer');
    }

    return record;
  },
};

async function bestEffortSyncClerkRole(
  clerkUserId: string | null | undefined,
  role: AppRole
): Promise<void> {
  if (!clerkUserId) return;
  try {
    await clerkClient.users.updateUserMetadata(clerkUserId, {
      privateMetadata: { role },
    });
  } catch (error) {
    // DB is the source of truth; do not fail approval/revocation if Clerk API throws.
    console.warn('[CLERK] Best-effort privateMetadata role sync failed:', error);
  }
}

function serializeRecord(record: OrganizerAccess) {
  return {
    id: record.id,
    email: record.email,
    clerkUserId: record.clerkUserId,
    displayName: record.displayName,
    note: record.note,
    status: record.status,
    requestedAt: record.requestedAt.toISOString(),
    reviewedAt: record.reviewedAt ? record.reviewedAt.toISOString() : null,
    reviewedByEmail: record.reviewedByEmail,
    updatedAt: record.updatedAt.toISOString(),
  };
}

const STATUS_SORT_ORDER: Record<OrganizerAccessStatus, number> = {
  PENDING: 0,
  APPROVED: 1,
  REJECTED: 2,
  REVOKED: 3,
};

export interface OrganizerApprovalRouterDependencies {
  dataClient?: OrganizerAccessDataClient;
  authMiddlewares?: RequestHandler[];
  syncClerkRole?: (clerkUserId: string | null | undefined, role: AppRole) => Promise<void>;
}

export function createOrganizerApprovalRouter(
  deps: OrganizerApprovalRouterDependencies = {}
) {
  const router = Router();
  const dataClient = deps.dataClient ?? defaultDataClient;
  const syncClerkRole = deps.syncClerkRole ?? bestEffortSyncClerkRole;
  const authChain = deps.authMiddlewares ?? [requireAuth, attachUserContext];

  router.use(...authChain);

  // GET /api/organizer-approvals/me
  router.get(
    '/me',
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const user = req.user!;
      const record = user.isMasterOrganizer
        ? null
        : await dataClient.findByUserOrEmail(user.userId, user.verifiedEmail);

      res.json({
        userId: user.userId,
        email: user.email,
        name: user.name,
        role: user.role,
        isMasterOrganizer: user.isMasterOrganizer,
        organizerRequestStatus: user.organizerRequestStatus,
        requestedAt: record ? record.requestedAt.toISOString() : null,
        reviewedAt: record?.reviewedAt ? record.reviewedAt.toISOString() : null,
        note: record?.note ?? null,
      });
    })
  );

  // POST /api/organizer-approvals/request
  router.post(
    '/request',
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const user = req.user!;
      const parsed = organizerRequestSchema.parse(req.body ?? {});

      if (user.isMasterOrganizer) {
        throw new AppError(
          'Master Organizer already has permanent organizer access',
          400,
          'ALREADY_APPROVED'
        );
      }
      if (!user.verifiedEmail) {
        throw new AppError(
          'Please verify your primary email address before requesting organizer access',
          400,
          'VERIFIED_EMAIL_REQUIRED'
        );
      }

      const existing = await dataClient.findByUserOrEmail(user.userId, user.verifiedEmail);
      if (existing?.status === 'APPROVED') {
        throw new AppError(
          'Your account already has approved organizer access',
          400,
          'ALREADY_APPROVED'
        );
      }
      if (existing?.status === 'PENDING') {
        throw new AppError(
          'Your organizer access request is already pending approval',
          400,
          'ALREADY_PENDING'
        );
      }
      if (user.role === 'organizer') {
        throw new AppError(
          'Your account already has organizer access',
          400,
          'ALREADY_APPROVED'
        );
      }

      const saved = await dataClient.submitRequest({
        email: user.verifiedEmail,
        clerkUserId: user.userId,
        displayName: user.name,
        note: parsed.note ?? null,
        existingId: existing?.id,
      });

      res.status(201).json(serializeRecord(saved));
    })
  );

  // Everything below requires Master Organizer strictly
  router.use(requireMasterOrganizer);

  // GET /api/organizer-approvals
  router.get(
    '/',
    asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
      const all = await dataClient.listAll();
      const sorted = [...all].sort((a, b) => {
        const orderDiff = STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status];
        if (orderDiff !== 0) return orderDiff;
        return b.requestedAt.getTime() - a.requestedAt.getTime();
      });

      const records = sorted.map(serializeRecord);
      res.json({
        masterOrganizerEmail: MASTER_ORGANIZER_EMAIL,
        pendingCount: records.filter((r) => r.status === 'PENDING').length,
        records,
      });
    })
  );

  // POST /api/organizer-approvals/preapprove
  router.post(
    '/preapprove',
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const parsed = preapproveOrganizerSchema.parse(req.body ?? {});
      if (isMasterOrganizerEmail(parsed.email)) {
        throw new AppError(
          'Master Organizer already has permanent organizer access',
          400,
          'MASTER_ORGANIZER_LOCKED'
        );
      }

      const saved = await dataClient.preapprove({
        email: parsed.email,
        displayName: parsed.displayName,
        reviewedByEmail: req.user!.verifiedEmail ?? MASTER_ORGANIZER_EMAIL,
      });

      await syncClerkRole(saved.clerkUserId, 'organizer');
      res.status(201).json(serializeRecord(saved));
    })
  );

  // POST /api/organizer-approvals/:id/approve
  router.post(
    '/:id/approve',
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const id = uuidSchema.parse(req.params.id);
      const existing = await dataClient.findById(id);
      if (!existing) {
        throw new AppError('Organizer access record not found', 404, 'NOT_FOUND');
      }

      const updated = await dataClient.updateStatus({
        id,
        status: 'APPROVED',
        reviewedByEmail: req.user!.verifiedEmail ?? MASTER_ORGANIZER_EMAIL,
        syncUserRole: 'organizer',
        clerkUserId: existing.clerkUserId,
      });

      await syncClerkRole(updated.clerkUserId, 'organizer');
      res.json(serializeRecord(updated));
    })
  );

  // POST /api/organizer-approvals/:id/reject
  router.post(
    '/:id/reject',
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const id = uuidSchema.parse(req.params.id);
      const existing = await dataClient.findById(id);
      if (!existing) {
        throw new AppError('Organizer access record not found', 404, 'NOT_FOUND');
      }
      if (isMasterOrganizerEmail(existing.email)) {
        throw new AppError(
          'Master Organizer cannot be rejected',
          400,
          'MASTER_ORGANIZER_LOCKED'
        );
      }

      const updated = await dataClient.updateStatus({
        id,
        status: 'REJECTED',
        reviewedByEmail: req.user!.verifiedEmail ?? MASTER_ORGANIZER_EMAIL,
        syncUserRole: 'participant',
        clerkUserId: existing.clerkUserId,
      });

      res.json(serializeRecord(updated));
    })
  );

  // POST /api/organizer-approvals/:id/revoke
  router.post(
    '/:id/revoke',
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const id = uuidSchema.parse(req.params.id);
      const existing = await dataClient.findById(id);
      if (!existing) {
        throw new AppError('Organizer access record not found', 404, 'NOT_FOUND');
      }
      if (isMasterOrganizerEmail(existing.email)) {
        throw new AppError(
          'Master Organizer access cannot be revoked',
          400,
          'MASTER_ORGANIZER_LOCKED'
        );
      }
      if (existing.status !== 'APPROVED') {
        throw new AppError(
          'Only approved organizers can be revoked',
          400,
          'INVALID_STATUS'
        );
      }

      const updated = await dataClient.updateStatus({
        id,
        status: 'REVOKED',
        reviewedByEmail: req.user!.verifiedEmail ?? MASTER_ORGANIZER_EMAIL,
        syncUserRole: 'participant',
        clerkUserId: existing.clerkUserId,
      });

      await syncClerkRole(updated.clerkUserId, 'participant');
      res.json(serializeRecord(updated));
    })
  );

  return router;
}

export default createOrganizerApprovalRouter();
