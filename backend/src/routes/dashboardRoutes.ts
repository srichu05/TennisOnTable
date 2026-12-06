import { Router, Response } from 'express';
import { AuthenticatedRequest, attachUserContext, requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { prisma } from '../config/database.js';
import { uuidSchema } from '../utils/validation.js';

const router = Router();

router.use(requireAuth, attachUserContext);

// GET /api/dashboard/stats
router.get(
  '/stats',
  asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
    const [activeTournaments, ongoingMatches, totalParticipants, completedMatches] =
      await Promise.all([
        prisma.tournament.count({ where: { status: 'active' } }),
        prisma.match.count({ where: { status: 'in_progress' } }),
        prisma.participant.count(),
        prisma.match.count({ where: { status: 'completed' } }),
      ]);

    res.json({
      activeTournaments,
      ongoingMatches,
      totalParticipants,
      completedMatches,
    });
  })
);

// GET /api/dashboard
router.get(
  '/',
  asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
    const [
      activeTournaments,
      ongoingMatches,
      totalParticipants,
      completedMatches,
      liveMatchesRaw,
      upcomingMatches,
      recentActivities,
    ] = await Promise.all([
      prisma.tournament.count({ where: { status: 'active' } }),
      prisma.match.count({ where: { status: 'in_progress' } }),
      prisma.participant.count(),
      prisma.match.count({ where: { status: 'completed' } }),
      prisma.match.findMany({
        where: { status: 'in_progress' },
        include: {
          tournament: { select: { name: true } },
          player1: { select: { id: true, name: true } },
          player2: { select: { id: true, name: true } },
          sets: { orderBy: { set_number: 'asc' } },
        },
        orderBy: { actual_start_time: 'desc' },
        take: 5,
      }),
      prisma.match.findMany({
        where: { status: 'scheduled' },
        include: {
          tournament: { select: { name: true } },
          player1: { select: { id: true, name: true } },
          player2: { select: { id: true, name: true } },
        },
        orderBy: { scheduled_time: 'asc' },
        take: 5,
      }),
      prisma.activity.findMany({
        orderBy: { created_at: 'desc' },
        take: 10,
      }),
    ]);

    const liveMatches = liveMatchesRaw.map((match) => {
      const currentSet = match.sets.find((s) => !s.winner_id) || null;
      const player1Sets = match.sets.filter((s) => s.winner_id === 'player1').length;
      const player2Sets = match.sets.filter((s) => s.winner_id === 'player2').length;

      return {
        ...match,
        currentSet: currentSet
          ? {
              player1_score: currentSet.player1_score,
              player2_score: currentSet.player2_score,
              set_number: currentSet.set_number,
            }
          : null,
        player1Sets,
        player2Sets,
      };
    });

    res.json({
      stats: {
        activeTournaments,
        ongoingMatches,
        totalParticipants,
        completedMatches,
      },
      liveMatches,
      upcomingMatches,
      recentActivities,
    });
  })
);

// GET /api/dashboard/activities
router.get(
  '/activities',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const tournamentId =
      typeof req.query.tournamentId === 'string' && req.query.tournamentId
        ? uuidSchema.parse(req.query.tournamentId)
        : undefined;

    const activities = await prisma.activity.findMany({
      where: tournamentId ? { tournament_id: tournamentId } : undefined,
      orderBy: { created_at: 'desc' },
      take: limit,
    });

    res.json(activities);
  })
);

export default router;
