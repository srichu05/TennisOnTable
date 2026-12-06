import { Router, Response } from 'express';
import {
  AuthenticatedRequest,
  attachUserContext,
  requireAuth,
  requireOrganizer,
} from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { prisma } from '../config/database.js';
import { verifyTournamentOwnership } from '../services/tournamentService.js';
import {
  addTeamMemberSchema,
  createTeamSchema,
  updateTeamMemberSchema,
  updateTeamSchema,
  uuidSchema,
} from '../utils/validation.js';

const router = Router();

router.use(requireAuth, attachUserContext);

const participantPublicSelect = {
  id: true,
  user_id: true,
  name: true,
  avatar_url: true,
  skill_level: true,
  preferred_categories: true,
  matches_played: true,
  matches_won: true,
  created_at: true,
  updated_at: true,
};

// GET /api/teams
router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const tournamentId =
      typeof req.query.tournamentId === 'string' && req.query.tournamentId
        ? uuidSchema.parse(req.query.tournamentId)
        : undefined;

    const teams = await prisma.team.findMany({
      where: tournamentId ? { tournament_id: tournamentId } : undefined,
      include: {
        captain: { select: participantPublicSelect },
        members: {
          include: {
            participant: { select: participantPublicSelect },
          },
          orderBy: { position: 'asc' },
        },
        tournament: { select: { id: true, name: true, type: true } },
      },
      orderBy: { name: 'asc' },
    });

    res.json(teams);
  })
);

// GET /api/teams/:id
router.get(
  '/:id',
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);

    const team = await prisma.team.findUnique({
      where: { id },
      include: {
        captain: { select: participantPublicSelect },
        members: {
          include: {
            participant: { select: participantPublicSelect },
          },
          orderBy: { position: 'asc' },
        },
        tournament: { select: { id: true, name: true, type: true } },
      },
    });

    if (!team) {
      throw new AppError('Team not found', 404, 'NOT_FOUND');
    }

    const matches = await prisma.match.findMany({
      where: {
        OR: [{ team1_id: id }, { team2_id: id }],
      },
      include: {
        team1: { select: { id: true, name: true } },
        team2: { select: { id: true, name: true } },
        sets: { orderBy: { set_number: 'asc' } },
      },
      orderBy: { created_at: 'desc' },
    });

    res.json({
      ...team,
      matches,
    });
  })
);

// POST /api/teams - Create team (owner organizer of tournament)
router.post(
  '/',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const parsed = createTeamSchema.parse(req.body);
    await verifyTournamentOwnership(parsed.tournament_id, req.userId!);

    const captain = await prisma.participant.findUnique({
      where: { id: parsed.captain_id },
    });
    if (!captain) {
      throw new AppError('Captain participant not found', 404, 'NOT_FOUND');
    }

    const team = await prisma.$transaction(async (tx) => {
      const created = await tx.team.create({
        data: {
          name: parsed.name,
          tournament_id: parsed.tournament_id,
          captain_id: parsed.captain_id,
        },
      });

      await tx.teamMember.create({
        data: {
          team_id: created.id,
          participant_id: parsed.captain_id,
          position: 1,
          is_substitute: false,
        },
      });

      return created;
    });

    res.status(201).json(team);
  })
);

// PATCH /api/teams/:id
router.patch(
  '/:id',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const parsed = updateTeamSchema.parse(req.body);

    const existing = await prisma.team.findUnique({
      where: { id },
      include: { tournament: true },
    });
    if (!existing) {
      throw new AppError('Team not found', 404, 'NOT_FOUND');
    }
    if (existing.tournament.organizer_id !== req.userId) {
      throw new AppError('Forbidden: Only tournament organizer can update this team', 403, 'FORBIDDEN');
    }

    const updated = await prisma.team.update({
      where: { id },
      data: {
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.captain_id !== undefined ? { captain_id: parsed.captain_id } : {}),
      },
    });

    res.json(updated);
  })
);

// DELETE /api/teams/:id
router.delete(
  '/:id',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = uuidSchema.parse(req.params.id);
    const existing = await prisma.team.findUnique({
      where: { id },
      include: { tournament: true },
    });
    if (!existing) {
      throw new AppError('Team not found', 404, 'NOT_FOUND');
    }
    if (existing.tournament.organizer_id !== req.userId) {
      throw new AppError('Forbidden: Only tournament organizer can delete this team', 403, 'FORBIDDEN');
    }

    await prisma.team.delete({ where: { id } });
    res.json({ success: true });
  })
);

// POST /api/teams/:id/members
router.post(
  '/:id/members',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const teamId = uuidSchema.parse(req.params.id);
    const parsed = addTeamMemberSchema.parse(req.body);

    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: { tournament: true },
    });
    if (!team) {
      throw new AppError('Team not found', 404, 'NOT_FOUND');
    }
    if (team.tournament.organizer_id !== req.userId) {
      throw new AppError('Forbidden: Only tournament organizer can manage team members', 403, 'FORBIDDEN');
    }

    const member = await prisma.teamMember.create({
      data: {
        team_id: teamId,
        participant_id: parsed.participant_id,
        position: parsed.position,
        is_substitute: parsed.is_substitute,
      },
    });

    res.status(201).json(member);
  })
);

// PATCH /api/teams/:id/members/:participantId
router.patch(
  '/:id/members/:participantId',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const teamId = uuidSchema.parse(req.params.id);
    const participantId = uuidSchema.parse(req.params.participantId);
    const parsed = updateTeamMemberSchema.parse(req.body);

    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: { tournament: true },
    });
    if (!team) {
      throw new AppError('Team not found', 404, 'NOT_FOUND');
    }
    if (team.tournament.organizer_id !== req.userId) {
      throw new AppError('Forbidden: Only tournament organizer can manage team members', 403, 'FORBIDDEN');
    }

    const updated = await prisma.teamMember.update({
      where: {
        team_id_participant_id: {
          team_id: teamId,
          participant_id: participantId,
        },
      },
      data: {
        ...(parsed.position !== undefined ? { position: parsed.position } : {}),
        ...(parsed.is_substitute !== undefined ? { is_substitute: parsed.is_substitute } : {}),
      },
    });

    res.json(updated);
  })
);

// DELETE /api/teams/:id/members/:participantId
router.delete(
  '/:id/members/:participantId',
  requireOrganizer,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const teamId = uuidSchema.parse(req.params.id);
    const participantId = uuidSchema.parse(req.params.participantId);

    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: { tournament: true },
    });
    if (!team) {
      throw new AppError('Team not found', 404, 'NOT_FOUND');
    }
    if (team.tournament.organizer_id !== req.userId) {
      throw new AppError('Forbidden: Only tournament organizer can manage team members', 403, 'FORBIDDEN');
    }

    await prisma.teamMember.delete({
      where: {
        team_id_participant_id: {
          team_id: teamId,
          participant_id: participantId,
        },
      },
    });

    res.json({ success: true });
  })
);

export default router;
