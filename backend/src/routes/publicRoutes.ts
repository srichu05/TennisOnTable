import { Router, Request, Response } from 'express';
import { prisma as defaultPrisma } from '../config/database.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { realtimeBroadcaster } from '../services/realtimeService.js';
import {
  SpectatorPresenceStore,
  spectatorPresence as defaultPresence,
} from '../services/spectatorPresenceService.js';
import {
  RawPublicMatch,
  RawPublicTournament,
  computePublicStandings,
  sanitizePublicMatch,
  sanitizePublicTournamentSummary,
} from '../services/publicSpectatorService.js';
import {
  PlayerAnalyticsFilters,
  PlayerAnalyticsResponse,
  getPlayerAnalyticsById,
  sanitizePublicPlayerAnalytics,
} from '../services/playerAnalyticsService.js';
import {
  sanitizeSpectatorText,
  spectatorPingSchema,
  uuidSchema,
} from '../utils/validation.js';
import {
  LeaderboardSortBy,
  getLeaderboardData,
  parseLeaderboardSortBy,
} from '../services/leaderboardService.js';

export interface PublicDataClient {
  listPublicTournaments: () => Promise<
    Array<RawPublicTournament & { live_match_count: number }>
  >;
  getPublicTournamentDetails: (id: string) => Promise<{
    tournament: RawPublicTournament;
    participants: Array<{ id: string; name: string }>;
    teams: Array<{ id: string; name: string }>;
    matches: RawPublicMatch[];
  } | null>;
  getPublicMatch: (
    tournamentId: string,
    matchId: string
  ) => Promise<RawPublicMatch | null>;
  isTournamentPublic: (tournamentId: string) => Promise<boolean>;
  isMatchPublic: (matchId: string) => Promise<{ tournamentId: string } | null>;
  getPublicPlayerAnalytics?: (
    playerId: string,
    filters: PlayerAnalyticsFilters
  ) => Promise<PlayerAnalyticsResponse | null>;
  getPublicLeaderboards?: (options: {
    tournamentId?: string;
    sortBy: LeaderboardSortBy;
  }) => Promise<Awaited<ReturnType<typeof getLeaderboardData>>>;
}

const defaultDataClient: PublicDataClient = {
  async listPublicTournaments() {
    const tournaments = await defaultPrisma.tournament.findMany({
      where: {
        is_public_spectator_enabled: true,
        OR: [
          { status: { in: ['active', 'completed'] } },
          { matches: { some: { status: { in: ['in_progress', 'paused'] } } } },
        ],
      },
      select: {
        id: true,
        name: true,
        tournament_number: true,
        type: true,
        status: true,
        points_per_set: true,
        number_of_sets: true,
        max_participants: true,
        current_participants: true,
        start_date: true,
        end_date: true,
        stream_url: true,
        stream_title: true,
        is_public_spectator_enabled: true,
        _count: {
          select: {
            matches: {
              where: { status: 'in_progress' },
            },
          },
        },
      },
      orderBy: [{ status: 'asc' }, { updated_at: 'desc' }],
    });

    return tournaments.map(({ _count, ...t }) => ({
      ...t,
      live_match_count: _count.matches,
    }));
  },

  async getPublicTournamentDetails(id: string) {
    const tournament = await defaultPrisma.tournament.findFirst({
      where: {
        id,
        is_public_spectator_enabled: true,
      },
      select: {
        id: true,
        name: true,
        tournament_number: true,
        type: true,
        status: true,
        points_per_set: true,
        number_of_sets: true,
        max_participants: true,
        current_participants: true,
        start_date: true,
        end_date: true,
        stream_url: true,
        stream_title: true,
        is_public_spectator_enabled: true,
      },
    });

    if (!tournament) return null;

    const [registrations, teams, matches] = await Promise.all([
      defaultPrisma.tournamentParticipant.findMany({
        where: {
          tournament_id: id,
          status: { not: 'withdrawn' },
        },
        select: {
          participant: {
            select: { id: true, name: true },
          },
        },
        orderBy: [{ seed_number: 'asc' }, { registration_date: 'asc' }],
      }),
      defaultPrisma.team.findMany({
        where: { tournament_id: id },
        select: { id: true, name: true },
        orderBy: { created_at: 'asc' },
      }),
      defaultPrisma.match.findMany({
        where: { tournament_id: id },
        select: {
          id: true,
          tournament_id: true,
          round: true,
          match_order: true,
          status: true,
          winner_id: true,
          scheduled_time: true,
          actual_start_time: true,
          end_time: true,
          court: true,
          player1: { select: { id: true, name: true, avatar_url: true } },
          player2: { select: { id: true, name: true, avatar_url: true } },
          team1: { select: { id: true, name: true } },
          team2: { select: { id: true, name: true } },
          sets: {
            select: {
              id: true,
              set_number: true,
              player1_score: true,
              player2_score: true,
              winner_id: true,
              duration_seconds: true,
              started_at: true,
              ended_at: true,
            },
            orderBy: { set_number: 'asc' },
          },
        },
        orderBy: [{ scheduled_time: 'asc' }, { round: 'asc' }, { match_order: 'asc' }],
      }),
    ]);

    return {
      tournament,
      participants: registrations.map((reg) => reg.participant),
      teams,
      matches,
    };
  },

  async getPublicMatch(tournamentId: string, matchId: string) {
    const match = await defaultPrisma.match.findFirst({
      where: {
        id: matchId,
        tournament_id: tournamentId,
        tournament: { is_public_spectator_enabled: true },
      },
      select: {
        id: true,
        tournament_id: true,
        round: true,
        match_order: true,
        status: true,
        winner_id: true,
        scheduled_time: true,
        actual_start_time: true,
        end_time: true,
        court: true,
        player1: { select: { id: true, name: true, avatar_url: true } },
        player2: { select: { id: true, name: true, avatar_url: true } },
        team1: { select: { id: true, name: true } },
        team2: { select: { id: true, name: true } },
        sets: {
          select: {
            id: true,
            set_number: true,
            player1_score: true,
            player2_score: true,
            winner_id: true,
            duration_seconds: true,
            started_at: true,
            ended_at: true,
          },
          orderBy: { set_number: 'asc' },
        },
        tournament: {
          select: {
            id: true,
            name: true,
            points_per_set: true,
            number_of_sets: true,
            stream_url: true,
            stream_title: true,
            is_public_spectator_enabled: true,
          },
        },
      },
    });

    return match;
  },

  async isTournamentPublic(tournamentId: string) {
    const row = await defaultPrisma.tournament.findFirst({
      where: { id: tournamentId, is_public_spectator_enabled: true },
      select: { id: true },
    });
    return Boolean(row);
  },

  async isMatchPublic(matchId: string) {
    const row = await defaultPrisma.match.findFirst({
      where: { id: matchId, tournament: { is_public_spectator_enabled: true } },
      select: { tournament_id: true },
    });
    return row ? { tournamentId: row.tournament_id } : null;
  },

  async getPublicPlayerAnalytics(playerId: string, filters: PlayerAnalyticsFilters) {
    const analytics = await getPlayerAnalyticsById(playerId, {
      filters,
      isCurrentUser: false,
      includeEmail: false,
    });
    return analytics ? sanitizePublicPlayerAnalytics(analytics) : null;
  },

  async getPublicLeaderboards(options: {
    tournamentId?: string;
    sortBy: LeaderboardSortBy;
  }) {
    return getLeaderboardData({
      tournamentId: options.tournamentId,
      sortBy: options.sortBy,
      isPublic: true,
    });
  },
};

export interface PublicRouterDependencies {
  dataClient?: PublicDataClient;
  presence?: SpectatorPresenceStore;
}

function getSafeViewerId(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 64) return undefined;
  return /^[a-zA-Z0-9_-]+$/.test(trimmed) ? trimmed : undefined;
}

export function createPublicRouter(deps: PublicRouterDependencies = {}) {
  const router = Router();
  const dataClient = deps.dataClient ?? defaultDataClient;
  const presence = deps.presence ?? defaultPresence;

  // GET /api/public/tournaments
  router.get(
    '/tournaments',
    asyncHandler(async (_req: Request, res: Response) => {
      const tournaments = await dataClient.listPublicTournaments();
      const sorted = [...tournaments].sort((a, b) => {
        if (b.live_match_count !== a.live_match_count) {
          return b.live_match_count - a.live_match_count;
        }
        const statusOrder = { active: 0, completed: 1, draft: 2, cancelled: 3 };
        return statusOrder[a.status] - statusOrder[b.status];
      });

      res.json(
        sorted.map((t) =>
          sanitizePublicTournamentSummary(
            t,
            t.live_match_count,
            presence.getSnapshot(t.id).count
          )
        )
      );
    })
  );

  // GET /api/public/tournaments/:id
  router.get(
    '/tournaments/:id',
    asyncHandler(async (req: Request, res: Response) => {
      const id = uuidSchema.parse(req.params.id);
      const data = await dataClient.getPublicTournamentDetails(id);

      if (!data) {
        throw new AppError('Public tournament not found', 404, 'NOT_FOUND');
      }

      const sanitizedMatches = data.matches.map((match) =>
        sanitizePublicMatch(
          match,
          data.tournament.points_per_set,
          data.tournament.number_of_sets
        )
      );

      const liveMatches = sanitizedMatches.filter(
        (m) => m.status === 'in_progress' || m.status === 'paused'
      );
      const upcomingMatches = sanitizedMatches.filter((m) => m.status === 'scheduled');
      const completedMatches = sanitizedMatches
        .filter((m) => m.status === 'completed')
        .sort(
          (a, b) =>
            (b.end_time ? new Date(b.end_time).getTime() : 0) -
            (a.end_time ? new Date(a.end_time).getTime() : 0)
        );

      const standings = computePublicStandings(
        data.tournament.type,
        data.participants,
        data.teams,
        data.matches
      );
      const spectators = presence.getSnapshot(id);

      res.json({
        tournament: sanitizePublicTournamentSummary(
          data.tournament,
          liveMatches.filter((m) => m.status === 'in_progress').length,
          spectators.count
        ),
        matches: sanitizedMatches,
        live_matches: liveMatches,
        upcoming_matches: upcomingMatches,
        completed_matches: completedMatches,
        standings,
        spectators,
      });
    })
  );

  // GET /api/public/tournaments/:id/matches/:matchId
  router.get(
    '/tournaments/:id/matches/:matchId',
    asyncHandler(async (req: Request, res: Response) => {
      const tournamentId = uuidSchema.parse(req.params.id);
      const matchId = uuidSchema.parse(req.params.matchId);
      const match = await dataClient.getPublicMatch(tournamentId, matchId);

      if (!match) {
        throw new AppError('Match not found', 404, 'NOT_FOUND');
      }

      res.json(sanitizePublicMatch(match));
    })
  );

  // GET /api/public/tournaments/:id/stream (unauthenticated SSE)
  router.get(
    '/tournaments/:id/stream',
    asyncHandler(async (req: Request, res: Response) => {
      const tournamentId = uuidSchema.parse(req.params.id);
      const isPublic = await dataClient.isTournamentPublic(tournamentId);
      if (!isPublic) {
        throw new AppError('Public tournament not found', 404, 'NOT_FOUND');
      }

      const viewerId = getSafeViewerId(req.query.viewerId);
      const name = sanitizeSpectatorText(req.query.name, 32);
      const unit = sanitizeSpectatorText(req.query.unit, 32);

      const unsubscribe = realtimeBroadcaster.subscribe(
        `public:tournament:${tournamentId}`,
        res
      );
      const unregisterViewer = presence.registerStreamViewer(tournamentId, viewerId, {
        name,
        unit,
      });

      const snapshot = presence.getSnapshot(tournamentId);
      try {
        res.write(
          `event: spectators\ndata: ${JSON.stringify({ ...snapshot, timestamp: Date.now() })}\n\n`
        );
      } catch {
        // client already disconnected
      }

      let cleanedUp = false;
      const cleanup = () => {
        if (cleanedUp) return;
        cleanedUp = true;
        unsubscribe();
        unregisterViewer();
      };

      req.on('close', cleanup);
      res.on('close', cleanup);
    })
  );

  // GET /api/public/matches/:matchId/stream (unauthenticated SSE)
  router.get(
    '/matches/:matchId/stream',
    asyncHandler(async (req: Request, res: Response) => {
      const matchId = uuidSchema.parse(req.params.matchId);
      const matchInfo = await dataClient.isMatchPublic(matchId);
      if (!matchInfo) {
        throw new AppError('Public match not found', 404, 'NOT_FOUND');
      }

      const unsubscribe = realtimeBroadcaster.subscribe(
        `public:match:${matchId}`,
        res
      );

      let cleanedUp = false;
      const cleanup = () => {
        if (cleanedUp) return;
        cleanedUp = true;
        unsubscribe();
      };

      req.on('close', cleanup);
      res.on('close', cleanup);
    })
  );

  // POST /api/public/tournaments/:id/spectators/ping
  router.post(
    '/tournaments/:id/spectators/ping',
    asyncHandler(async (req: Request, res: Response) => {
      const tournamentId = uuidSchema.parse(req.params.id);
      const ipKey = `${req.ip || 'unknown'}:${tournamentId}`;
      if (!presence.allowPing(ipKey)) {
        throw new AppError('Too many presence updates', 429, 'RATE_LIMITED');
      }

      const isPublic = await dataClient.isTournamentPublic(tournamentId);
      if (!isPublic) {
        throw new AppError('Public tournament not found', 404, 'NOT_FOUND');
      }

      const parsed = spectatorPingSchema.parse(req.body ?? {});
      const snapshot = presence.recordPing(tournamentId, parsed.viewerId, {
        name: parsed.name,
        unit: parsed.unit,
      });

      res.json(snapshot);
    })
  );

  // GET /api/public/players/:id/analytics - Rate-limited, zero-PII public player analytics
  router.get(
    '/players/:id/analytics',
    asyncHandler(async (req: Request, res: Response) => {
      const playerId = uuidSchema.parse(req.params.id);
      const ipKey = `analytics:${req.ip || 'unknown'}`;
      if (!presence.allowPing(ipKey)) {
        throw new AppError('Too many requests', 429, 'RATE_LIMITED');
      }

      const tournamentId =
        typeof req.query.tournamentId === 'string' &&
        req.query.tournamentId &&
        req.query.tournamentId !== 'all'
          ? uuidSchema.parse(req.query.tournamentId)
          : undefined;
      const event =
        typeof req.query.event === 'string' &&
        req.query.event &&
        req.query.event !== 'all'
          ? req.query.event.trim().slice(0, 100)
          : undefined;

      const fetcher =
        dataClient.getPublicPlayerAnalytics ?? defaultDataClient.getPublicPlayerAnalytics!;
      const analytics = await fetcher(playerId, { tournamentId, event });
      if (!analytics) {
        throw new AppError('Player not found', 404, 'NOT_FOUND');
      }

      res.json(sanitizePublicPlayerAnalytics(analytics));
    })
  );

  // GET /api/public/leaderboards - Rate-limited, zero-PII public multi-tournament leaderboards
  router.get(
    '/leaderboards',
    asyncHandler(async (req: Request, res: Response) => {
      const ipKey = `leaderboards:${req.ip || 'unknown'}`;
      if (!presence.allowPing(ipKey)) {
        throw new AppError('Too many requests', 429, 'RATE_LIMITED');
      }

      const tournamentId =
        typeof req.query.tournamentId === 'string' &&
        req.query.tournamentId &&
        req.query.tournamentId !== 'all'
          ? uuidSchema.parse(req.query.tournamentId)
          : undefined;
      const sortBy = parseLeaderboardSortBy(req.query.sortBy);

      const fetcher =
        dataClient.getPublicLeaderboards ?? defaultDataClient.getPublicLeaderboards!;
      const data = await fetcher({ tournamentId, sortBy });

      res.json({
        ...data,
        currentParticipantId: null,
      });
    })
  );

  return router;
}

export default createPublicRouter();
