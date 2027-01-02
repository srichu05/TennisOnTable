import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { checkDatabaseConnection } from './config/database.js';
import { clerkAuthMiddleware } from './middleware/auth.js';
import { AppError, errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/authRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import organizerApprovalRoutes, {
  createOrganizerApprovalRouter,
  OrganizerApprovalRouterDependencies,
} from './routes/organizerApprovalRoutes.js';
import publicRoutes, { createPublicRouter, PublicRouterDependencies } from './routes/publicRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import tournamentRoutes from './routes/tournamentRoutes.js';
import participantRoutes from './routes/participantRoutes.js';
import teamRoutes from './routes/teamRoutes.js';
import matchRoutes from './routes/matchRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import leaderboardRoutes from './routes/leaderboardRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import eventRoutes from './routes/eventRoutes.js';

export function createApp(
  options: {
    publicRoutesDeps?: PublicRouterDependencies;
    organizerApprovalDeps?: OrganizerApprovalRouterDependencies;
  } = {}
) {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      referrerPolicy: { policy: 'no-referrer' },
      hsts: env.isProduction
        ? { maxAge: 31_536_000, includeSubDomains: true }
        : false,
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.frontendOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new AppError('Origin not allowed by CORS', 403, 'CORS_ORIGIN_DENIED'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health/live', (_req, res) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  const readinessHandler = async (_req: express.Request, res: express.Response) => {
    const db = await checkDatabaseConnection();
    res.status(db.ok ? 200 : 503).json({
      status: db.ok ? 'ok' : 'degraded',
      database: db.ok ? 'connected' : 'disconnected',
      ...(db.error && !env.isProduction ? { error: db.error } : {}),
      timestamp: new Date().toISOString(),
    });
  };
  app.get('/api/health/ready', readinessHandler);
  app.get('/api/health', readinessHandler);

  // Public unauthenticated spectator routes (mounted BEFORE Clerk auth middleware)
  app.use(
    '/api/public',
    options.publicRoutesDeps ? createPublicRouter(options.publicRoutesDeps) : publicRoutes
  );

  app.use(clerkAuthMiddleware);

  // Protected API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/admin', adminRoutes);
  app.use(
    '/api/organizer-approvals',
    options.organizerApprovalDeps
      ? createOrganizerApprovalRouter(options.organizerApprovalDeps)
      : organizerApprovalRoutes
  );
  app.use('/api/settings', settingsRoutes);
  app.use('/api/tournaments', tournamentRoutes);
  app.use('/api/participants', participantRoutes);
  app.use('/api/teams', teamRoutes);
  app.use('/api/matches', matchRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/leaderboards', leaderboardRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/events', eventRoutes);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  app.use(errorHandler);

  return app;
}
