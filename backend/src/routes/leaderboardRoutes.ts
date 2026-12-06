import { Router, Response } from 'express';
import { AuthenticatedRequest, attachUserContext, requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { prisma } from '../config/database.js';
import { serializeTournament } from '../services/tournamentService.js';
import { uuidSchema } from '../utils/validation.js';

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

    const userId = req.userId!;

    const [tournaments, participants, completedMatches, upcomingMatches, liveMatches, currentUserParticipant] =
      await Promise.all([
        prisma.tournament.findMany({
          orderBy: { created_at: 'desc' },
          select: { id: true, name: true, status: true },
        }),
        prisma.participant.findMany({
          orderBy: [{ matches_won: 'desc' }, { matches_played: 'asc' }],
        }),
        prisma.match.findMany({
          where: {
            status: 'completed',
            ...(tournamentId ? { tournament_id: tournamentId } : {}),
          },
          include: {
            tournament: { select: { id: true, name: true } },
            player1: { select: { id: true, name: true } },
            player2: { select: { id: true, name: true } },
            sets: { orderBy: { set_number: 'asc' } },
          },
          orderBy: { end_time: 'desc' },
        }),
        prisma.match.findMany({
          where: {
            status: 'scheduled',
            ...(tournamentId ? { tournament_id: tournamentId } : {}),
          },
          include: {
            tournament: { select: { id: true, name: true } },
            player1: { select: { id: true, name: true } },
            player2: { select: { id: true, name: true } },
          },
          orderBy: { scheduled_time: 'asc' },
          take: 10,
        }),
        prisma.match.findMany({
          where: {
            status: 'in_progress',
            ...(tournamentId ? { tournament_id: tournamentId } : {}),
          },
          include: {
            tournament: { select: { id: true, name: true } },
            player1: { select: { id: true, name: true } },
            player2: { select: { id: true, name: true } },
            sets: { orderBy: { set_number: 'asc' } },
          },
          orderBy: { actual_start_time: 'desc' },
        }),
        prisma.participant.findFirst({
          where: { user_id: userId },
          select: { id: true, name: true },
        }),
      ]);

    // If filtered by tournament, compute rankings from that tournament's matches/registrations
    let leaderboardRows;
    if (tournamentId) {
      const registrations = await prisma.tournamentParticipant.findMany({
        where: { tournament_id: tournamentId },
        include: { participant: true },
      });

      const statsMap = new Map<
        string,
        { id: string; name: string; wins: number; losses: number; results: ('W' | 'L')[] }
      >();

      for (const reg of registrations) {
        statsMap.set(reg.participant.id, {
          id: reg.participant.id,
          name: reg.participant.name,
          wins: 0,
          losses: 0,
          results: [],
        });
      }

      for (const m of completedMatches) {
        if (!m.player1 || !m.player2) continue;
        if (!statsMap.has(m.player1.id)) {
          statsMap.set(m.player1.id, {
            id: m.player1.id,
            name: m.player1.name,
            wins: 0,
            losses: 0,
            results: [],
          });
        }
        if (!statsMap.has(m.player2.id)) {
          statsMap.set(m.player2.id, {
            id: m.player2.id,
            name: m.player2.name,
            wins: 0,
            losses: 0,
            results: [],
          });
        }
        const p1 = statsMap.get(m.player1.id)!;
        const p2 = statsMap.get(m.player2.id)!;

        if (m.winner_id === 'player1') {
          p1.wins += 1;
          p1.results.push('W');
          p2.losses += 1;
          p2.results.push('L');
        } else if (m.winner_id === 'player2') {
          p2.wins += 1;
          p2.results.push('W');
          p1.losses += 1;
          p1.results.push('L');
        }
      }

      leaderboardRows = Array.from(statsMap.values())
        .sort((a, b) => b.wins - a.wins || a.losses - b.losses)
        .map((row, idx) => {
          const initials = row.name
            .split(' ')
            .map((part) => part[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
          const streakType = row.results[0];
          let streakCount = 0;
          for (const r of row.results) {
            if (r === streakType) streakCount++;
            else break;
          }
          return {
            rank: idx + 1,
            id: row.id,
            name: row.name,
            wins: row.wins,
            losses: row.losses,
            points: row.wins * 3,
            streak: streakType ? `${streakType}${streakCount}` : '-',
            avatar: initials || 'P',
          };
        });
    } else {
      leaderboardRows = participants.map((p, idx) => {
        const losses = Math.max(0, p.matches_played - p.matches_won);
        const initials = p.name
          .split(' ')
          .map((part) => part[0])
          .join('')
          .toUpperCase()
          .slice(0, 2);

        return {
          rank: idx + 1,
          id: p.id,
          name: p.name,
          wins: p.matches_won,
          losses,
          points: p.matches_won * 3,
          streak: p.matches_won > 0 ? `W${Math.min(p.matches_won, 5)}` : '-',
          avatar: initials || 'P',
        };
      });
    }

    const formattedLive = liveMatches.map((m) => {
      const p1Sets = m.sets.filter((s) => s.winner_id === 'player1').length;
      const p2Sets = m.sets.filter((s) => s.winner_id === 'player2').length;
      const activeSet = m.sets.find((s) => !s.winner_id);
      return {
        id: m.id,
        player1: m.player1?.name || 'Player 1',
        player2: m.player2?.name || 'Player 2',
        score: `${p1Sets}-${p2Sets}`,
        currentSet: activeSet ? `${activeSet.player1_score}-${activeSet.player2_score}` : '0-0',
        tournament: m.tournament.name,
      };
    });

    const formattedRecent = completedMatches.slice(0, 10).map((m) => {
      const p1Sets = m.sets.filter((s) => s.winner_id === 'player1').length;
      const p2Sets = m.sets.filter((s) => s.winner_id === 'player2').length;
      const isUserP2 = currentUserParticipant && m.player2_id === currentUserParticipant.id;
      const userWon = isUserP2 ? m.winner_id === 'player2' : m.winner_id === 'player1';
      return {
        id: m.id,
        player1: m.player1?.name || 'Player 1',
        player2: m.player2?.name || 'Player 2',
        opponent: isUserP2 ? m.player1?.name || 'Player 1' : m.player2?.name || 'Player 2',
        result: currentUserParticipant
          ? userWon
            ? 'Win'
            : 'Loss'
          : m.winner_id === 'player1'
            ? `${m.player1?.name || 'P1'} Won`
            : `${m.player2?.name || 'P2'} Won`,
        score: `${p1Sets}-${p2Sets}`,
        date: m.end_time ? m.end_time.toISOString().split('T')[0] : '',
        tournament: m.tournament.name,
      };
    });

    const formattedUpcoming = upcomingMatches.map((m) => ({
      id: m.id,
      player1: m.player1?.name || 'TBD',
      player2: m.player2?.name || 'TBD',
      opponent:
        currentUserParticipant && m.player1_id === currentUserParticipant.id
          ? m.player2?.name || 'TBD'
          : m.player1?.name || m.player2?.name || 'TBD',
      tournament: m.tournament.name,
      time: m.scheduled_time ? m.scheduled_time.toISOString() : 'TBD',
      court: m.court || 'TBD',
    }));

    res.json({
      tournaments: tournaments.map((t) => ({ id: t.id, name: t.name, status: t.status })),
      leaderboard: leaderboardRows,
      liveMatches: formattedLive,
      upcomingMatches: formattedUpcoming,
      recentResults: formattedRecent,
      currentParticipantId: currentUserParticipant?.id ?? null,
    });
  })
);

export default router;
