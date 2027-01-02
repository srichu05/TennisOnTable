import { Router, Response } from 'express';
import {
  AuthenticatedRequest,
  attachUserContext,
  requireAuth,
  requireOrganizer,
} from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { recalculateAllAnalytics } from '../services/playerAnalyticsService.js';

const router = Router();

router.use(requireAuth, attachUserContext, requireOrganizer);

// POST /api/admin/recalculate-analytics - Recompute Elo history, peak Elo, W/L stats, and titles
router.post(
  '/recalculate-analytics',
  asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
    const summary = await recalculateAllAnalytics();
    res.json({
      success: true,
      ...summary,
    });
  })
);

export default router;
