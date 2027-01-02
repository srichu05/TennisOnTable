import { Router, Response } from 'express';
import { z } from 'zod';
import {
  AuthenticatedRequest,
  attachUserContext,
  requireAuth,
  requireOrganizer,
} from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { prisma } from '../config/database.js';
import {
  createParticipantSchema,
  updateParticipantSchema,
  uuidSchema,
} from '../utils/validation.js';
import { serializeTournament } from '../services/tournamentService.js';
import { getPlayerAnalyticsById } from '../services/playerAnalyticsService.js';

const router = Router();

router.use(requireAuth, attachUserContext);

const analyticsQuerySchema = z.object({
  tournamentId: z.string().uuid('Invalid tournament ID').optional(),
  event: z.string().trim().min(1).max(100).optional(),
});

function parseAnalyticsFilters(query: Record<string, unknown>) {
  const rawTournamentId =
    typeof query.tournamentId === 'string' && query.tournamentId && query.tournamentId !== 'all'
      ? query.tournamentId
      : undefined;
  const rawEvent =
    typeof query.event === 'string' && query.event && query.event !== 'all'
      ? query.event
      : undefined;
  return analyticsQuerySchema.parse({
    tournamentId: rawTournamentId,
    event: rawEvent,
  });
}

// GET /api/participants/me/analytics - Resolve signed-in Clerk user's linked player analytics
router.get(
  '/me/analytics',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.userId!;
    const verifiedEmail = req.user?.verifiedEmail ?? null;
    const filters = parseAnalyticsFilters(req.query as Record<string, unknown>);

    let participant = await prisma.participant.findFirst({
      where: {
        OR: [{ clerkUserId: userId }, { user_id: userId }],
      },
      orderBy: { created_at: 'asc' },
      select: { id: true, clerkUserId: true },
    });

    if (!participant && verifiedEmail) {
      const emailMatches = await prisma.participant.findMany({
        where: { email: { equals: verifiedEmail, mode: 'insensitive' } },
        orderBy: { created_at: 'asc' },
        select: { id: true, clerkUserId: true },
      });
      if (emailMatches.length > 0) {
        participant = emailMatches[0];
        // Lazily link clerkUserId only when unambiguous and not already linked
        if (emailMatches.length === 1 && !participant.clerkUserId) {
          await prisma.participant
            .updateMany({
              where: { id: participant.id, clerkUserId: null },
              data: { clerkUserId: userId },
            })
            .catch(() => {});
        }
      }
    }

    if (!participant) {
      throw new AppError(
        'No linked player profile yet. Ask your organizer to link your tournament profile with your email address.',
        404,
        'PROFILE_NOT_LINKED'
      );
    }

    const analytics = await getPlayerAnalyticsById(participant.id, {
      filters,
      isCurrentUser: true,
      includeEmail: true,
    });
    if (!analytics) {
      throw new AppError('No linked player profile yet', 404, 'PROFILE_NOT_LINKED');
    }

    res.json(analytics);
  })
);

// GET /api/participants/:id/analytics - Individual player analytics (authenticated)
router.get(
  '/:id/analytics',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const filters = parseAnalyticsFilters(req.query as Record<string, unknown>);
    const userId = req.userId!;
    const isOrganizer = req.userRole === 'organizer';

    const participant = await prisma.participant.findUnique({
      where: { id },
      select: { id: true, user_id: true, clerkUserId: true },
    });
    if (!participant) {
      throw new AppError('Participant not found', 404, 'NOT_FOUND');
    }

    const isSelf = participant.clerkUserId === userId || participant.user_id === userId;
    const analytics = await getPlayerAnalyticsById(id, {
      filters,
      isCurrentUser: isSelf,
      includeEmail: isOrganizer || isSelf,
    });
    if (!analytics) {
      throw new AppError('Participant not found', 404, 'NOT_FOUND');
    }

    res.json(analytics);
  })
);

// GET /api/participants/me - Get only the authenticated participant's linked record
router.get(
  '/me',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const verifiedEmail = req.user?.verifiedEmail ?? null;
    let participant = await prisma.participant.findFirst({
      where: {
        OR: [{ user_id: req.userId! }, { clerkUserId: req.userId! }],
      },
      orderBy: { created_at: 'asc' },
    });
    if (!participant && verifiedEmail) {
      participant = await prisma.participant.findFirst({
        where: { email: { equals: verifiedEmail, mode: 'insensitive' } },
        orderBy: { created_at: 'asc' },
      });
    }
    res.json(participant);
  })
);

// GET /api/participants - Organizers see full participant records; participants see non-PII (and own PII)
router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.userId!;
    const isOrganizer = req.userRole === 'organizer';

    const participants = await prisma.participant.findMany({
      include: {
        tournament_registrations: {
          include: {
            tournament: {
              select: {
                id: true,
                name: true,
                shortName: true,
                tournamentNumber: true,
                start_date: true,
              },
            },
          },
        },
      },
      orderBy: [{ eloRating: 'desc' }, { name: 'asc' }],
    });

    const sanitized = participants.map(({ tournament_registrations, ...p }) => {
      const canViewPii =
        isOrganizer || p.user_id === userId || p.clerkUserId === userId;
      const tournamentsPlayed = tournament_registrations
        .map((r) => r.tournament)
        .sort(
          (a, b) =>
            a.start_date.getTime() - b.start_date.getTime() ||
            (a.tournamentNumber ?? 999) - (b.tournamentNumber ?? 999)
        )
        .map((t) => ({
          tournamentId: t.id,
          tournamentNumber: t.tournamentNumber ?? null,
          shortName: t.shortName ?? t.name,
        }));

      return {
        ...p,
        email: canViewPii ? p.email : '',
        phone: canViewPii ? p.phone : null,
        tournamentsPlayed,
      };
    });

    res.json(sanitized);
  })
);

// GET /api/participants/:id - Get participant profile + matches + tournaments
router.get(
  '/:id',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const userId = req.userId!;
    const isOrganizer = req.userRole === 'organizer';

    const participant = await prisma.participant.findUnique({ where: { id } });
    if (!participant) {
      throw new AppError('Participant not found', 404, 'NOT_FOUND');
    }

    const [matches, registrations] = await Promise.all([
      prisma.match.findMany({
        where: {
          OR: [{ player1_id: id }, { player2_id: id }],
        },
        include: {
          tournament: { select: { id: true, name: true } },
          player1: { select: { id: true, name: true } },
          player2: { select: { id: true, name: true } },
          sets: { orderBy: { set_number: 'asc' } },
        },
        orderBy: [{ scheduled_time: 'desc' }, { created_at: 'desc' }],
      }),
      prisma.tournamentParticipant.findMany({
        where: { participant_id: id },
        include: { tournament: true },
        orderBy: { registration_date: 'desc' },
      }),
    ]);

    const canViewPii =
      isOrganizer || participant.user_id === userId || participant.clerkUserId === userId;

    res.json({
      ...participant,
      email: canViewPii ? participant.email : '',
      phone: canViewPii ? participant.phone : null,
      matches,
      tournaments: registrations.map((r) => ({
        ...serializeTournament(r.tournament),
        registrationStatus: r.status,
        seedNumber: r.seed_number,
      })),
    });
  })
);

// POST /api/participants - Create participant (organizer only)
router.post(
  '/',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const parsed = createParticipantSchema.parse(req.body);

    const created = await prisma.participant.create({
      data: {
        name: parsed.name,
        email: parsed.email,
        phone: parsed.phone || null,
        avatar_url: parsed.avatar_url || null,
        skill_level: parsed.skill_level,
        preferred_categories: parsed.preferred_categories,
        user_id: parsed.user_id || null,
      },
    });

    res.status(201).json(created);
  })
);

// POST /api/participants/import - Bulk import participants (organizer only)
router.post(
  '/import',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      participants: z.array(createParticipantSchema).min(1).max(200),
    });
    const { participants } = schema.parse(req.body);

    const created = await prisma.$transaction(
      participants.map((p) =>
        prisma.participant.create({
          data: {
            name: p.name,
            email: p.email,
            phone: p.phone || null,
            avatar_url: p.avatar_url || null,
            skill_level: p.skill_level,
            preferred_categories: p.preferred_categories,
            user_id: p.user_id || null,
          },
        })
      )
    );

    res.status(201).json(created);
  })
);

// PATCH /api/participants/:id - Update participant (organizer only)
router.patch(
  '/:id',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const parsed = updateParticipantSchema.parse(req.body);

    const existing = await prisma.participant.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Participant not found', 404, 'NOT_FOUND');
    }

    const updated = await prisma.participant.update({
      where: { id },
      data: {
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.email !== undefined ? { email: parsed.email } : {}),
        ...(parsed.phone !== undefined ? { phone: parsed.phone || null } : {}),
        ...(parsed.avatar_url !== undefined ? { avatar_url: parsed.avatar_url } : {}),
        ...(parsed.skill_level !== undefined ? { skill_level: parsed.skill_level } : {}),
        ...(parsed.preferred_categories !== undefined
          ? { preferred_categories: parsed.preferred_categories }
          : {}),
      },
    });

    res.json(updated);
  })
);

// DELETE /api/participants/:id - Delete participant (organizer only)
router.delete(
  '/:id',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);

    const existing = await prisma.participant.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Participant not found', 404, 'NOT_FOUND');
    }

    await prisma.participant.delete({ where: { id } });
    res.json({ success: true });
  })
);

export default router;
