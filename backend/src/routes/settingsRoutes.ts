import { Router, Response } from 'express';
import { AuthenticatedRequest, attachUserContext, requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { prisma } from '../config/database.js';
import { updateSettingsSchema } from '../utils/validation.js';
import { serializeTournament } from '../services/tournamentService.js';

const router = Router();

router.use(requireAuth, attachUserContext);

const DEFAULT_SETTINGS = {
  skill_level: 'intermediate' as const,
  notifications: {
    matchReminders: true,
    scoreUpdates: true,
    tournamentUpdates: false,
    emailNotifications: true,
    pushNotifications: true,
  },
  tournament_defaults: {
    pointsPerSet: '11',
    setsPerMatch: '5',
    defaultTournamentType: 'singles',
  },
  appearance: {
    theme: 'system',
    accentColor: 'blue',
    compactMode: false,
  },
  shortcuts: {
    enableKeyboardShortcuts: true,
    soundEffects: true,
    vibration: true,
  },
};

// GET /api/settings
router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.userId!;
    const [profile, settings] = await Promise.all([
      prisma.profile.findUnique({ where: { user_id: userId } }),
      prisma.userSettings.findUnique({ where: { user_id: userId } }),
    ]);

    res.json({
      profile,
      settings: settings ?? { user_id: userId, ...DEFAULT_SETTINGS },
    });
  })
);

// PUT /api/settings
router.put(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.userId!;
    const parsed = updateSettingsSchema.parse(req.body);

    const result = await prisma.$transaction(async (tx) => {
      let profile = await tx.profile.findUnique({ where: { user_id: userId } });

      if (parsed.profile) {
        profile = await tx.profile.update({
          where: { user_id: userId },
          data: {
            ...(parsed.profile.full_name !== undefined
              ? { full_name: parsed.profile.full_name }
              : {}),
            ...(parsed.profile.email !== undefined ? { email: parsed.profile.email } : {}),
            ...(parsed.profile.phone !== undefined
              ? { phone: parsed.profile.phone || null }
              : {}),
          },
        });
      }

      const settings = await tx.userSettings.upsert({
        where: { user_id: userId },
        create: {
          user_id: userId,
          skill_level: parsed.skill_level ?? DEFAULT_SETTINGS.skill_level,
          notifications: parsed.notifications ?? DEFAULT_SETTINGS.notifications,
          tournament_defaults:
            parsed.tournament_defaults ?? DEFAULT_SETTINGS.tournament_defaults,
          appearance: parsed.appearance ?? DEFAULT_SETTINGS.appearance,
          shortcuts: parsed.shortcuts ?? DEFAULT_SETTINGS.shortcuts,
        },
        update: {
          ...(parsed.skill_level !== undefined ? { skill_level: parsed.skill_level } : {}),
          ...(parsed.notifications !== undefined
            ? { notifications: parsed.notifications }
            : {}),
          ...(parsed.tournament_defaults !== undefined
            ? { tournament_defaults: parsed.tournament_defaults }
            : {}),
          ...(parsed.appearance !== undefined ? { appearance: parsed.appearance } : {}),
          ...(parsed.shortcuts !== undefined ? { shortcuts: parsed.shortcuts } : {}),
        },
      });

      return { profile, settings };
    });

    res.json(result);
  })
);

// GET /api/settings/export - Export authenticated user's data
router.get(
  '/export',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.userId!;

    const [profile, settings, tournaments, participants] = await Promise.all([
      prisma.profile.findUnique({ where: { user_id: userId } }),
      prisma.userSettings.findUnique({ where: { user_id: userId } }),
      prisma.tournament.findMany({
        where: { organizer_id: userId },
        include: { matches: { include: { sets: true } } },
      }),
      prisma.participant.findMany({
        where: { user_id: userId },
      }),
    ]);

    res.json({
      exportedAt: new Date().toISOString(),
      profile,
      settings,
      tournaments: tournaments.map((t) => ({
        ...serializeTournament(t),
        matches: t.matches,
      })),
      participants,
    });
  })
);

export default router;
