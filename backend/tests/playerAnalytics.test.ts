import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AddressInfo } from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createApp } from '../src/app.js';
import {
  AnalyticsMatchInput,
  PlayerTitle,
  buildPlayerAnalytics,
  classifyStage,
  computeEloHistory,
  computeTitlesFromMatches,
  mergeParticipantMetadata,
  sanitizePublicPlayerAnalytics,
} from '../src/services/playerAnalyticsService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

interface SeedFile {
  tournament: {
    tournamentNumber?: number;
    slug?: string;
    name: string;
    shortName?: string;
    startDate: string;
    endDate: string;
    champions: Record<string, string[]>;
    runnersUp?: Record<string, string[]>;
    secondRunnersUp?: Record<string, string[]>;
    teams?: Record<string, { captain?: string; members: string[] }>;
  };
  players: Array<{
    name: string;
    aliases?: string[];
    age: number | null;
    flat: string | null;
    email: string | null;
    ageCategories: string[];
    skillTier: string | null;
    registeredEvents: string[];
  }>;
  matches: Array<{
    matchIndex: number;
    event: string;
    format: string;
    stage: string;
    date: string;
    side1: string[];
    side2: string[];
    sets: [number, number][];
    winnerSide: 1 | 2;
    isWalkover?: boolean;
  }>;
  rallyChallenge?: Array<{
    pair: [string, string];
    round2ShotsIn60s: number;
  }>;
}

const T1_ID = '20000000-0000-4000-8000-000000000001';
const T2_ID = '20000000-0000-4000-8000-000000000002';
const T3_ID = '20000000-0000-4000-8000-000000000003';

function norm(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function loadMergedT1T2T3Dataset() {
  const t1 = JSON.parse(
    readFileSync(resolve(__dirname, '../prisma/seeds/bmtt_july_2025_seed.json'), 'utf-8')
  ) as SeedFile;
  const t2 = JSON.parse(
    readFileSync(resolve(__dirname, '../prisma/seeds/bmtt_jan_2026_seed.json'), 'utf-8')
  ) as SeedFile;
  const t3 = JSON.parse(
    readFileSync(resolve(__dirname, '../prisma/seeds/bmtt_aug_2026_seed.json'), 'utf-8')
  ) as SeedFile;

  type PlayerRow = {
    id: string;
    name: string;
    aliases: string[];
    age: number | null;
    flat: string | null;
    email: string | null;
    ageCategories: string[];
    skillTier: string | null;
    registeredEvents: string[];
    rallyBestShots: number | null;
  };

  const playersById = new Map<string, PlayerRow>();
  const playerByKey = new Map<string, PlayerRow>();
  let nextId = 1;
  const extraTitles = new Map<string, PlayerTitle[]>();
  const addExtra = (pid: string, title: PlayerTitle) => {
    const list = extraTitles.get(pid) ?? [];
    list.push(title);
    extraTitles.set(pid, list);
  };

  const indexPlayer = (row: PlayerRow, extras: string[] = []) => {
    playersById.set(row.id, row);
    for (const alias of [row.name, ...row.aliases, ...extras]) {
      const k = norm(alias);
      if (k) playerByKey.set(k, row);
    }
  };

  const ingestTournament = (
    seed: SeedFile,
    meta: { id: string; number: number; slug: string; shortName: string },
    collectMatches: boolean
  ): AnalyticsMatchInput[] => {
    const rallyByKey = new Map<string, number>();
    let bestPair: [string, string] | null = null;
    let bestShots = -1;
    for (const rc of seed.rallyChallenge ?? []) {
      if (rc.round2ShotsIn60s > bestShots) {
        bestShots = rc.round2ShotsIn60s;
        bestPair = rc.pair;
      }
      for (const n of rc.pair) {
        rallyByKey.set(norm(n), Math.max(rallyByKey.get(norm(n)) ?? 0, rc.round2ShotsIn60s));
      }
    }

    for (const p of seed.players) {
      const candidates = [p.name, ...(p.aliases ?? [])];
      let existing: PlayerRow | undefined;
      for (const c of candidates) {
        const hit = playerByKey.get(norm(c));
        if (hit) {
          existing = hit;
          break;
        }
      }
      const rally = rallyByKey.get(norm(p.name)) ?? null;
      if (existing) {
        const merged = mergeParticipantMetadata(existing, {
          name: p.name,
          aliases: p.aliases,
          age: p.age,
          flat: p.flat,
          email: p.email,
          ageCategories: p.ageCategories,
          skillTier: p.skillTier,
          registeredEvents: p.registeredEvents,
          rallyBestShots: rally,
        });
        const updated: PlayerRow = { ...existing, ...merged };
        indexPlayer(updated, [existing.name, p.name, ...(p.aliases ?? [])]);
      } else {
        const created: PlayerRow = {
          id: `10000000-0000-4000-8000-${String(nextId++).padStart(12, '0')}`,
          name: p.name.trim(),
          aliases: Array.from(
            new Set(
              (p.aliases ?? [])
                .map((a) => a.trim())
                .filter((a) => a && norm(a) !== norm(p.name))
            )
          ),
          age: p.age,
          flat: p.flat,
          email: p.email,
          ageCategories: [...p.ageCategories],
          skillTier: p.skillTier,
          registeredEvents: [...p.registeredEvents],
          rallyBestShots: rally,
        };
        indexPlayer(created, p.aliases ?? []);
      }
    }

    if (!collectMatches) return [];

    if (seed.tournament.teams) {
      const awardTeams = (
        map: Record<string, string[]> | undefined,
        placement: PlayerTitle['placement']
      ) => {
        if (!map?.Teams) return;
        for (const teamName of map.Teams) {
          const roster = seed.tournament.teams?.[teamName];
          if (!roster) continue;
          for (const member of roster.members) {
            const p = playerByKey.get(norm(member));
            if (p) {
              addExtra(p.id, {
                tournamentId: meta.id,
                tournamentNumber: meta.number,
                tournamentShortName: meta.shortName,
                tournamentName: seed.tournament.name,
                event: 'Teams',
                placement,
              });
            }
          }
        }
      };
      awardTeams(seed.tournament.champions, 'CHAMPION');
      awardTeams(seed.tournament.runnersUp, 'RUNNER_UP');
    }

    if (seed.tournament.secondRunnersUp) {
      for (const [ev, winners] of Object.entries(seed.tournament.secondRunnersUp)) {
        for (const name of winners) {
          const p = playerByKey.get(norm(name));
          if (p) {
            addExtra(p.id, {
              tournamentId: meta.id,
              tournamentNumber: meta.number,
              tournamentShortName: meta.shortName,
              tournamentName: seed.tournament.name,
              event: ev,
              placement: 'SECOND_RUNNER_UP',
            });
          }
        }
      }
    }

    if (bestPair) {
      const [a, b] = bestPair;
      const pA = playerByKey.get(norm(a))!;
      const pB = playerByKey.get(norm(b))!;
      addExtra(pA.id, {
        tournamentId: meta.id,
        tournamentNumber: meta.number,
        tournamentShortName: meta.shortName,
        tournamentName: seed.tournament.name,
        event: 'Rally Challenge',
        placement: 'CHAMPION',
        partnerName: b,
      });
      addExtra(pB.id, {
        tournamentId: meta.id,
        tournamentNumber: meta.number,
        tournamentShortName: meta.shortName,
        tournamentName: seed.tournament.name,
        event: 'Rally Challenge',
        placement: 'CHAMPION',
        partnerName: a,
      });
    }

    const startDate = new Date(`${seed.tournament.startDate}T00:00:00.000Z`);
    return seed.matches.map((m) => {
      const dt = new Date(`${m.date}T12:00:00.000Z`);
      dt.setSeconds(m.matchIndex);
      return {
        id: `${meta.slug}-m-${m.matchIndex}`,
        tournamentId: meta.id,
        tournamentNumber: meta.number,
        tournamentSlug: meta.slug,
        tournamentShortName: meta.shortName,
        tournamentStartDate: startDate,
        tournamentName: seed.tournament.name,
        matchIndex: m.matchIndex,
        matchOrder: m.matchIndex,
        event: m.event,
        format: m.format,
        stage: m.stage,
        playedAt: dt,
        side1: m.side1.map((name) => {
          const p = playerByKey.get(norm(name));
          assert.ok(p, `Missing player ${name} in ${meta.shortName}`);
          return { id: p.id, name: p.name };
        }),
        side2: m.side2.map((name) => {
          const p = playerByKey.get(norm(name));
          assert.ok(p, `Missing player ${name} in ${meta.shortName}`);
          return { id: p.id, name: p.name };
        }),
        sets: m.sets,
        winnerSide: m.winnerSide,
        isWalkover: Boolean(m.isWalkover),
      };
    });
  };

  const metas = [
    { seed: t1, meta: { id: T1_ID, number: 1, slug: 'bmtt-1-july-2025', shortName: 'Tournament 1 (Jul 2025)' } },
    { seed: t2, meta: { id: T2_ID, number: 2, slug: 'bmtt-2-jan-2026', shortName: 'Tournament 2 (Jan 2026)' } },
    { seed: t3, meta: { id: T3_ID, number: 3, slug: 'bmtt-4-aug-2026', shortName: 'Tournament 3 (Aug 2026)' } },
  ];

  // Pass 1 (collect matches)
  const matchesByTournament = metas.map(({ seed, meta }) => ingestTournament(seed, meta, true));
  const [t1Matches, t2Matches, t3Matches] = matchesByTournament;

  // Pass 2 (verify alias-aware idempotency keeps exact same 51 players and canonical names)
  for (const { seed, meta } of metas) {
    ingestTournament(seed, meta, false);
  }

  const allMatches = [...t1Matches, ...t2Matches, ...t3Matches];
  const elo = computeEloHistory(allMatches);
  const ratingMap = new Map<
    string,
    Map<string, { ratingBefore: number; ratingAfter: number; delta: number }>
  >();
  for (const snap of elo.snapshots) {
    let inner = ratingMap.get(snap.matchId);
    if (!inner) {
      inner = new Map();
      ratingMap.set(snap.matchId, inner);
    }
    inner.set(snap.participantId, {
      ratingBefore: snap.ratingBefore,
      ratingAfter: snap.ratingAfter,
      delta: snap.delta,
    });
  }

  const enrichedMatches = allMatches.map((m) => ({
    ...m,
    ratingDeltaByParticipant: ratingMap.get(m.id),
  }));
  const titlesByPlayer = computeTitlesFromMatches(allMatches, extraTitles);

  return {
    t1,
    t2,
    t3,
    playersById,
    playerByKey,
    t1Matches,
    t2Matches,
    t3Matches,
    allMatches,
    enrichedMatches,
    elo,
    titlesByPlayer,
  };
}

function buildForPlayer(
  dataset: ReturnType<typeof loadMergedT1T2T3Dataset>,
  nameOrAlias: string,
  filters: { tournamentId?: string; event?: string } = {},
  includeEmail = false
) {
  const player = dataset.playerByKey.get(norm(nameOrAlias));
  assert.ok(player, `Player ${nameOrAlias} not found`);
  const rating = dataset.elo.ratings.get(player.id) ?? { eloRating: 1200, peakElo: 1200 };
  const playerMatches = dataset.enrichedMatches.filter(
    (m) => m.side1.some((s) => s.id === player.id) || m.side2.some((s) => s.id === player.id)
  );
  return buildPlayerAnalytics({
    participant: {
      id: player.id,
      name: player.name,
      aliases: player.aliases,
      flat: player.flat,
      ageCategories: player.ageCategories,
      skillTier: player.skillTier,
      eloRating: rating.eloRating,
      peakElo: rating.peakElo,
      rallyBestShots: player.rallyBestShots,
      titlesJson: dataset.titlesByPlayer.get(player.id) ?? [],
      email: player.email,
    },
    allMatchesForPlayer: playerMatches,
    filters,
    includeEmail,
  });
}

test('mergeParticipantMetadata upgrades canonical name on alias match and preserves non-null fields', () => {
  const merged = mergeParticipantMetadata(
    {
      name: 'V Patil',
      aliases: [],
      age: null,
      flat: null,
      email: null,
      ageCategories: ['50+'],
      skillTier: null,
      registeredEvents: ['Open Singles', 'Senior Singles'],
      rallyBestShots: null,
    },
    {
      name: 'Vishwanath Patil',
      aliases: ['V Patil', 'Vishvanath Patil'],
      age: 58,
      flat: 'B-2201',
      email: 'vpatil@example.com',
      ageCategories: ['55+'],
      skillTier: 'Intermediate',
      registeredEvents: ['Doubles', 'Teams'],
      rallyBestShots: null,
    }
  );

  assert.equal(merged.name, 'Vishwanath Patil');
  assert.deepEqual(merged.aliases.sort(), ['V Patil', 'Vishvanath Patil']);
  assert.equal(merged.age, 58);
  assert.equal(merged.flat, 'B-2201');
  assert.equal(merged.email, 'vpatil@example.com');
  assert.deepEqual(merged.ageCategories.sort(), ['50+', '55+']);
  assert.deepEqual(merged.registeredEvents.sort(), [
    'Doubles',
    'Open Singles',
    'Senior Singles',
    'Teams',
  ]);
});

test('Elo engine uses K=32 Singles, K=24 Doubles, carries across tournaments, and excludes walkovers', () => {
  const t1Date = new Date('2025-07-25T00:00:00Z');
  const t2Date = new Date('2026-01-10T00:00:00Z');

  const singles: AnalyticsMatchInput = {
    id: 's1',
    tournamentId: 't1',
    tournamentNumber: 1,
    tournamentSlug: 't1',
    tournamentShortName: 'T1',
    tournamentStartDate: t1Date,
    tournamentName: 'Test Open 1',
    matchIndex: 1,
    matchOrder: 1,
    event: 'Singles',
    format: 'Singles',
    stage: 'Group-A',
    playedAt: new Date('2025-07-25T10:00:00Z'),
    side1: [{ id: 'p1', name: 'A' }],
    side2: [{ id: 'p2', name: 'B' }],
    sets: [[11, 7], [11, 8]],
    winnerSide: 1,
    isWalkover: false,
  };
  const walkover: AnalyticsMatchInput = {
    id: 'wo1',
    tournamentId: 't2',
    tournamentNumber: 2,
    tournamentSlug: 't2',
    tournamentShortName: 'T2',
    tournamentStartDate: t2Date,
    tournamentName: 'Test Open 2',
    matchIndex: 1,
    matchOrder: 1,
    event: 'Singles',
    format: 'Singles',
    stage: 'Group-A',
    playedAt: new Date('2026-01-10T10:00:00Z'),
    side1: [{ id: 'p1', name: 'A' }],
    side2: [{ id: 'p2', name: 'B' }],
    sets: [],
    winnerSide: 2,
    isWalkover: true,
  };
  const doubles: AnalyticsMatchInput = {
    id: 'd1',
    tournamentId: 't2',
    tournamentNumber: 2,
    tournamentSlug: 't2',
    tournamentShortName: 'T2',
    tournamentStartDate: t2Date,
    tournamentName: 'Test Open 2',
    matchIndex: 2,
    matchOrder: 2,
    event: 'Doubles',
    format: 'Doubles',
    stage: 'Finals',
    playedAt: new Date('2026-01-11T10:00:00Z'),
    side1: [{ id: 'p3', name: 'C' }, { id: 'p4', name: 'D' }],
    side2: [{ id: 'p5', name: 'E' }, { id: 'p6', name: 'F' }],
    sets: [[11, 9], [11, 9]],
    winnerSide: 1,
    isWalkover: false,
  };

  const res = computeEloHistory([singles, walkover, doubles]);
  assert.equal(res.snapshots.some((s) => s.matchId === 'wo1'), false);
  assert.equal(res.ratings.get('p1')?.eloRating, 1216);
  assert.equal(res.ratings.get('p2')?.eloRating, 1184);
  assert.equal(res.stats.get('p1')?.played, 2);
  assert.equal(res.stats.get('p1')?.wins, 1);
  assert.equal(res.stats.get('p2')?.played, 2);
  assert.equal(res.stats.get('p2')?.wins, 1);
  assert.equal(res.ratings.get('p3')?.eloRating, 1212);
  assert.equal(res.ratings.get('p5')?.eloRating, 1188);
});

test('classifyStage recognizes SF1/SF2/QF1/Final/Finals/Third Place as knockout', () => {
  assert.equal(classifyStage('Group-A'), 'group');
  assert.equal(classifyStage('15+ B'), 'group');
  assert.equal(classifyStage('Qualifier Q1'), 'knockout');
  assert.equal(classifyStage('QF1'), 'knockout');
  assert.equal(classifyStage('SF1'), 'knockout');
  assert.equal(classifyStage('SF2'), 'knockout');
  assert.equal(classifyStage('Final'), 'knockout');
  assert.equal(classifyStage('Finals'), 'knockout');
  assert.equal(classifyStage('Third Place'), 'knockout');
});

test('3-tournament T1+T2+T3 merge counts, alias resolution, spot checks, and zero PII on public endpoints', async () => {
  const ds = loadMergedT1T2T3Dataset();

  assert.equal(ds.t1.players.length, 39);
  assert.equal(ds.t2.players.length, 21);
  assert.equal(ds.t3.players.length, 30);
  assert.equal(ds.playersById.size, 51);
  assert.equal(ds.t1Matches.length, 110);
  assert.equal(ds.t2Matches.length, 70);
  assert.equal(ds.t3Matches.length, 97);
  assert.equal(ds.allMatches.length, 277);
  assert.equal(ds.allMatches.filter((m) => m.isWalkover).length, 9);

  // Alias merge: Vishwanath Patil and V Patil resolve to the EXACT same single profile with T2 + T3 matches
  const vishByCanonical = ds.playerByKey.get(norm('Vishwanath Patil'))!;
  const vishByAlias = ds.playerByKey.get(norm('V Patil'))!;
  assert.equal(vishByCanonical.id, vishByAlias.id);
  assert.equal(vishByCanonical.name, 'Vishwanath Patil');
  assert.ok(vishByCanonical.aliases.includes('V Patil'));
  const vishAnalytics = buildForPlayer(ds, 'Vishwanath Patil');
  assert.equal(vishAnalytics.tournamentsPlayed.length, 2);
  assert.equal(vishAnalytics.overview.matchesPlayed, 19); // 8 in T2 + 11 in T3

  // Strict non-fuzzy separation: Satish DN != Sathish Karanth
  const satishDN = ds.playerByKey.get(norm('Satish DN'))!;
  const sathishKaranth = ds.playerByKey.get(norm('Sathish Karanth'))!;
  assert.notEqual(satishDN.id, sathishKaranth.id);

  // Pranav Kamath: All-Time 34W-8L (81.0%), T1 12-2, T2 10-3, T3 12-3 (Singles 15+ Champion)
  const pranavAll = buildForPlayer(ds, 'Pranav Kamath', {}, true);
  const pranavT1 = buildForPlayer(ds, 'Pranav Kamath', { tournamentId: T1_ID });
  const pranavT2 = buildForPlayer(ds, 'Pranav Kamath', { tournamentId: T2_ID });
  const pranavT3 = buildForPlayer(ds, 'Pranav Kamath', { tournamentId: T3_ID });
  assert.equal(pranavAll.overview.wins, 34);
  assert.equal(pranavAll.overview.losses, 8);
  assert.equal(pranavAll.overview.winRate, 81);
  assert.equal(pranavT1.overview.wins, 12);
  assert.equal(pranavT1.overview.losses, 2);
  assert.equal(pranavT2.overview.wins, 10);
  assert.equal(pranavT2.overview.losses, 3);
  assert.equal(pranavT3.overview.wins, 12);
  assert.equal(pranavT3.overview.losses, 3);
  assert.equal(pranavAll.tournamentsPlayed.length, 3);
  assert.equal(pranavAll.tournamentSummaries.length, 3);
  assert.equal(pranavAll.profile.rallyBestShots, 110);
  assert.ok(
    pranavAll.profile.titles.some(
      (t) => t.tournamentNumber === 3 && t.event === 'Singles 15+' && t.placement === 'CHAMPION'
    )
  );
  // Elo continuity check: T2 start == T1 end, T3 start == T2 end
  const [pS1, pS2, pS3] = pranavAll.tournamentSummaries;
  assert.equal(pS2.eloStart, pS1.eloEnd);
  assert.equal(pS3.eloStart, pS2.eloEnd);

  // Gopi Bhattacharya: All-Time 31W-11L (73.8%), T1 10-6, T2 10-0, T3 11-5 (Doubles Champion)
  const gopiAll = buildForPlayer(ds, 'Gopi Bhattacharya');
  const gopiT1 = buildForPlayer(ds, 'Gopi Bhattacharya', { tournamentId: T1_ID });
  const gopiT2 = buildForPlayer(ds, 'Gopi Bhattacharya', { tournamentId: T2_ID });
  const gopiT3 = buildForPlayer(ds, 'Gopi Bhattacharya', { tournamentId: T3_ID });
  assert.equal(gopiAll.overview.wins, 31);
  assert.equal(gopiAll.overview.losses, 11);
  assert.equal(gopiAll.overview.winRate, 73.8);
  assert.equal(gopiT1.overview.wins, 10);
  assert.equal(gopiT1.overview.losses, 6);
  assert.equal(gopiT2.overview.wins, 10);
  assert.equal(gopiT2.overview.losses, 0);
  assert.equal(gopiT3.overview.wins, 11);
  assert.equal(gopiT3.overview.losses, 5);
  assert.ok(
    gopiAll.profile.titles.some(
      (t) => t.tournamentNumber === 3 && t.event === 'Doubles' && t.placement === 'CHAMPION'
    )
  );

  // Harsh C (new T3 debutant): 13W-2L (86.7%), Doubles Champion + Teams Champion
  const harshAll = buildForPlayer(ds, 'Harsh C');
  assert.equal(harshAll.tournamentsPlayed.length, 1);
  assert.equal(harshAll.tournamentsPlayed[0].tournamentNumber, 3);
  assert.equal(harshAll.overview.wins, 13);
  assert.equal(harshAll.overview.losses, 2);
  assert.equal(harshAll.overview.winRate, 86.7);
  assert.ok(
    harshAll.profile.titles.some(
      (t) => t.tournamentNumber === 3 && t.event === 'Doubles' && t.placement === 'CHAMPION'
    )
  );
  assert.ok(
    harshAll.profile.titles.some(
      (t) => t.tournamentNumber === 3 && t.event === 'Teams' && t.placement === 'CHAMPION'
    )
  );

  // Satish DN (new T3 debutant): 8W-2L (80.0%), Singles 55+ Champion
  const satishAll = buildForPlayer(ds, 'Satish DN');
  assert.equal(satishAll.tournamentsPlayed.length, 1);
  assert.equal(satishAll.tournamentsPlayed[0].tournamentNumber, 3);
  assert.equal(satishAll.overview.wins, 8);
  assert.equal(satishAll.overview.losses, 2);
  assert.equal(satishAll.overview.winRate, 80);
  assert.ok(
    satishAll.profile.titles.some(
      (t) => t.tournamentNumber === 3 && t.event === 'Singles 55+' && t.placement === 'CHAMPION'
    )
  );

  // Verify PII stripping directly & on both public routes (/api/public/players/:id/analytics & /api/public/leaderboards)
  const sanitizedPranav = sanitizePublicPlayerAnalytics(pranavAll);
  assert.equal('email' in sanitizedPranav.profile, false);

  const pranavId = ds.playerByKey.get(norm('Pranav Kamath'))!.id;
  const app = createApp({
    publicRoutesDeps: {
      dataClient: {
        listPublicTournaments: async () => [],
        getPublicTournamentDetails: async () => null,
        getPublicMatch: async () => null,
        isTournamentPublic: async () => false,
        isMatchPublic: async () => null,
        getPublicPlayerAnalytics: async (playerId, filters) =>
          playerId === pranavId
            ? buildForPlayer(ds, 'Pranav Kamath', filters, false)
            : null,
        getPublicLeaderboards: async ({ sortBy, tournamentId }) => ({
          tournaments: [
            { id: T1_ID, name: ds.t1.tournament.name, shortName: 'Tournament 1 (Jul 2025)', tournamentNumber: 1, slug: 'bmtt-1-july-2025', status: 'completed' },
            { id: T2_ID, name: ds.t2.tournament.name, shortName: 'Tournament 2 (Jan 2026)', tournamentNumber: 2, slug: 'bmtt-2-jan-2026', status: 'completed' },
            { id: T3_ID, name: ds.t3.tournament.name, shortName: 'Tournament 3 (Aug 2026)', tournamentNumber: 3, slug: 'bmtt-4-aug-2026', status: 'completed' },
          ],
          sortBy,
          latestTournamentNumber: 3,
          leaderboard: [
            {
              rank: 1,
              id: pranavId,
              name: 'Pranav Kamath',
              wins: tournamentId === T3_ID ? 12 : 34,
              losses: tournamentId === T3_ID ? 3 : 8,
              walkoverWins: 0,
              walkoverLosses: 0,
              winRate: 81,
              points: 102,
              pointDiff: 120,
              deuceSetsWon: 5,
              deuceSetsPlayed: 8,
              deuceWinRate: 62.5,
              titlesCount: 3,
              titles: pranavAll.profile.titles,
              eloRating: pranavAll.profile.eloRating,
              peakElo: pranavAll.profile.peakElo,
              streak: 'W4',
              avatar: 'PK',
              tournamentsPlayed: pranavAll.tournamentsPlayed.map((t) => ({
                tournamentId: t.tournamentId,
                tournamentNumber: t.tournamentNumber,
                shortName: t.shortName,
              })),
              debutTournamentNumber: 1,
              isDebutInLatest: false,
            },
          ],
          liveMatches: [],
          upcomingMatches: [],
          recentResults: [],
          currentParticipantId: null,
        }),
      },
    },
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  try {
    const address = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const allRes = await fetch(`${baseUrl}/api/public/players/${pranavId}/analytics?tournamentId=all`);
    assert.equal(allRes.status, 200);
    const allBody = await allRes.json();
    assert.equal(allBody.overview.wins, 34);
    assert.equal(allBody.overview.losses, 8);
    assert.equal('email' in allBody.profile, false);
    assert.equal('phone' in allBody.profile, false);
    assert.equal(JSON.stringify(allBody).includes('pranavpkamath7@gmail.com'), false);

    const t3Res = await fetch(`${baseUrl}/api/public/players/${pranavId}/analytics?tournamentId=${T3_ID}`);
    assert.equal(t3Res.status, 200);
    const t3Body = await t3Res.json();
    assert.equal(t3Body.overview.wins, 12);
    assert.equal(t3Body.overview.losses, 3);
    assert.equal('email' in t3Body.profile, false);

    const lbRes = await fetch(`${baseUrl}/api/public/leaderboards?sortBy=elo&tournamentId=${T3_ID}`);
    assert.equal(lbRes.status, 200);
    const lbBody = await lbRes.json();
    assert.equal(lbBody.sortBy, 'elo');
    assert.equal(lbBody.tournaments.length, 3);
    assert.equal(lbBody.leaderboard[0].wins, 12);
    assert.equal(lbBody.currentParticipantId, null);
    assert.equal(JSON.stringify(lbBody).includes('@gmail.com'), false);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
  }
});
