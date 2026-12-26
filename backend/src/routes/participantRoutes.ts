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

const router = Router();

router.use(requireAuth, attachUserContext);

// GET /api/participants/me - Get only the authenticated participant's linked record
router.get(
  '/me',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const participant = await prisma.participant.findFirst({
      where: { user_id: req.userId! },
      orderBy: { created_at: 'asc' },
    });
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
      orderBy: { name: 'asc' },
    });

    const sanitized = participants.map((p) => ({
      ...p,
      email: isOrganizer || p.user_id === userId ? p.email : '',
      phone: isOrganizer || p.user_id === userId ? p.phone : null,
    }));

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

    const canViewPii = isOrganizer || participant.user_id === userId;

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
