import { Prisma, PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../config/database.js';

export type TitlePlacement =
  | 'CHAMPION'
  | 'RUNNER_UP'
  | 'SECOND_RUNNER_UP'
  | 'SEMI_FINALIST';

export interface PlayerTitle {
  tournamentId?: string;
  tournamentNumber?: number;
  tournamentShortName?: string;
  tournamentName: string;
  event: string;
  placement: TitlePlacement;
  partnerName?: string;
}

export interface TournamentMeta {
  tournamentId: string;
  tournamentNumber: number | null;
  slug: string | null;
  name: string;
  shortName: string;
  startDate: string;
}

export interface TournamentPlayedSummary extends TournamentMeta {
  events: string[];
}

export interface TournamentPerformanceSummary {
  tournamentId: string;
  tournamentNumber: number | null;
  shortName: string;
  played: number;
  wins: number;
  losses: number;
  walkoverWins: number;
  walkoverLosses: number;
  winRate: number;
  setsWon: number;
  setsLost: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  eloStart: number | null;
  eloEnd: number | null;
  eloNetDelta: number;
  titles: PlayerTitle[];
}

export interface AnalyticsParticipantRecord {
  id: string;
  name: string;
  aliases?: string[];
  flat: string | null;
  ageCategories: string[];
  skillTier: string | null;
  eloRating: number;
  peakElo: number;
  rallyBestShots: number | null;
  titlesJson: unknown;
  email?: string | null;
  clerkUserId?: string | null;
  user_id?: string | null;
}

export interface AnalyticsMatchSidePlayer {
  id: string;
  name: string;
}

export interface AnalyticsMatchInput {
  id: string;
  tournamentId: string;
  tournamentNumber: number | null;
  tournamentSlug: string | null;
  tournamentShortName: string;
  tournamentStartDate: Date;
  tournamentName: string;
  matchIndex: number | null;
  matchOrder: number;
  event: string;
  format: string;
  stage: string;
  playedAt: Date;
  side1: AnalyticsMatchSidePlayer[];
  side2: AnalyticsMatchSidePlayer[];
  sets: [number, number][];
  winnerSide: 1 | 2;
  isWalkover: boolean;
  ratingDeltaByParticipant?: Map<
    string,
    { ratingBefore: number; ratingAfter: number; delta: number }
  >;
}

export interface PlayerAnalyticsFilters {
  tournamentId?: string;
  event?: string;
}

export interface EloHistoryComputationResult {
  snapshots: Array<{
    participantId: string;
    tournamentId: string;
    matchId: string;
    eventName: string;
    ratingBefore: number;
    ratingAfter: number;
    delta: number;
    playedAt: Date;
  }>;
  ratings: Map<string, { eloRating: number; peakElo: number }>;
  stats: Map<string, { played: number; wins: number }>;
}

export interface StageSplitBucket {
  played: number;
  wins: number;
  losses: number;
  winRate: number;
  setsWon: number;
  setsLost: number;
  setWinRate: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
}

export interface HeadToHeadRow {
  opponentId: string;
  opponentName: string;
  played: number;
  wins: number;
  losses: number;
  winRate: number;
  setsWon: number;
  setsLost: number;
  pointDiff: number;
  lastPlayed: string;
}

export interface PartnerSynergyRow {
  partnerId: string;
  partnerName: string;
  events: string[];
  played: number;
  wins: number;
  losses: number;
  winRate: number;
  setsWon: number;
  setsLost: number;
  pointDiff: number;
}

export interface PlayerAnalyticsResponse {
  profile: {
    id: string;
    name: string;
    flat: string | null;
    ageCategories: string[];
    skillTier: string | null;
    eloRating: number;
    peakElo: number;
    rallyBestShots: number | null;
    titles: PlayerTitle[];
    isCurrentUser: boolean;
    email?: string | null;
  };
  tournamentsPlayed: TournamentPlayedSummary[];
  tournamentSummaries: TournamentPerformanceSummary[];
  availableEvents: string[];
  availableTournaments: Array<{ id: string; name: string; shortName: string; tournamentNumber: number | null }>;
  overview: {
    matchesPlayed: number;
    wins: number;
    losses: number;
    walkoverWins: number;
    walkoverLosses: number;
    winRate: number;
    setsWon: number;
    setsLost: number;
    setWinRate: number;
    pointsFor: number;
    pointsAgainst: number;
    pointDiff: number;
    pointWinRate: number;
    avgPointMarginPerSet: number;
    currentStreak: { type: 'W' | 'L'; count: number };
    longestWinStreak: number;
    recentForm: Array<{
      matchId: string;
      result: 'W' | 'L';
      opponentLabel: string;
      event: string;
      scoreline: string;
      tournamentNumber: number | null;
      isWalkover: boolean;
    }>;
  };
  eloProgression: Array<{
    matchIndex: number;
    matchId: string;
    date: string;
    tournamentId: string;
    tournamentNumber: number | null;
    tournamentShortName: string;
    event: string;
    stage: string;
    opponentLabel: string;
    result: 'W' | 'L';
    ratingBefore: number;
    ratingAfter: number;
    delta: number;
  }>;
  categoryBreakdown: Array<{
    event: string;
    format: string;
    played: number;
    wins: number;
    losses: number;
    winRate: number;
    setsWon: number;
    setsLost: number;
    pointsFor: number;
    pointsAgainst: number;
    pointDiff: number;
  }>;
  stageSplit: {
    group: StageSplitBucket;
    knockout: StageSplitBucket;
  };
  clutchMetrics: {
    deuceSetsPlayed: number;
    deuceSetsWon: number;
    deuceWinRate: number;
    decidingSetsPlayed: number;
    decidingSetsWon: number;
    decidingSetWinRate: number;
    comebackWins: number;
    trailedAfterSet1Count: number;
    comebackRate: number;
    straightSetWins: number;
    closeMatchesRecord: { wins: number; losses: number; record: string };
  };
  headToHead: {
    opponents: HeadToHeadRow[];
    toughestOpponent: HeadToHeadRow | null;
    bestMatchup: HeadToHeadRow | null;
  };
  partnerSynergy: PartnerSynergyRow[];
  matchHistory: Array<{
    matchId: string;
    date: string;
    tournamentId: string;
    tournamentNumber: number | null;
    tournamentShortName: string;
    tournamentName: string;
    event: string;
    format: string;
    stage: string;
    stageGroup: 'group' | 'knockout';
    partnerName?: string;
    partnerId?: string;
    opponentNames: string[];
    opponentIds: string[];
    result: 'W' | 'L';
    setsWon: number;
    setsLost: number;
    sets: [number, number][];
    isWalkover: boolean;
    eloDelta: number | null;
  }>;
}

const INITIAL_ELO = 1200;
const SINGLES_K = 32;
const DOUBLES_K = 24;

function pct(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function toIsoDate(value: Date): string {
  return value.toISOString().split('T')[0];
}

function isPlaceholderEmail(email: string | null | undefined): boolean {
  if (!email) return true;
  return email.trim().toLowerCase().endsWith('@placeholder.tennisontable.local');
}

export function mergeParticipantMetadata(
  existing: {
    name: string;
    aliases?: string[];
    age: number | null;
    flat: string | null;
    email: string | null;
    ageCategories: string[];
    skillTier: string | null;
    registeredEvents: string[];
    rallyBestShots: number | null;
  },
  incoming: {
    name: string;
    aliases?: string[];
    age: number | null;
    flat: string | null;
    email: string | null;
    ageCategories: string[];
    skillTier: string | null;
    registeredEvents: string[];
    rallyBestShots?: number | null;
  }
) {
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  const unionStrings = (a: string[], b: string[]) => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of [...a, ...b]) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const key = norm(trimmed);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(trimmed);
    }
    return out;
  };

  const existingAliases = existing.aliases ?? [];
  const incomingAliases = incoming.aliases ?? [];
  const existingNameNorm = norm(existing.name);
  const incomingNameNorm = norm(incoming.name);
  const shouldUpgradeCanonical =
    incomingNameNorm !== existingNameNorm &&
    incomingAliases.some((a) => norm(a) === existingNameNorm);

  const canonicalName = shouldUpgradeCanonical ? incoming.name.trim() : existing.name;
  const canonicalNorm = norm(canonicalName);

  const nextAliases = unionStrings(
    [...existingAliases, ...(shouldUpgradeCanonical ? [existing.name] : [])],
    [
      ...incomingAliases,
      ...(shouldUpgradeCanonical || incomingNameNorm === existingNameNorm ? [] : [incoming.name]),
    ]
  ).filter((a) => norm(a) !== canonicalNorm);

  const mergedEmail =
    !isPlaceholderEmail(existing.email)
      ? existing.email!
      : incoming.email && incoming.email.trim()
        ? incoming.email.trim().toLowerCase()
        : existing.email;

  return {
    name: canonicalName,
    aliases: nextAliases,
    age: existing.age ?? incoming.age ?? null,
    flat: existing.flat ?? incoming.flat ?? null,
    email: mergedEmail,
    ageCategories: unionStrings(existing.ageCategories, incoming.ageCategories),
    skillTier: existing.skillTier ?? incoming.skillTier ?? null,
    registeredEvents: unionStrings(existing.registeredEvents, incoming.registeredEvents),
    rallyBestShots:
      incoming.rallyBestShots !== undefined && incoming.rallyBestShots !== null
        ? Math.max(existing.rallyBestShots ?? 0, incoming.rallyBestShots)
        : existing.rallyBestShots,
  };
}

export function classifyStage(stage: string): 'group' | 'knockout' {
  const normalized = stage.trim();
  if (/^(q\d*\b|qualifier|qf\d*\b|quarter|sf\d*\b|semi|third\s*place|finals?\b)/i.test(normalized)) {
    return 'knockout';
  }
  return 'group';
}

export function parseSetsFromJson(raw: unknown): [number, number][] {
  if (!Array.isArray(raw)) return [];
  const parsed: [number, number][] = [];
  for (const item of raw) {
    if (
      Array.isArray(item) &&
      item.length === 2 &&
      typeof item[0] === 'number' &&
      typeof item[1] === 'number' &&
      Number.isFinite(item[0]) &&
      Number.isFinite(item[1])
    ) {
      parsed.push([item[0], item[1]]);
    }
  }
  return parsed;
}

export function parseTitlesFromJson(raw: unknown): PlayerTitle[] {
  if (!Array.isArray(raw)) return [];
  const titles: PlayerTitle[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const tournamentName = typeof obj.tournamentName === 'string' ? obj.tournamentName : '';
    const event = typeof obj.event === 'string' ? obj.event : '';
    const placement = obj.placement;
    if (
      tournamentName &&
      event &&
      (placement === 'CHAMPION' ||
        placement === 'RUNNER_UP' ||
        placement === 'SECOND_RUNNER_UP' ||
        placement === 'SEMI_FINALIST')
    ) {
      titles.push({
        ...(typeof obj.tournamentId === 'string' ? { tournamentId: obj.tournamentId } : {}),
        ...(typeof obj.tournamentNumber === 'number'
          ? { tournamentNumber: obj.tournamentNumber }
          : {}),
        ...(typeof obj.tournamentShortName === 'string'
          ? { tournamentShortName: obj.tournamentShortName }
          : {}),
        tournamentName,
        event,
        placement,
        ...(typeof obj.partnerName === 'string' && obj.partnerName
          ? { partnerName: obj.partnerName }
          : {}),
      });
    }
  }
  return titles;
}

export function sortMatchesChronologically(matches: AnalyticsMatchInput[]): AnalyticsMatchInput[] {
  return [...matches].sort((a, b) => {
    const tourDateDiff = a.tournamentStartDate.getTime() - b.tournamentStartDate.getTime();
    if (tourDateDiff !== 0) return tourDateDiff;
    const tourNumDiff = (a.tournamentNumber ?? 9999) - (b.tournamentNumber ?? 9999);
    if (tourNumDiff !== 0) return tourNumDiff;
    const timeDiff = a.playedAt.getTime() - b.playedAt.getTime();
    if (timeDiff !== 0) return timeDiff;
    const idxA = a.matchIndex ?? a.matchOrder;
    const idxB = b.matchIndex ?? b.matchOrder;
    if (idxA !== idxB) return idxA - idxB;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Replays all completed matches chronologically across ALL tournaments to calculate
 * continuous career Elo ratings, peak Elo, rating history snapshots (with tournamentId),
 * and career matches played/won.
 *
 * Walkover matches count toward matches played/won, but are EXCLUDED from Elo shifts.
 * Singles uses K = 32; Doubles/Mixed/Team doubles rubbers use team-average Elo with K = 24.
 */
export function computeEloHistory(matches: AnalyticsMatchInput[]): EloHistoryComputationResult {
  const ordered = sortMatchesChronologically(matches);
  const ratings = new Map<string, { eloRating: number; peakElo: number }>();
  const stats = new Map<string, { played: number; wins: number }>();
  const snapshots: EloHistoryComputationResult['snapshots'] = [];

  const getRating = (id: string) => {
    let entry = ratings.get(id);
    if (!entry) {
      entry = { eloRating: INITIAL_ELO, peakElo: INITIAL_ELO };
      ratings.set(id, entry);
    }
    return entry;
  };

  const getStat = (id: string) => {
    let entry = stats.get(id);
    if (!entry) {
      entry = { played: 0, wins: 0 };
      stats.set(id, entry);
    }
    return entry;
  };

  for (const match of ordered) {
    if (match.side1.length === 0 || match.side2.length === 0) continue;

    // Always count W/L stats (including walkovers)
    for (const player of match.side1) {
      const st = getStat(player.id);
      st.played += 1;
      if (match.winnerSide === 1) st.wins += 1;
      getRating(player.id);
    }
    for (const player of match.side2) {
      const st = getStat(player.id);
      st.played += 1;
      if (match.winnerSide === 2) st.wins += 1;
      getRating(player.id);
    }

    // Exclude walkovers from Elo shifts
    if (match.isWalkover) continue;

    const avg1 =
      match.side1.reduce((sum, p) => sum + getRating(p.id).eloRating, 0) / match.side1.length;
    const avg2 =
      match.side2.reduce((sum, p) => sum + getRating(p.id).eloRating, 0) / match.side2.length;

    const isDoubles = match.side1.length > 1 || match.side2.length > 1;
    const kFactor = isDoubles ? DOUBLES_K : SINGLES_K;
    const expected1 = 1 / (1 + Math.pow(10, (avg2 - avg1) / 400));
    const actual1 = match.winnerSide === 1 ? 1 : 0;
    const delta1 = Math.round(kFactor * (actual1 - expected1));
    const delta2 = -delta1;

    for (const player of match.side1) {
      const r = getRating(player.id);
      const before = r.eloRating;
      const after = before + delta1;
      r.eloRating = after;
      r.peakElo = Math.max(r.peakElo, after);

      snapshots.push({
        participantId: player.id,
        tournamentId: match.tournamentId,
        matchId: match.id,
        eventName: match.event,
        ratingBefore: before,
        ratingAfter: after,
        delta: delta1,
        playedAt: match.playedAt,
      });
    }

    for (const player of match.side2) {
      const r = getRating(player.id);
      const before = r.eloRating;
      const after = before + delta2;
      r.eloRating = after;
      r.peakElo = Math.max(r.peakElo, after);

      snapshots.push({
        participantId: player.id,
        tournamentId: match.tournamentId,
        matchId: match.id,
        eventName: match.event,
        ratingBefore: before,
        ratingAfter: after,
        delta: delta2,
        playedAt: match.playedAt,
      });
    }
  }

  return { snapshots, ratings, stats };
}

function addTitleDeduped(
  map: Map<string, PlayerTitle[]>,
  participantId: string,
  title: PlayerTitle
) {
  const list = map.get(participantId) ?? [];
  const exists = list.some(
    (t) =>
      t.tournamentName === title.tournamentName &&
      t.event === title.event &&
      t.placement === title.placement
  );
  if (!exists) {
    list.push(title);
    map.set(participantId, list);
  }
}

/**
 * Infers Champion, Runner-Up, Second Runner-Up (Third Place winners), and Semi-Finalist
 * titles from knockout matches, merged with explicit tournament/seed titles (e.g., Teams, Rally).
 */
export function computeTitlesFromMatches(
  matches: AnalyticsMatchInput[],
  preservedTitles?: Map<string, PlayerTitle[]>
): Map<string, PlayerTitle[]> {
  const titlesByPlayer = new Map<string, PlayerTitle[]>();

  if (preservedTitles) {
    for (const [playerId, titles] of preservedTitles.entries()) {
      for (const title of titles) {
        addTitleDeduped(titlesByPlayer, playerId, title);
      }
    }
  }

  for (const match of matches) {
    const stageNorm = match.stage.trim();
    const isFinal = /^finals?\b/i.test(stageNorm);
    const isSemiFinal = /^(sf\d*\b|semi\s*final)/i.test(stageNorm);
    const isThirdPlace = /^third\s*place/i.test(stageNorm);
    if (!isFinal && !isSemiFinal && !isThirdPlace) continue;

    const winners = match.winnerSide === 1 ? match.side1 : match.side2;
    const losers = match.winnerSide === 1 ? match.side2 : match.side1;
    const tourMeta = {
      tournamentId: match.tournamentId,
      ...(match.tournamentNumber !== null ? { tournamentNumber: match.tournamentNumber } : {}),
      tournamentShortName: match.tournamentShortName,
      tournamentName: match.tournamentName,
    };

    if (isFinal) {
      for (const winner of winners) {
        const partner = winners.find((p) => p.id !== winner.id);
        addTitleDeduped(titlesByPlayer, winner.id, {
          ...tourMeta,
          event: match.event,
          placement: 'CHAMPION',
          ...(partner ? { partnerName: partner.name } : {}),
        });
      }
      for (const loser of losers) {
        const partner = losers.find((p) => p.id !== loser.id);
        addTitleDeduped(titlesByPlayer, loser.id, {
          ...tourMeta,
          event: match.event,
          placement: 'RUNNER_UP',
          ...(partner ? { partnerName: partner.name } : {}),
        });
      }
    } else if (isThirdPlace) {
      for (const winner of winners) {
        const partner = winners.find((p) => p.id !== winner.id);
        addTitleDeduped(titlesByPlayer, winner.id, {
          ...tourMeta,
          event: match.event,
          placement: 'SECOND_RUNNER_UP',
          ...(partner ? { partnerName: partner.name } : {}),
        });
      }
    } else if (isSemiFinal) {
      for (const loser of losers) {
        const partner = losers.find((p) => p.id !== loser.id);
        addTitleDeduped(titlesByPlayer, loser.id, {
          ...tourMeta,
          event: match.event,
          placement: 'SEMI_FINALIST',
          ...(partner ? { partnerName: partner.name } : {}),
        });
      }
    }
  }

  const order: Record<TitlePlacement, number> = {
    CHAMPION: 0,
    RUNNER_UP: 1,
    SECOND_RUNNER_UP: 2,
    SEMI_FINALIST: 3,
  };
  for (const list of titlesByPlayer.values()) {
    list.sort(
      (a, b) =>
        (b.tournamentNumber ?? 0) - (a.tournamentNumber ?? 0) ||
        order[a.placement] - order[b.placement] ||
        a.event.localeCompare(b.event)
    );
  }

  return titlesByPlayer;
}

function emptyStageBucket(): StageSplitBucket {
  return {
    played: 0,
    wins: 0,
    losses: 0,
    winRate: 0,
    setsWon: 0,
    setsLost: 0,
    setWinRate: 0,
    pointsFor: 0,
    pointsAgainst: 0,
    pointDiff: 0,
  };
}

function finalizeStageBucket(bucket: StageSplitBucket): StageSplitBucket {
  return {
    ...bucket,
    winRate: pct(bucket.wins, bucket.played),
    setWinRate: pct(bucket.setsWon, bucket.setsWon + bucket.setsLost),
    pointDiff: bucket.pointsFor - bucket.pointsAgainst,
  };
}

function matchesScopeFilter(
  title: PlayerTitle,
  filters: PlayerAnalyticsFilters,
  tournamentNameById: Map<string, string>
): boolean {
  if (!filters.tournamentId || filters.tournamentId === 'all') return true;
  if (title.tournamentId) return title.tournamentId === filters.tournamentId;
  const targetName = tournamentNameById.get(filters.tournamentId);
  return targetName ? title.tournamentName === targetName : false;
}

/**
 * Pure per-player multi-tournament analytics builder.
 * Scoped strictly to one participant across All-Time Career or one selected tournament.
 */
export function buildPlayerAnalytics(params: {
  participant: AnalyticsParticipantRecord;
  allMatchesForPlayer: AnalyticsMatchInput[];
  filters?: PlayerAnalyticsFilters;
  isCurrentUser?: boolean;
  includeEmail?: boolean;
}): PlayerAnalyticsResponse {
  const {
    participant,
    allMatchesForPlayer,
    filters = {},
    isCurrentUser = false,
    includeEmail = false,
  } = params;

  const normalizedFilters: PlayerAnalyticsFilters = {
    tournamentId:
      filters.tournamentId && filters.tournamentId !== 'all' ? filters.tournamentId : undefined,
    event: filters.event && filters.event !== 'all' ? filters.event : undefined,
  };

  const sortedAllMatches = sortMatchesChronologically(allMatchesForPlayer);
  const allTitles = parseTitlesFromJson(participant.titlesJson);

  // Build dynamic ordered tournamentsPlayed & per-tournament summaries from ALL player matches
  const tourMetaMap = new Map<string, TournamentPlayedSummary>();
  const tournamentNameById = new Map<string, string>();
  const tourOrderIds: string[] = [];

  for (const m of sortedAllMatches) {
    tournamentNameById.set(m.tournamentId, m.tournamentName);
    let meta = tourMetaMap.get(m.tournamentId);
    if (!meta) {
      meta = {
        tournamentId: m.tournamentId,
        tournamentNumber: m.tournamentNumber,
        slug: m.tournamentSlug,
        name: m.tournamentName,
        shortName: m.tournamentShortName,
        startDate: toIsoDate(m.tournamentStartDate),
        events: [],
      };
      tourMetaMap.set(m.tournamentId, meta);
      tourOrderIds.push(m.tournamentId);
    }
    if (m.event && !meta.events.includes(m.event)) {
      meta.events.push(m.event);
    }
  }

  const tournamentsPlayed = tourOrderIds.map((tid) => ({
    ...tourMetaMap.get(tid)!,
    events: [...tourMetaMap.get(tid)!.events].sort((a, b) => a.localeCompare(b)),
  }));

  const tournamentSummaries: TournamentPerformanceSummary[] = tourOrderIds.map((tid) => {
    const meta = tourMetaMap.get(tid)!;
    const tMatches = sortedAllMatches.filter((m) => m.tournamentId === tid);
    let tWins = 0;
    let tLosses = 0;
    let tWOWins = 0;
    let tWOLosses = 0;
    let tSetsWon = 0;
    let tSetsLost = 0;
    let tPtsFor = 0;
    let tPtsAgainst = 0;
    let eloStart: number | null = null;
    let eloEnd: number | null = null;

    for (const m of tMatches) {
      const inSide1 = m.side1.some((p) => p.id === participant.id);
      const didWin = (inSide1 && m.winnerSide === 1) || (!inSide1 && m.winnerSide === 2);
      if (didWin) {
        tWins += 1;
        if (m.isWalkover) tWOWins += 1;
      } else {
        tLosses += 1;
        if (m.isWalkover) tWOLosses += 1;
      }

      if (!m.isWalkover) {
        for (const [p1, p2] of m.sets) {
          const myPts = inSide1 ? p1 : p2;
          const oppPts = inSide1 ? p2 : p1;
          tPtsFor += myPts;
          tPtsAgainst += oppPts;
          if (myPts > oppPts) tSetsWon += 1;
          else if (oppPts > myPts) tSetsLost += 1;
        }
      }

      const eloEntry = m.ratingDeltaByParticipant?.get(participant.id);
      if (eloEntry && !m.isWalkover) {
        if (eloStart === null) eloStart = eloEntry.ratingBefore;
        eloEnd = eloEntry.ratingAfter;
      }
    }

    const tTitles = allTitles.filter(
      (t) => t.tournamentId === tid || (!t.tournamentId && t.tournamentName === meta.name)
    );

    return {
      tournamentId: tid,
      tournamentNumber: meta.tournamentNumber,
      shortName: meta.shortName,
      played: tWins + tLosses,
      wins: tWins,
      losses: tLosses,
      walkoverWins: tWOWins,
      walkoverLosses: tWOLosses,
      winRate: pct(tWins, tWins + tLosses),
      setsWon: tSetsWon,
      setsLost: tSetsLost,
      pointsFor: tPtsFor,
      pointsAgainst: tPtsAgainst,
      pointDiff: tPtsFor - tPtsAgainst,
      eloStart,
      eloEnd,
      eloNetDelta: eloStart !== null && eloEnd !== null ? eloEnd - eloStart : 0,
      titles: tTitles,
    };
  });

  // Available events respect selected tournamentId so dropdown stays relevant
  const tournamentScopedMatches = normalizedFilters.tournamentId
    ? sortedAllMatches.filter((m) => m.tournamentId === normalizedFilters.tournamentId)
    : sortedAllMatches;

  const availableEvents = Array.from(
    new Set(tournamentScopedMatches.map((m) => m.event).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const availableTournaments = tournamentsPlayed.map((t) => ({
    id: t.tournamentId,
    name: t.name,
    shortName: t.shortName,
    tournamentNumber: t.tournamentNumber,
  }));

  const filteredMatches = tournamentScopedMatches.filter((m) => {
    if (normalizedFilters.event && m.event !== normalizedFilters.event) return false;
    return true;
  });

  let wins = 0;
  let losses = 0;
  let walkoverWins = 0;
  let walkoverLosses = 0;
  let setsWonTotal = 0;
  let setsLostTotal = 0;
  let pointsForTotal = 0;
  let pointsAgainstTotal = 0;
  let totalPlayedSetsCount = 0;

  let longestWinStreak = 0;
  let runningWinStreak = 0;

  const groupBucket = emptyStageBucket();
  const knockoutBucket = emptyStageBucket();

  let deuceSetsPlayed = 0;
  let deuceSetsWon = 0;
  let decidingSetsPlayed = 0;
  let decidingSetsWon = 0;
  let trailedAfterSet1Count = 0;
  let comebackWins = 0;
  let straightSetWins = 0;
  let closeWins = 0;
  let closeLosses = 0;

  const categoryMap = new Map<
    string,
    {
      event: string;
      format: string;
      played: number;
      wins: number;
      losses: number;
      setsWon: number;
      setsLost: number;
      pointsFor: number;
      pointsAgainst: number;
    }
  >();

  const h2hMap = new Map<
    string,
    {
      opponentId: string;
      opponentName: string;
      played: number;
      wins: number;
      losses: number;
      setsWon: number;
      setsLost: number;
      pointDiff: number;
      lastPlayed: string;
    }
  >();

  const partnerMap = new Map<
    string,
    {
      partnerId: string;
      partnerName: string;
      events: Set<string>;
      played: number;
      wins: number;
      losses: number;
      setsWon: number;
      setsLost: number;
      pointDiff: number;
    }
  >();

  const eloProgression: PlayerAnalyticsResponse['eloProgression'] = [];
  const chronologicalHistory: PlayerAnalyticsResponse['matchHistory'] = [];

  for (let i = 0; i < filteredMatches.length; i++) {
    const match = filteredMatches[i];
    const inSide1 = match.side1.some((p) => p.id === participant.id);
    const inSide2 = match.side2.some((p) => p.id === participant.id);
    if (!inSide1 && !inSide2) continue;

    const mySide = inSide1 ? match.side1 : match.side2;
    const oppSide = inSide1 ? match.side2 : match.side1;
    const didWin = (inSide1 && match.winnerSide === 1) || (inSide2 && match.winnerSide === 2);
    const result: 'W' | 'L' = didWin ? 'W' : 'L';

    const orientedSets: [number, number][] = match.isWalkover
      ? []
      : match.sets.map(([p1, p2]) => (inSide1 ? [p1, p2] : [p2, p1]));

    let matchSetsWon = 0;
    let matchSetsLost = 0;
    let matchPointsFor = 0;
    let matchPointsAgainst = 0;

    if (!match.isWalkover) {
      for (const [myPts, oppPts] of orientedSets) {
        matchPointsFor += myPts;
        matchPointsAgainst += oppPts;
        if (myPts > oppPts) matchSetsWon += 1;
        else if (oppPts > myPts) matchSetsLost += 1;

        if (myPts >= 10 && oppPts >= 10) {
          deuceSetsPlayed += 1;
          if (myPts > oppPts) deuceSetsWon += 1;
        }
      }

      if (orientedSets.length >= 3) {
        let prevWon = 0;
        let prevLost = 0;
        for (let sIdx = 0; sIdx < orientedSets.length - 1; sIdx++) {
          const [myPts, oppPts] = orientedSets[sIdx];
          if (myPts > oppPts) prevWon += 1;
          else if (oppPts > myPts) prevLost += 1;
        }
        if (prevWon === prevLost) {
          const [lastMy, lastOpp] = orientedSets[orientedSets.length - 1];
          if (lastMy !== lastOpp) {
            decidingSetsPlayed += 1;
            if (lastMy > lastOpp) decidingSetsWon += 1;
          }
        }
      }

      if (orientedSets.length >= 2 && orientedSets[0][0] < orientedSets[0][1]) {
        trailedAfterSet1Count += 1;
        if (didWin) comebackWins += 1;
      }

      if (didWin && matchSetsLost === 0 && orientedSets.length > 0) {
        straightSetWins += 1;
      }

      if (orientedSets.length > 1 && Math.abs(matchSetsWon - matchSetsLost) === 1) {
        if (didWin) closeWins += 1;
        else closeLosses += 1;
      }
    }

    if (didWin) {
      wins += 1;
      if (match.isWalkover) walkoverWins += 1;
      runningWinStreak += 1;
      longestWinStreak = Math.max(longestWinStreak, runningWinStreak);
    } else {
      losses += 1;
      if (match.isWalkover) walkoverLosses += 1;
      runningWinStreak = 0;
    }

    setsWonTotal += matchSetsWon;
    setsLostTotal += matchSetsLost;
    pointsForTotal += matchPointsFor;
    pointsAgainstTotal += matchPointsAgainst;
    // Exclude walkovers and empty-set matches from point-margin denominator
    if (!match.isWalkover && orientedSets.length > 0) {
      totalPlayedSetsCount += orientedSets.length;
    }

    const stageGroup = classifyStage(match.stage);
    const bucket = stageGroup === 'knockout' ? knockoutBucket : groupBucket;
    bucket.played += 1;
    if (didWin) bucket.wins += 1;
    else bucket.losses += 1;
    bucket.setsWon += matchSetsWon;
    bucket.setsLost += matchSetsLost;
    bucket.pointsFor += matchPointsFor;
    bucket.pointsAgainst += matchPointsAgainst;

    let cat = categoryMap.get(match.event);
    if (!cat) {
      cat = {
        event: match.event,
        format: match.format,
        played: 0,
        wins: 0,
        losses: 0,
        setsWon: 0,
        setsLost: 0,
        pointsFor: 0,
        pointsAgainst: 0,
      };
      categoryMap.set(match.event, cat);
    }
    cat.played += 1;
    if (didWin) cat.wins += 1;
    else cat.losses += 1;
    cat.setsWon += matchSetsWon;
    cat.setsLost += matchSetsLost;
    cat.pointsFor += matchPointsFor;
    cat.pointsAgainst += matchPointsAgainst;

    const dateStr = toIsoDate(match.playedAt);
    const pointDiff = matchPointsFor - matchPointsAgainst;
    for (const opp of oppSide) {
      let row = h2hMap.get(opp.id);
      if (!row) {
        row = {
          opponentId: opp.id,
          opponentName: opp.name,
          played: 0,
          wins: 0,
          losses: 0,
          setsWon: 0,
          setsLost: 0,
          pointDiff: 0,
          lastPlayed: dateStr,
        };
        h2hMap.set(opp.id, row);
      }
      row.played += 1;
      if (didWin) row.wins += 1;
      else row.losses += 1;
      row.setsWon += matchSetsWon;
      row.setsLost += matchSetsLost;
      row.pointDiff += pointDiff;
      row.lastPlayed = dateStr;
    }

    const partner = mySide.find((p) => p.id !== participant.id);
    if (partner) {
      let pRow = partnerMap.get(partner.id);
      if (!pRow) {
        pRow = {
          partnerId: partner.id,
          partnerName: partner.name,
          events: new Set(),
          played: 0,
          wins: 0,
          losses: 0,
          setsWon: 0,
          setsLost: 0,
          pointDiff: 0,
        };
        partnerMap.set(partner.id, pRow);
      }
      pRow.events.add(match.event);
      pRow.played += 1;
      if (didWin) pRow.wins += 1;
      else pRow.losses += 1;
      pRow.setsWon += matchSetsWon;
      pRow.setsLost += matchSetsLost;
      pRow.pointDiff += pointDiff;
    }

    const oppLabel = oppSide.map((p) => p.name).join(' / ') || 'TBD';
    const eloEntry = match.isWalkover
      ? undefined
      : match.ratingDeltaByParticipant?.get(participant.id);

    if (eloEntry) {
      eloProgression.push({
        matchIndex: eloProgression.length + 1,
        matchId: match.id,
        date: dateStr,
        tournamentId: match.tournamentId,
        tournamentNumber: match.tournamentNumber,
        tournamentShortName: match.tournamentShortName,
        event: match.event,
        stage: match.stage,
        opponentLabel: oppLabel,
        result,
        ratingBefore: eloEntry.ratingBefore,
        ratingAfter: eloEntry.ratingAfter,
        delta: eloEntry.delta,
      });
    }

    chronologicalHistory.push({
      matchId: match.id,
      date: dateStr,
      tournamentId: match.tournamentId,
      tournamentNumber: match.tournamentNumber,
      tournamentShortName: match.tournamentShortName,
      tournamentName: match.tournamentName,
      event: match.event,
      format: match.format,
      stage: match.stage,
      stageGroup,
      ...(partner ? { partnerName: partner.name, partnerId: partner.id } : {}),
      opponentNames: oppSide.map((p) => p.name),
      opponentIds: oppSide.map((p) => p.id),
      result,
      setsWon: matchSetsWon,
      setsLost: matchSetsLost,
      sets: orientedSets,
      isWalkover: match.isWalkover,
      eloDelta: eloEntry ? eloEntry.delta : null,
    });
  }

  let currentStreak: { type: 'W' | 'L'; count: number } = { type: 'W', count: 0 };
  if (chronologicalHistory.length > 0) {
    const lastResult = chronologicalHistory[chronologicalHistory.length - 1].result;
    let streakCount = 0;
    for (let i = chronologicalHistory.length - 1; i >= 0; i--) {
      if (chronologicalHistory[i].result === lastResult) streakCount += 1;
      else break;
    }
    currentStreak = { type: lastResult, count: streakCount };
  }

  const recentForm = chronologicalHistory
    .slice(-5)
    .reverse()
    .map((m) => ({
      matchId: m.matchId,
      result: m.result,
      opponentLabel: m.opponentNames.join(' / ') || 'TBD',
      event: m.event,
      scoreline: m.isWalkover ? 'W/O' : m.sets.length > 0 ? `${m.setsWon}-${m.setsLost}` : 'WO',
      tournamentNumber: m.tournamentNumber,
      isWalkover: m.isWalkover,
    }));

  const matchesPlayed = wins + losses;
  const totalPoints = pointsForTotal + pointsAgainstTotal;
  const pointDiff = pointsForTotal - pointsAgainstTotal;

  const opponents: HeadToHeadRow[] = Array.from(h2hMap.values())
    .map((row) => ({
      ...row,
      winRate: pct(row.wins, row.played),
    }))
    .sort((a, b) => b.played - a.played || a.opponentName.localeCompare(b.opponentName));

  const multiMatchOpps = opponents.filter((o) => o.played >= 2);
  const losingOpps = (multiMatchOpps.length ? multiMatchOpps : opponents).filter(
    (o) => o.losses > 0
  );
  const winningOpps = (multiMatchOpps.length ? multiMatchOpps : opponents).filter(
    (o) => o.wins > 0
  );

  const toughestOpponent =
    losingOpps.length > 0
      ? [...losingOpps].sort(
          (a, b) => a.winRate - b.winRate || b.losses - a.losses || a.pointDiff - b.pointDiff
        )[0]
      : null;

  const bestMatchup =
    winningOpps.length > 0
      ? [...winningOpps].sort(
          (a, b) => b.winRate - a.winRate || b.wins - a.wins || b.pointDiff - a.pointDiff
        )[0]
      : null;

  const partnerSynergy: PartnerSynergyRow[] = Array.from(partnerMap.values())
    .map((row) => ({
      partnerId: row.partnerId,
      partnerName: row.partnerName,
      events: Array.from(row.events).sort(),
      played: row.played,
      wins: row.wins,
      losses: row.losses,
      winRate: pct(row.wins, row.played),
      setsWon: row.setsWon,
      setsLost: row.setsLost,
      pointDiff: row.pointDiff,
    }))
    .sort((a, b) => b.winRate - a.winRate || b.played - a.played || b.pointDiff - a.pointDiff);

  const categoryBreakdown = Array.from(categoryMap.values())
    .map((cat) => ({
      ...cat,
      winRate: pct(cat.wins, cat.played),
      pointDiff: cat.pointsFor - cat.pointsAgainst,
    }))
    .sort((a, b) => b.played - a.played || a.event.localeCompare(b.event));

  const scopedTitles = allTitles.filter((t) =>
    matchesScopeFilter(t, normalizedFilters, tournamentNameById)
  );

  return {
    profile: {
      id: participant.id,
      name: participant.name,
      flat: participant.flat ?? null,
      ageCategories: participant.ageCategories ?? [],
      skillTier: participant.skillTier ?? null,
      eloRating: participant.eloRating ?? INITIAL_ELO,
      peakElo: participant.peakElo ?? INITIAL_ELO,
      rallyBestShots: participant.rallyBestShots ?? null,
      titles: scopedTitles,
      isCurrentUser,
      ...(includeEmail ? { email: participant.email ?? null } : {}),
    },
    tournamentsPlayed,
    tournamentSummaries,
    availableEvents,
    availableTournaments,
    overview: {
      matchesPlayed,
      wins,
      losses,
      walkoverWins,
      walkoverLosses,
      winRate: pct(wins, matchesPlayed),
      setsWon: setsWonTotal,
      setsLost: setsLostTotal,
      setWinRate: pct(setsWonTotal, setsWonTotal + setsLostTotal),
      pointsFor: pointsForTotal,
      pointsAgainst: pointsAgainstTotal,
      pointDiff,
      pointWinRate: pct(pointsForTotal, totalPoints),
      avgPointMarginPerSet: totalPlayedSetsCount > 0 ? round1(pointDiff / totalPlayedSetsCount) : 0,
      currentStreak,
      longestWinStreak,
      recentForm,
    },
    eloProgression,
    categoryBreakdown,
    stageSplit: {
      group: finalizeStageBucket(groupBucket),
      knockout: finalizeStageBucket(knockoutBucket),
    },
    clutchMetrics: {
      deuceSetsPlayed,
      deuceSetsWon,
      deuceWinRate: pct(deuceSetsWon, deuceSetsPlayed),
      decidingSetsPlayed,
      decidingSetsWon,
      decidingSetWinRate: pct(decidingSetsWon, decidingSetsPlayed),
      comebackWins,
      trailedAfterSet1Count,
      comebackRate: pct(comebackWins, trailedAfterSet1Count),
      straightSetWins,
      closeMatchesRecord: {
        wins: closeWins,
        losses: closeLosses,
        record: `${closeWins}-${closeLosses}`,
      },
    },
    headToHead: {
      opponents,
      toughestOpponent,
      bestMatchup,
    },
    partnerSynergy,
    matchHistory: [...chronologicalHistory].reverse(),
  };
}

/**
 * Strips any private fields from an analytics response for public spectator routes.
 */
export function sanitizePublicPlayerAnalytics(
  analytics: PlayerAnalyticsResponse
): PlayerAnalyticsResponse {
  const { email: _omitEmail, ...safeProfile } = analytics.profile;
  return {
    ...analytics,
    profile: {
      ...safeProfile,
      isCurrentUser: false,
    },
  };
}

async function loadAnalyticsMatchInputs(
  db: PrismaClient,
  whereMatch: Prisma.MatchWhereInput,
  ratingLookup?: Map<string, Map<string, { ratingBefore: number; ratingAfter: number; delta: number }>>
): Promise<AnalyticsMatchInput[]> {
  const matches = await db.match.findMany({
    where: {
      status: 'completed',
      winner_id: { in: ['player1', 'player2'] },
      ...whereMatch,
    },
    include: {
      tournament: {
        select: {
          id: true,
          name: true,
          type: true,
          tournamentNumber: true,
          slug: true,
          shortName: true,
          start_date: true,
        },
      },
      player1: { select: { id: true, name: true } },
      player2: { select: { id: true, name: true } },
      sets: { orderBy: { set_number: 'asc' } },
      participants: {
        include: {
          participant: { select: { id: true, name: true } },
        },
        orderBy: [{ side: 'asc' }, { position: 'asc' }],
      },
    },
    orderBy: [
      { tournament: { start_date: 'asc' } },
      { playedAt: 'asc' },
      { matchIndex: 'asc' },
      { end_time: 'asc' },
      { created_at: 'asc' },
    ],
  });

  const inputs: AnalyticsMatchInput[] = [];
  for (const m of matches) {
    let side1: AnalyticsMatchSidePlayer[] = [];
    let side2: AnalyticsMatchSidePlayer[] = [];

    if (m.participants.length > 0) {
      side1 = m.participants
        .filter((mp) => mp.side === 1)
        .map((mp) => ({ id: mp.participant.id, name: mp.participant.name }));
      side2 = m.participants
        .filter((mp) => mp.side === 2)
        .map((mp) => ({ id: mp.participant.id, name: mp.participant.name }));
    } else {
      if (m.player1) side1 = [{ id: m.player1.id, name: m.player1.name }];
      if (m.player2) side2 = [{ id: m.player2.id, name: m.player2.name }];
    }

    if (side1.length === 0 || side2.length === 0) continue;

    const jsonSets = parseSetsFromJson(m.setsJson);
    const sets: [number, number][] =
      jsonSets.length > 0
        ? jsonSets
        : m.sets.map((s) => [s.player1_score, s.player2_score]);

    const winnerSide: 1 | 2 = m.winner_id === 'player2' ? 2 : 1;
    const playedAt =
      m.playedAt ?? m.end_time ?? m.actual_start_time ?? m.scheduled_time ?? m.created_at;
    const format =
      m.format || (side1.length > 1 || side2.length > 1 ? 'Doubles' : 'Singles');
    const event =
      m.eventName ||
      (m.tournament.type === 'teams'
        ? 'Teams'
        : m.tournament.type === 'doubles'
          ? 'Doubles'
          : 'Singles');

    inputs.push({
      id: m.id,
      tournamentId: m.tournament.id,
      tournamentNumber: m.tournament.tournamentNumber,
      tournamentSlug: m.tournament.slug,
      tournamentShortName: m.tournament.shortName || m.tournament.name,
      tournamentStartDate: m.tournament.start_date,
      tournamentName: m.tournament.name,
      matchIndex: m.matchIndex,
      matchOrder: m.match_order,
      event,
      format,
      stage: m.stage || m.round,
      playedAt,
      side1,
      side2,
      sets,
      winnerSide,
      isWalkover: Boolean(m.isWalkover),
      ratingDeltaByParticipant: ratingLookup?.get(m.id),
    });
  }

  return inputs;
}

export async function getPlayerAnalyticsById(
  participantId: string,
  options: {
    filters?: PlayerAnalyticsFilters;
    isCurrentUser?: boolean;
    includeEmail?: boolean;
    db?: PrismaClient;
  } = {}
): Promise<PlayerAnalyticsResponse | null> {
  const db = options.db ?? defaultPrisma;
  const participant = await db.participant.findUnique({
    where: { id: participantId },
    select: {
      id: true,
      name: true,
      aliases: true,
      flat: true,
      ageCategories: true,
      skillTier: true,
      eloRating: true,
      peakElo: true,
      rallyBestShots: true,
      titlesJson: true,
      email: true,
      clerkUserId: true,
      user_id: true,
    },
  });
  if (!participant) return null;

  const historyRows = await db.playerRatingHistory.findMany({
    where: { participantId },
    select: { matchId: true, ratingBefore: true, ratingAfter: true, delta: true },
  });

  const ratingLookup = new Map<
    string,
    Map<string, { ratingBefore: number; ratingAfter: number; delta: number }>
  >();
  for (const row of historyRows) {
    let inner = ratingLookup.get(row.matchId);
    if (!inner) {
      inner = new Map();
      ratingLookup.set(row.matchId, inner);
    }
    inner.set(participantId, {
      ratingBefore: row.ratingBefore,
      ratingAfter: row.ratingAfter,
      delta: row.delta,
    });
  }

  const matches = await loadAnalyticsMatchInputs(
    db,
    {
      OR: [
        { participants: { some: { participantId } } },
        { player1_id: participantId },
        { player2_id: participantId },
      ],
    },
    ratingLookup
  );

  return buildPlayerAnalytics({
    participant,
    allMatchesForPlayer: matches,
    filters: options.filters,
    isCurrentUser: options.isCurrentUser ?? false,
    includeEmail: options.includeEmail ?? false,
  });
}

/**
 * Replays every completed match across all tournaments chronologically to rebuild
 * PlayerRatingHistory (with tournamentId), Elo ratings, peak Elo, career W/L counts, and titlesJson.
 */
export async function recalculateAllAnalytics(
  db: PrismaClient = defaultPrisma,
  extraTitlesByParticipant?: Map<string, PlayerTitle[]>
): Promise<{
  playersUpdated: number;
  matchesProcessed: number;
  ratingSnapshots: number;
}> {
  const allParticipants = await db.participant.findMany({
    select: { id: true, titlesJson: true },
  });

  const preservedTitles = new Map<string, PlayerTitle[]>();
  for (const p of allParticipants) {
    const existing = parseTitlesFromJson(p.titlesJson).filter(
      (t) =>
        t.event === 'Teams' ||
        t.event === 'Rally Challenge' ||
        t.placement === 'SECOND_RUNNER_UP'
    );
    if (existing.length > 0) preservedTitles.set(p.id, existing);
  }
  if (extraTitlesByParticipant) {
    for (const [id, list] of extraTitlesByParticipant.entries()) {
      for (const t of list) {
        addTitleDeduped(preservedTitles, id, t);
      }
    }
  }

  const matches = await loadAnalyticsMatchInputs(db, {});
  const eloResult = computeEloHistory(matches);
  const titlesByPlayer = computeTitlesFromMatches(matches, preservedTitles);

  await db.$transaction(async (tx) => {
    await tx.playerRatingHistory.deleteMany({});
    if (eloResult.snapshots.length > 0) {
      await tx.playerRatingHistory.createMany({
        data: eloResult.snapshots,
        skipDuplicates: true,
      });
    }

    for (const p of allParticipants) {
      const rating = eloResult.ratings.get(p.id) ?? {
        eloRating: INITIAL_ELO,
        peakElo: INITIAL_ELO,
      };
      const stat = eloResult.stats.get(p.id) ?? { played: 0, wins: 0 };
      const titles = titlesByPlayer.get(p.id) ?? [];

      await tx.participant.update({
        where: { id: p.id },
        data: {
          eloRating: rating.eloRating,
          peakElo: rating.peakElo,
          matches_played: stat.played,
          matches_won: stat.wins,
          titlesJson: titles as unknown as Prisma.InputJsonValue,
        },
      });
    }
  });

  return {
    playersUpdated: allParticipants.length,
    matchesProcessed: matches.length,
    ratingSnapshots: eloResult.snapshots.length,
  };
}
