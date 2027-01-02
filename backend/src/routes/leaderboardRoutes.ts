import { Router, Response } from 'express';
import { AuthenticatedRequest, attachUserContext, requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { uuidSchema } from '../utils/validation.js';
import {
  getLeaderboardData,
  parseLeaderboardSortBy,
} from '../services/leaderboardService.js';

const router = Router();

router.use(requireAuth, attachUserContext);

// GET /api/leaderboards
router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const tournamentId =
      typeof req.query.tournamentId === 'string' &&
      req.query.tournamentId &&
      req.query.tournamentId !== 'all'
        ? uuidSchema.parse(req.query.tournamentId)
        : undefined;
    const sortBy = parseLeaderboardSortBy(req.query.sortBy);

    const data = await getLeaderboardData({
      tournamentId,
      sortBy,
      userId: req.userId!,
      isPublic: false,
    });

    res.json(data);
  })
);

export default router;
