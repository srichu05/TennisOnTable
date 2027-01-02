import { Router, Response } from 'express';
import {
  AuthenticatedRequest,
  attachUserContext,
  requireAuth,
  requireOrganizer,
} from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { prisma } from '../config/database.js';
import {
  endMatchEarly,
  recordPoint,
  startMatch,
  toggleMatchPause,
  undoLastPoint,
} from '../services/matchService.js';
import { verifyTournamentOwnership } from '../services/tournamentService.js';
import { broadcastMatchUpdate } from '../services/realtimeService.js';
import {
  createMatchSchema,
  recordPointSchema,
  updateMatchSchema,
  undoPointSchema,
  uuidSchema,
} from '../utils/validation.js';

const router = Router();

router.use(requireAuth, attachUserContext);

const matchInclude = {
  tournament: {
    select: {
      id: true,
      name: true,
      shortName: true,
      tournamentNumber: true,
      points_per_set: true,
      number_of_sets: true,
    },
  },
  player1: { select: { id: true, name: true, avatar_url: true } },
  player2: { select: { id: true, name: true, avatar_url: true } },
  team1: { select: { id: true, name: true } },
  team2: { select: { id: true, name: true } },
  sets: { orderBy: { set_number: 'asc' as const } },
};

// GET /api/matches
router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const tournamentId =
      typeof req.query.tournamentId === 'string' && req.query.tournamentId
        ? uuidSchema.parse(req.query.tournamentId)
        : undefined;

    const matches = await prisma.match.findMany({
      where: tournamentId ? { tournament_id: tournamentId } : undefined,
      include: matchInclude,
      orderBy: [{ scheduled_time: 'asc' }, { match_order: 'asc' }],
    });

    res.json(matches);
  })
);

// GET /api/matches/live
router.get(
  '/live',
  asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
    const matches = await prisma.match.findMany({
      where: { status: 'in_progress' },
      include: matchInclude,
      orderBy: { actual_start_time: 'desc' },
    });

    res.json(matches);
  })
);

// GET /api/matches/upcoming
router.get(
  '/upcoming',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 5));

    const matches = await prisma.match.findMany({
      where: {
        status: 'scheduled',
        scheduled_time: { gte: new Date() },
      },
      include: matchInclude,
      orderBy: { scheduled_time: 'asc' },
      take: limit,
    });

    res.json(matches);
  })
);

// GET /api/matches/:id
router.get(
  '/:id',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);

    const match = await prisma.match.findUnique({
      where: { id },
      include: {
        ...matchInclude,
        points: {
          orderBy: [{ timestamp: 'asc' }, { point_number: 'asc' }],
        },
      },
    });

    if (!match) {
      throw new AppError('Match not found', 404, 'NOT_FOUND');
    }

    res.json(match);
  })
);

// POST /api/matches - Create match (owner organizer only)
router.post(
  '/',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const parsed = createMatchSchema.parse(req.body);
    await verifyTournamentOwnership(parsed.tournament_id, req.userId!);

    const created = await prisma.match.create({
      data: {
        tournament_id: parsed.tournament_id,
        round: parsed.round,
        match_order: parsed.match_order,
        status: parsed.status,
        scheduled_time: parsed.scheduled_time ? new Date(parsed.scheduled_time) : null,
        court: parsed.court || null,
        player1_id: parsed.player1_id || null,
        player2_id: parsed.player2_id || null,
        team1_id: parsed.team1_id || null,
        team2_id: parsed.team2_id || null,
      },
    });

    broadcastMatchUpdate(created.id, created.tournament_id, 'match_created', created);
    res.status(201).json(created);
  })
);

// PATCH /api/matches/:id - Update match (owner organizer only)
router.patch(
  '/:id',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const parsed = updateMatchSchema.parse(req.body);

    const existing = await prisma.match.findUnique({
      where: { id },
      include: { tournament: true },
    });
    if (!existing) {
      throw new AppError('Match not found', 404, 'NOT_FOUND');
    }
    if (existing.tournament.organizer_id !== req.userId) {
      throw new AppError('Forbidden: Only tournament organizer can update this match', 403, 'FORBIDDEN');
    }

    const updated = await prisma.match.update({
      where: { id },
      data: {
        ...(parsed.round !== undefined ? { round: parsed.round } : {}),
        ...(parsed.match_order !== undefined ? { match_order: parsed.match_order } : {}),
        ...(parsed.status !== undefined ? { status: parsed.status } : {}),
        ...(parsed.scheduled_time !== undefined
          ? { scheduled_time: parsed.scheduled_time ? new Date(parsed.scheduled_time) : null }
          : {}),
        ...(parsed.actual_start_time !== undefined
          ? {
              actual_start_time: parsed.actual_start_time
                ? new Date(parsed.actual_start_time)
                : null,
            }
          : {}),
        ...(parsed.end_time !== undefined
          ? { end_time: parsed.end_time ? new Date(parsed.end_time) : null }
          : {}),
        ...(parsed.court !== undefined ? { court: parsed.court } : {}),
        ...(parsed.winner_id !== undefined ? { winner_id: parsed.winner_id } : {}),
        ...(parsed.player1_id !== undefined ? { player1_id: parsed.player1_id } : {}),
        ...(parsed.player2_id !== undefined ? { player2_id: parsed.player2_id } : {}),
        ...(parsed.team1_id !== undefined ? { team1_id: parsed.team1_id } : {}),
        ...(parsed.team2_id !== undefined ? { team2_id: parsed.team2_id } : {}),
      },
    });

    broadcastMatchUpdate(id, existing.tournament_id, 'match_updated', updated);
    res.json(updated);
  })
);

// POST /api/matches/:id/start
router.post(
  '/:id/start',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const match = await startMatch(id, req.userId!);
    broadcastMatchUpdate(id, match.tournament_id, 'match_started', match);
    res.json(match);
  })
);

// POST /api/matches/:id/pause
router.post(
  '/:id/pause',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const match = await toggleMatchPause(id, req.userId!);
    broadcastMatchUpdate(id, match.tournament_id, 'match_pause_toggled', match);
    res.json(match);
  })
);

// POST /api/matches/:id/points
router.post(
  '/:id/points',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const parsed = recordPointSchema.parse(req.body);
    const result = await recordPoint(
      id,
      req.userId!,
      parsed.scorer,
      parsed.idempotency_key,
      parsed.pointsToWin,
      parsed.setsToWin
    );
    broadcastMatchUpdate(id, result.tournament_id, 'point_recorded', result);
    res.json(result);
  })
);

// POST /api/matches/:id/undo
router.post(
  '/:id/undo',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const parsed = undoPointSchema.parse(req.body);
    const result = await undoLastPoint(id, req.userId!, parsed.idempotency_key);
    broadcastMatchUpdate(id, result.tournament_id, 'point_undone', result);
    res.json(result);
  })
);

// POST /api/matches/:id/end
router.post(
  '/:id/end',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const explicitWinner =
      typeof req.body?.winner_id === 'string' ? req.body.winner_id : undefined;
    const match = await endMatchEarly(id, req.userId!, explicitWinner);
    broadcastMatchUpdate(id, match.tournament_id, 'match_completed', match);
    res.json(match);
  })
);

export default router;
