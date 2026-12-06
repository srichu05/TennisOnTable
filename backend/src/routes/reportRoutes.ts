import { Router, Response } from 'express';
import {
  AuthenticatedRequest,
  attachUserContext,
  requireAuth,
  requireOrganizer,
} from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { prisma } from '../config/database.js';
import { serializeTournament } from '../services/tournamentService.js';
import { uuidSchema } from '../utils/validation.js';

const router = Router();

router.use(requireAuth, attachUserContext, requireOrganizer);

// GET /api/reports/analytics
router.get(
  '/analytics',
  asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
    const [tournaments, participants, matches, matchPoints] = await Promise.all([
      prisma.tournament.findMany({ orderBy: { created_at: 'desc' } }),
      prisma.participant.findMany({ orderBy: { matches_won: 'desc' } }),
      prisma.match.findMany({
        include: {
          tournament: { select: { name: true } },
          player1: { select: { id: true, name: true } },
          player2: { select: { id: true, name: true } },
          sets: { orderBy: { set_number: 'asc' } },
        },
        orderBy: { created_at: 'desc' },
      }),
      prisma.matchPoint.findMany({
        select: { is_deuce: true },
        take: 1000,
      }),
    ]);

    res.json({
      tournaments: tournaments.map(serializeTournament),
      participants,
      matches,
      matchPoints,
    });
  })
);

// GET /api/reports/tournaments/:id
router.get(
  '/tournaments/:id',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const tournamentId = uuidSchema.parse(req.params.id);

    const tournament = await prisma.tournament.findUnique({
      where: { id: tournamentId },
    });
    if (!tournament) {
      throw new AppError('Tournament not found', 404, 'NOT_FOUND');
    }

    const [tournamentParticipants, matches] = await Promise.all([
      prisma.tournamentParticipant.findMany({
        where: { tournament_id: tournamentId },
        include: { participant: true },
      }),
      prisma.match.findMany({
        where: { tournament_id: tournamentId },
        include: {
          player1: { select: { id: true, name: true } },
          player2: { select: { id: true, name: true } },
          sets: { orderBy: { set_number: 'asc' } },
        },
        orderBy: [{ round: 'asc' }, { match_order: 'asc' }],
      }),
    ]);

    const standings = tournamentParticipants
      .map((tp) => {
        const playerMatches = matches.filter(
          (m) => m.player1_id === tp.participant_id || m.player2_id === tp.participant_id
        );
        const completedMatches = playerMatches.filter((m) => m.status === 'completed');
        const matchesWon = completedMatches.filter(
          (m) => m.winner_id === (m.player1_id === tp.participant_id ? 'player1' : 'player2')
        ).length;

        let setsWon = 0;
        let setsLost = 0;
        let pointsWon = 0;
        let pointsLost = 0;

        for (const m of completedMatches) {
          const isPlayer1 = m.player1_id === tp.participant_id;
          for (const s of m.sets) {
            if (s.winner_id === (isPlayer1 ? 'player1' : 'player2')) {
              setsWon++;
            } else if (s.winner_id) {
              setsLost++;
            }
            pointsWon += isPlayer1 ? s.player1_score : s.player2_score;
            pointsLost += isPlayer1 ? s.player2_score : s.player1_score;
          }
        }

        return {
          participantId: tp.participant_id,
          playerName: tp.participant?.name || 'Unknown',
          matchesPlayed: completedMatches.length,
          matchesWon,
          matchesLost: completedMatches.length - matchesWon,
          setsWon,
          setsLost,
          pointsWon,
          pointsLost,
          seedNumber: tp.seed_number,
        };
      })
      .sort((a, b) => {
        if (b.matchesWon !== a.matchesWon) return b.matchesWon - a.matchesWon;
        const aSetDiff = a.setsWon - a.setsLost;
        const bSetDiff = b.setsWon - b.setsLost;
        if (bSetDiff !== aSetDiff) return bSetDiff - aSetDiff;
        return b.pointsWon - b.pointsLost - (a.pointsWon - a.pointsLost);
      })
      .map((s, i) => ({ ...s, position: i + 1 }));

    res.json({
      tournament: serializeTournament(tournament),
      participants: tournamentParticipants,
      matches,
      standings,
    });
  })
);

export default router;
