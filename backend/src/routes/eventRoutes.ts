import { Router, Request, Response } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { realtimeBroadcaster } from '../services/realtimeService.js';
import { uuidSchema } from '../utils/validation.js';

const router = Router();

router.use(requireAuth);

// GET /api/events/dashboard - SSE stream for dashboard updates
router.get('/dashboard', (req: Request, res: Response) => {
  const unsubscribe = realtimeBroadcaster.subscribe('dashboard', res);
  req.on('close', unsubscribe);
});

// GET /api/events/matches/:id - SSE stream for live match updates
router.get('/matches/:id', (req: Request, res: Response) => {
  const matchId = uuidSchema.parse(req.params.id);
  const unsubscribe = realtimeBroadcaster.subscribe(`match:${matchId}`, res);
  req.on('close', unsubscribe);
});

// GET /api/events/tournaments/:id - SSE stream for tournament updates
router.get('/tournaments/:id', (req: Request, res: Response) => {
  const tournamentId = uuidSchema.parse(req.params.id);
  const unsubscribe = realtimeBroadcaster.subscribe(`tournament:${tournamentId}`, res);
  req.on('close', unsubscribe);
});

export default router;
