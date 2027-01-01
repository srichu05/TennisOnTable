import { Router, Response } from 'express';
import {
  AuthenticatedRequest,
  attachUserContext,
  requireAuth,
  requireOrganizer,
  requireParticipant,
} from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { prisma } from '../config/database.js';
import {
  createTournamentWithActivity,
  generateTournamentFixtures,
  registerCurrentUserInTournament,
  registerParticipantInTournament,
  serializeTournament,
  updateTournamentRegistrationStatus,
  unregisterParticipantFromTournament,
  verifyTournamentOwnership,
} from '../services/tournamentService.js';
import { broadcastTournamentUpdate } from '../services/realtimeService.js';
import {
  createTournamentSchema,
  registerParticipantSchema,
  selfRegisterParticipantSchema,
  updateTournamentSchema,
  updateRegistrationStatusSchema,
  uuidSchema,
} from '../utils/validation.js';

const router = Router();

router.use(requireAuth, attachUserContext);

// GET /api/tournaments - List all tournaments
router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const tournaments = await prisma.tournament.findMany({
      where:
        req.userRole === 'organizer'
          ? { organizer_id: req.userId! }
          : { status: { in: ['active', 'completed'] } },
      orderBy: { created_at: 'desc' },
    });
    res.json(tournaments.map(serializeTournament));
  })
);

// GET /api/tournaments/:id - Get single tournament
router.get(
  '/:id',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const tournament = await prisma.tournament.findUnique({ where: { id } });

    if (!tournament) {
      throw new AppError('Tournament not found', 404, 'NOT_FOUND');
    }

    res.json(serializeTournament(tournament));
  })
);

// GET /api/tournaments/:id/details - Tournament + participants (PII-safe) + matches + standings
router.get(
  '/:id/details',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const userId = req.userId!;
    const isOrganizer = req.userRole === 'organizer';

    const tournament = await prisma.tournament.findUnique({ where: { id } });
    if (!tournament) {
      throw new AppError('Tournament not found', 404, 'NOT_FOUND');
    }

    const canViewPii = isOrganizer && tournament.organizer_id === userId;

    const [tournamentParticipants, matches, teams] = await Promise.all([
      prisma.tournamentParticipant.findMany({
        where: { tournament_id: id },
        include: { participant: true },
        orderBy: [{ seed_number: 'asc' }, { registration_date: 'asc' }],
      }),
      prisma.match.findMany({
        where: { tournament_id: id },
        include: {
          player1: { select: { id: true, name: true, avatar_url: true } },
          player2: { select: { id: true, name: true, avatar_url: true } },
          team1: { select: { id: true, name: true } },
          team2: { select: { id: true, name: true } },
          sets: { orderBy: { set_number: 'asc' } },
        },
        orderBy: [{ round: 'asc' }, { match_order: 'asc' }],
      }),
      prisma.team.findMany({
        where: { tournament_id: id },
        include: {
          captain: { select: { id: true, name: true, avatar_url: true } },
          members: {
            include: {
              participant: { select: { id: true, name: true, avatar_url: true, skill_level: true } },
            },
            orderBy: { position: 'asc' },
          },
        },
      }),
    ]);

    const participants = tournamentParticipants.map((tp) => {
      const p = tp.participant;
      return {
        id: p.id,
        user_id: p.user_id,
        name: p.name,
        email: canViewPii || p.user_id === userId ? p.email : null,
        phone: canViewPii || p.user_id === userId ? p.phone : null,
        avatar_url: p.avatar_url,
        skill_level: p.skill_level,
        preferred_categories: p.preferred_categories,
        matches_played: p.matches_played,
        matches_won: p.matches_won,
        created_at: p.created_at,
        updated_at: p.updated_at,
        registrationStatus: tp.status,
        seedNumber: tp.seed_number,
        registration_date: tp.registration_date,
      };
    });

    res.json({
      ...serializeTournament(tournament),
      participants,
      matches,
      teams,
    });
  })
);

// POST /api/tournaments - Create tournament (organizer only)
router.post(
  '/',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const parsed = createTournamentSchema.parse(req.body);
    const created = await createTournamentWithActivity(req.userId!, parsed);
    broadcastTournamentUpdate(created.id, 'tournament_created', created);
    res.status(201).json(created);
  })
);

// POST /api/tournaments/:id/register - Self-register the authenticated participant
router.post(
  '/:id/register',
  requireParticipant,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const { name } = selfRegisterParticipantSchema.parse(req.body);
    const registration = await registerCurrentUserInTournament(id, req.userId!, name);

    broadcastTournamentUpdate(id, 'participant_registered', registration);
    res.status(201).json(registration);
  })
);

// PATCH /api/tournaments/:id - Update tournament (owner organizer only)
router.patch(
  '/:id',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const existing = await verifyTournamentOwnership(id, req.userId!);
    const parsed = updateTournamentSchema.parse(req.body);

    const nextStartDate = parsed.start_date
      ? new Date(parsed.start_date)
      : existing.start_date;
    const nextEndDate = parsed.end_date ? new Date(parsed.end_date) : existing.end_date;

    if (nextEndDate < nextStartDate) {
      throw new AppError('End date must be on or after start date', 400, 'INVALID_DATES');
    }
    if (
      parsed.max_participants !== undefined &&
      parsed.max_participants < existing.current_participants
    ) {
      throw new AppError(
        'Registration capacity cannot be lower than the current participant count',
        400,
        'CAPACITY_BELOW_REGISTRATIONS'
      );
    }

    const updated = await prisma.tournament.update({
      where: { id },
      data: {
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.type !== undefined ? { type: parsed.type } : {}),
        ...(parsed.status !== undefined ? { status: parsed.status } : {}),
        ...(parsed.points_per_set !== undefined
          ? { points_per_set: parsed.points_per_set }
          : {}),
        ...(parsed.number_of_sets !== undefined
          ? { number_of_sets: parsed.number_of_sets }
          : {}),
        ...(parsed.max_participants !== undefined
          ? { max_participants: parsed.max_participants }
          : {}),
        ...(parsed.start_date !== undefined ? { start_date: nextStartDate } : {}),
        ...(parsed.end_date !== undefined ? { end_date: nextEndDate } : {}),
        ...(parsed.stream_url !== undefined ? { stream_url: parsed.stream_url } : {}),
        ...(parsed.stream_title !== undefined ? { stream_title: parsed.stream_title } : {}),
        ...(parsed.is_public_spectator_enabled !== undefined
          ? { is_public_spectator_enabled: parsed.is_public_spectator_enabled }
          : {}),
      },
    });

    const serialized = serializeTournament(updated);
    broadcastTournamentUpdate(id, 'tournament_updated', serialized);
    res.json(serialized);
  })
);

// DELETE /api/tournaments/:id - Delete tournament (owner organizer only)
router.delete(
  '/:id',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const tournament = await verifyTournamentOwnership(id, req.userId!);
    if (tournament.status === 'completed') {
      throw new AppError(
        'Completed tournaments are archived and cannot be deleted',
        409,
        'TOURNAMENT_ARCHIVED'
      );
    }

    await prisma.tournament.delete({ where: { id } });
    broadcastTournamentUpdate(id, 'tournament_deleted');
    res.json({ success: true });
  })
);

// POST /api/tournaments/:id/participants - Register participant (owner organizer only)
router.post(
  '/:id/participants',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const parsed = registerParticipantSchema.parse(req.body);

    const registration = await registerParticipantInTournament(
      id,
      req.userId!,
      parsed.participant_id,
      parsed.seed_number
    );

    broadcastTournamentUpdate(id, 'participant_registered', registration);
    res.status(201).json(registration);
  })
);

// PATCH /api/tournaments/:id/participants/:participantId - Confirm or withdraw a registration
router.patch(
  '/:id/participants/:participantId',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const participantId = uuidSchema.parse(req.params.participantId);
    const { status } = updateRegistrationStatusSchema.parse(req.body);

    const registration = await updateTournamentRegistrationStatus(
      id,
      req.userId!,
      participantId,
      status
    );
    broadcastTournamentUpdate(id, 'registration_status_updated', registration);
    res.json(registration);
  })
);

// DELETE /api/tournaments/:id/participants/:participantId - Unregister participant
router.delete(
  '/:id/participants/:participantId',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const participantId = uuidSchema.parse(req.params.participantId);

    await unregisterParticipantFromTournament(id, req.userId!, participantId);
    broadcastTournamentUpdate(id, 'participant_unregistered', { participantId });
    res.json({ success: true });
  })
);

// POST /api/tournaments/:id/fixtures/generate - Generate bracket matches
router.post(
  '/:id/fixtures/generate',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const matches = await generateTournamentFixtures(id, req.userId!);
    broadcastTournamentUpdate(id, 'fixtures_generated', { count: matches.length });
    res.status(201).json(matches);
  })
);

export default router;
