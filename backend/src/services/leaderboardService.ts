import { prisma } from '../config/database.js';
import {
  PlayerTitle,
  parseSetsFromJson,
  parseTitlesFromJson,
} from './playerAnalyticsService.js';

export type LeaderboardSortBy =
  | 'wins'
  | 'elo'
  | 'winRate'
  | 'pointDiff'
  | 'deuceWinRate'
  | 'titles';

export interface LeaderboardQueryOptions {
  tournamentId?: string;
  sortBy?: LeaderboardSortBy;
  userId?: string | null;
  isPublic?: boolean;
}

export interface LeaderboardTournamentOption {
  id: string;
  name: string;
  shortName: string;
  tournamentNumber: number | null;
  slug: string | null;
  status: string;
}

export interface LeaderboardRow {
  rank: number;
  id: string;
  name: string;
  wins: number;
  losses: number;
  walkoverWins: number;
  walkoverLosses: number;
  winRate: number;
  points: number;
  pointDiff: number;
  deuceSetsWon: number;
  deuceSetsPlayed: number;
  deuceWinRate: number;
  titlesCount: number;
  titles: PlayerTitle[];
  eloRating: number;
  peakElo: number;
  streak: string;
  avatar: string;
  tournamentsPlayed: Array<{
    tournamentId: string;
    tournamentNumber: number | null;
    shortName: string;
  }>;
  debutTournamentNumber: number | null;
  isDebutInLatest: boolean;
}

function pct(num: number, den: number): number {
  if (den <= 0) return 0;
  return Math.round((num / den) * 1000) / 10;
}

export function parseLeaderboardSortBy(raw: unknown): LeaderboardSortBy {
  switch (raw) {
    case 'elo':
    case 'winRate':
    case 'pointDiff':
    case 'deuceWinRate':
    case 'titles':
    case 'wins':
      return raw;
    default:
      return 'wins';
  }
}

export async function getLeaderboardData(options: LeaderboardQueryOptions = {}) {
  const { tournamentId, sortBy = 'wins', userId = null, isPublic = false } = options;

  const [
    tournaments,
    participants,
    completedMatches,
    upcomingMatches,
    liveMatches,
    currentUserParticipant,
  ] = await Promise.all([
    prisma.tournament.findMany({
      where: isPublic ? { is_public_spectator_enabled: true } : undefined,
      orderBy: [
        { start_date: 'asc' },
        { tournamentNumber: 'asc' },
        { created_at: 'asc' },
      ],
      select: {
        id: true,
        name: true,
        shortName: true,
        tournamentNumber: true,
        slug: true,
        status: true,
        start_date: true,
      },
    }),
    prisma.participant.findMany({
      select: {
        id: true,
        name: true,
        eloRating: true,
        peakElo: true,
        titlesJson: true,
        tournament_registrations: {
          select: {
            tournament_id: true,
            tournament: {
              select: {
                id: true,
                name: true,
                shortName: true,
                tournamentNumber: true,
                start_date: true,
                is_public_spectator_enabled: true,
              },
            },
          },
        },
      },
      orderBy: [{ eloRating: 'desc' }, { matches_won: 'desc' }, { name: 'asc' }],
    }),
    prisma.match.findMany({
      where: {
        status: 'completed',
        ...(tournamentId ? { tournament_id: tournamentId } : {}),
        ...(isPublic ? { tournament: { is_public_spectator_enabled: true } } : {}),
      },
      include: {
        tournament: {
          select: {
            id: true,
            name: true,
            shortName: true,
            tournamentNumber: true,
            start_date: true,
          },
        },
        player1: { select: { id: true, name: true } },
        player2: { select: { id: true, name: true } },
        participants: {
          include: {
            participant: { select: { id: true, name: true } },
          },
          orderBy: [{ side: 'asc' }, { position: 'asc' }],
        },
        sets: { orderBy: { set_number: 'asc' } },
      },
      orderBy: [
        { playedAt: 'desc' },
        { end_time: 'desc' },
        { matchIndex: 'desc' },
        { match_order: 'desc' },
      ],
    }),
    prisma.match.findMany({
      where: {
        status: 'scheduled',
        ...(tournamentId ? { tournament_id: tournamentId } : {}),
        ...(isPublic ? { tournament: { is_public_spectator_enabled: true } } : {}),
      },
      include: {
        tournament: {
          select: { id: true, name: true, shortName: true, tournamentNumber: true },
        },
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
        ...(isPublic ? { tournament: { is_public_spectator_enabled: true } } : {}),
      },
      include: {
        tournament: {
          select: { id: true, name: true, shortName: true, tournamentNumber: true },
        },
        player1: { select: { id: true, name: true } },
        player2: { select: { id: true, name: true } },
        sets: { orderBy: { set_number: 'asc' } },
      },
      orderBy: { actual_start_time: 'desc' },
    }),
    userId && !isPublic
      ? prisma.participant.findFirst({
          where: { OR: [{ user_id: userId }, { clerkUserId: userId }] },
          select: { id: true, name: true },
        })
      : Promise.resolve(null),
  ]);

  const tournamentsById = new Map(tournaments.map((t) => [t.id, t]));
  const participantById = new Map(participants.map((p) => [p.id, p]));
  const latestTournamentNumber = tournaments.reduce<number | null>(
    (max, t) =>
      t.tournamentNumber !== null && (max === null || t.tournamentNumber > max)
        ? t.tournamentNumber
        : max,
    null
  );

  const statsMap = new Map<
    string,
    {
      id: string;
      name: string;
      eloRating: number;
      peakElo: number;
      wins: number;
      losses: number;
      walkoverWins: number;
      walkoverLosses: number;
      pointsFor: number;
      pointsAgainst: number;
      deuceSetsWon: number;
      deuceSetsPlayed: number;
      titles: PlayerTitle[];
      results: ('W' | 'L')[];
      tournamentIds: Set<string>;
    }
  >();

  const ensureEntry = (id: string, name: string) => {
    if (!statsMap.has(id)) {
      const p = participantById.get(id);
      const regIds = new Set<string>(
        (p?.tournament_registrations ?? [])
          .filter((r) => !isPublic || r.tournament.is_public_spectator_enabled)
          .map((r) => r.tournament_id)
      );
      const allTitles = parseTitlesFromJson(p?.titlesJson);
      const filteredTitles = tournamentId
        ? allTitles.filter((t) => t.tournamentId === tournamentId)
        : allTitles;
      const championAndRu = filteredTitles.filter(
        (t) => t.placement === 'CHAMPION' || t.placement === 'RUNNER_UP'
      );

      statsMap.set(id, {
        id,
        name: p?.name ?? name,
        eloRating: p?.eloRating ?? 1200,
        peakElo: p?.peakElo ?? 1200,
        wins: 0,
        losses: 0,
        walkoverWins: 0,
        walkoverLosses: 0,
        pointsFor: 0,
        pointsAgainst: 0,
        deuceSetsWon: 0,
        deuceSetsPlayed: 0,
        titles: championAndRu,
        results: [],
        tournamentIds: regIds,
      });
    }
    return statsMap.get(id)!;
  };

  if (tournamentId) {
    for (const p of participants) {
      const inTournament = p.tournament_registrations.some(
        (r) => r.tournament_id === tournamentId
      );
      if (inTournament) {
        ensureEntry(p.id, p.name);
      }
    }
  } else {
    for (const p of participants) {
      ensureEntry(p.id, p.name);
    }
  }

  for (const m of completedMatches) {
    let side1: Array<{ id: string; name: string }> = [];
    let side2: Array<{ id: string; name: string }> = [];

    if (m.participants.length > 0) {
      side1 = m.participants
        .filter((mp) => mp.side === 1)
        .map((mp) => ({ id: mp.participant.id, name: mp.participant.name }));
      side2 = m.participants
        .filter((mp) => mp.side === 2)
        .map((mp) => ({ id: mp.participant.id, name: mp.participant.name }));
    } else if (m.player1 && m.player2) {
      side1 = [{ id: m.player1.id, name: m.player1.name }];
      side2 = [{ id: m.player2.id, name: m.player2.name }];
    }

    if (side1.length === 0 || side2.length === 0) continue;

    const side1Won = m.winner_id === 'player1';
    const side2Won = m.winner_id === 'player2';
    if (!side1Won && !side2Won) continue;

    const sets = m.isWalkover
      ? []
      : m.sets.length > 0
        ? m.sets.map((s) => [s.player1_score, s.player2_score] as [number, number])
        : parseSetsFromJson(m.setsJson);

    let s1Pts = 0;
    let s2Pts = 0;
    let s1DeuceW = 0;
    let s2DeuceW = 0;
    let deuceCount = 0;

    if (!m.isWalkover) {
      for (const [p1, p2] of sets) {
        s1Pts += p1;
        s2Pts += p2;
        if (p1 >= 10 && p2 >= 10) {
          deuceCount += 1;
          if (p1 > p2) s1DeuceW += 1;
          else if (p2 > p1) s2DeuceW += 1;
        }
      }
    }

    for (const player of side1) {
      const entry = ensureEntry(player.id, player.name);
      entry.tournamentIds.add(m.tournament_id);
      if (side1Won) {
        entry.wins += 1;
        if (m.isWalkover) entry.walkoverWins += 1;
        entry.results.push('W');
      } else {
        entry.losses += 1;
        if (m.isWalkover) entry.walkoverLosses += 1;
        entry.results.push('L');
      }
      entry.pointsFor += s1Pts;
      entry.pointsAgainst += s2Pts;
      entry.deuceSetsPlayed += deuceCount;
      entry.deuceSetsWon += s1DeuceW;
    }

    for (const player of side2) {
      const entry = ensureEntry(player.id, player.name);
      entry.tournamentIds.add(m.tournament_id);
      if (side2Won) {
        entry.wins += 1;
        if (m.isWalkover) entry.walkoverWins += 1;
        entry.results.push('W');
      } else {
        entry.losses += 1;
        if (m.isWalkover) entry.walkoverLosses += 1;
        entry.results.push('L');
      }
      entry.pointsFor += s2Pts;
      entry.pointsAgainst += s1Pts;
      entry.deuceSetsPlayed += deuceCount;
      entry.deuceSetsWon += s2DeuceW;
    }
  }

  const enrichedRows: Omit<LeaderboardRow, 'rank'>[] = Array.from(statsMap.values()).map(
    (row) => {
      const total = row.wins + row.losses;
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

      const tournamentsPlayed = Array.from(row.tournamentIds)
        .map((tid) => tournamentsById.get(tid))
        .filter((t): t is NonNullable<typeof t> => Boolean(t))
        .sort(
          (a, b) =>
            a.start_date.getTime() - b.start_date.getTime() ||
            (a.tournamentNumber ?? 999) - (b.tournamentNumber ?? 999)
        )
        .map((t) => ({
          tournamentId: t.id,
          tournamentNumber: t.tournamentNumber ?? null,
          shortName: t.shortName ?? t.name,
        }));

      const debutTournamentNumber = tournamentsPlayed[0]?.tournamentNumber ?? null;
      const isDebutInLatest =
        tournaments.length > 1 &&
        latestTournamentNumber !== null &&
        tournamentsPlayed.length === 1 &&
        debutTournamentNumber === latestTournamentNumber;

      const championCount = row.titles.filter((t) => t.placement === 'CHAMPION').length;

      return {
        id: row.id,
        name: row.name,
        wins: row.wins,
        losses: row.losses,
        walkoverWins: row.walkoverWins,
        walkoverLosses: row.walkoverLosses,
        winRate: pct(row.wins, total),
        points: row.wins * 3,
        pointDiff: row.pointsFor - row.pointsAgainst,
        deuceSetsWon: row.deuceSetsWon,
        deuceSetsPlayed: row.deuceSetsPlayed,
        deuceWinRate: pct(row.deuceSetsWon, row.deuceSetsPlayed),
        titlesCount: championCount,
        titles: row.titles,
        eloRating: row.eloRating,
        peakElo: row.peakElo,
        streak: streakType ? `${streakType}${streakCount}` : '-',
        avatar: initials || 'P',
        tournamentsPlayed,
        debutTournamentNumber,
        isDebutInLatest,
      };
    }
  );

  enrichedRows.sort((a, b) => {
    const aPlayed = a.wins + a.losses;
    const bPlayed = b.wins + b.losses;
    if ((aPlayed > 0) !== (bPlayed > 0)) return bPlayed > 0 ? 1 : -1;

    switch (sortBy) {
      case 'elo':
        return b.eloRating - a.eloRating || b.wins - a.wins || a.name.localeCompare(b.name);
      case 'winRate':
        return (
          b.winRate - a.winRate ||
          b.wins - a.wins ||
          b.pointDiff - a.pointDiff ||
          a.name.localeCompare(b.name)
        );
      case 'pointDiff':
        return b.pointDiff - a.pointDiff || b.wins - a.wins || a.name.localeCompare(b.name);
      case 'deuceWinRate':
        return (
          b.deuceWinRate - a.deuceWinRate ||
          b.deuceSetsWon - a.deuceSetsWon ||
          b.eloRating - a.eloRating ||
          a.name.localeCompare(b.name)
        );
      case 'titles':
        return (
          b.titlesCount - a.titlesCount ||
          b.titles.length - a.titles.length ||
          b.eloRating - a.eloRating ||
          a.name.localeCompare(b.name)
        );
      case 'wins':
      default:
        return (
          b.wins - a.wins ||
          a.losses - b.losses ||
          b.eloRating - a.eloRating ||
          a.name.localeCompare(b.name)
        );
    }
  });

  const leaderboardRows: LeaderboardRow[] = enrichedRows.map((row, idx) => ({
    rank: idx + 1,
    ...row,
  }));

  const formatSideLabel = (m: (typeof completedMatches)[number], side: 1 | 2): string => {
    const members = m.participants.filter((mp) => mp.side === side);
    if (members.length > 0) {
      return members.map((mp) => mp.participant.name).join(' / ');
    }
    return side === 1 ? m.player1?.name || 'Player 1' : m.player2?.name || 'Player 2';
  };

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
      tournament: m.tournament.shortName ?? m.tournament.name,
      tournamentNumber: m.tournament.tournamentNumber ?? null,
    };
  });

  const formattedRecent = completedMatches.slice(0, 10).map((m) => {
    const p1Sets = m.sets.filter((s) => s.winner_id === 'player1').length;
    const p2Sets = m.sets.filter((s) => s.winner_id === 'player2').length;
    const side1Label = formatSideLabel(m, 1);
    const side2Label = formatSideLabel(m, 2);
    const isUserOnSide2 = currentUserParticipant
      ? m.participants.some(
          (mp) => mp.side === 2 && mp.participantId === currentUserParticipant.id
        ) || m.player2_id === currentUserParticipant.id
      : false;
    const userWon = isUserOnSide2 ? m.winner_id === 'player2' : m.winner_id === 'player1';
    const matchDate = m.playedAt ?? m.end_time;
    return {
      id: m.id,
      player1: side1Label,
      player2: side2Label,
      opponent: isUserOnSide2 ? side1Label : side2Label,
      result: currentUserParticipant
        ? userWon
          ? 'Win'
          : 'Loss'
        : m.winner_id === 'player1'
          ? `${side1Label} Won`
          : `${side2Label} Won`,
      score: m.isWalkover ? 'W/O' : `${p1Sets}-${p2Sets}`,
      isWalkover: m.isWalkover,
      date: matchDate ? matchDate.toISOString().split('T')[0] : '',
      tournament: m.tournament.shortName ?? m.tournament.name,
      tournamentNumber: m.tournament.tournamentNumber ?? null,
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
    tournament: m.tournament.shortName ?? m.tournament.name,
    tournamentNumber: m.tournament.tournamentNumber ?? null,
    time: m.scheduled_time ? m.scheduled_time.toISOString() : 'TBD',
    court: m.court || 'TBD',
  }));

  return {
    tournaments: tournaments.map((t) => ({
      id: t.id,
      name: t.name,
      shortName: t.shortName ?? t.name,
      tournamentNumber: t.tournamentNumber ?? null,
      slug: t.slug ?? null,
      status: t.status,
    })),
    sortBy,
    latestTournamentNumber,
    leaderboard: leaderboardRows,
    liveMatches: formattedLive,
    upcomingMatches: formattedUpcoming,
    recentResults: formattedRecent,
    currentParticipantId: currentUserParticipant?.id ?? null,
  };
}
