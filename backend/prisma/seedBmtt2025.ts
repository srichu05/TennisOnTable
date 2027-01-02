import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { Prisma, PrismaClient, SkillLevel, TournamentType } from '@prisma/client';
import { z } from 'zod';
import {
  PlayerTitle,
  recalculateAllAnalytics,
} from '../src/services/playerAnalyticsService.js';
import { MASTER_ORGANIZER_EMAIL } from '../src/config/masterOrganizer.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const seedSchema = z.object({
  tournament: z.object({
    name: z.string().min(1),
    startDate: z.string().min(1),
    endDate: z.string().min(1),
    events: z.array(z.string()),
    champions: z.record(z.string(), z.array(z.string())),
  }),
  players: z.array(
    z.object({
      name: z.string().min(1),
      age: z.number().int().nullable(),
      flat: z.string().nullable(),
      email: z.string().nullable(),
      ageCategories: z.array(z.string()),
      skillTier: z.string().nullable(),
      registeredEvents: z.array(z.string()),
    })
  ),
  matches: z.array(
    z.object({
      matchIndex: z.number().int().min(1),
      event: z.string().min(1),
      format: z.enum(['Singles', 'Doubles', 'Mixed Doubles', 'Teams']),
      stage: z.string().min(1),
      date: z.string().min(1),
      side1: z.array(z.string().min(1)).min(1),
      side2: z.array(z.string().min(1)).min(1),
      sets: z.array(z.tuple([z.number().int(), z.number().int()])),
      side1SetsWon: z.number().int(),
      side2SetsWon: z.number().int(),
      winnerSide: z.union([z.literal(1), z.literal(2)]),
      winners: z.array(z.string()),
      losers: z.array(z.string()),
    })
  ),
  rallyChallenge: z.array(
    z.object({
      pair: z.tuple([z.string(), z.string()]),
      round1Status: z.string(),
      round2ShotsIn60s: z.number().int(),
    })
  ),
});

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function mapSkillLevel(skillTier: string | null): SkillLevel {
  const norm = (skillTier || '').trim().toLowerCase();
  if (norm === 'professional') return 'professional';
  if (norm === 'advanced') return 'advanced';
  if (norm === 'intermediate') return 'intermediate';
  return 'beginner';
}

function mapPreferredCategories(registeredEvents: string[]): TournamentType[] {
  const set = new Set<TournamentType>();
  for (const event of registeredEvents) {
    const norm = event.toLowerCase();
    if (norm.includes('team')) set.add('teams');
    else if (norm.includes('double')) set.add('doubles');
    else if (norm.includes('single')) set.add('singles');
  }
  return set.size > 0 ? Array.from(set) : ['singles'];
}

function makePlaceholderEmail(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
  return `${slug || 'player'}@placeholder.tennisontable.local`;
}

async function resolveSeedOrganizerId(prisma: PrismaClient): Promise<string> {
  // Prefer existing Master Organizer profile, else any organizer, else create system seed profile
  const masterProfile = await prisma.profile.findFirst({
    where: { email: { equals: MASTER_ORGANIZER_EMAIL, mode: 'insensitive' } },
    select: { user_id: true },
  });
  if (masterProfile) return masterProfile.user_id;

  const anyOrganizer = await prisma.userRole.findFirst({
    where: { role: 'organizer' },
    select: { user_id: true },
  });
  if (anyOrganizer) return anyOrganizer.user_id;

  const seedOrganizerUserId = 'seed_bmtt_2025_organizer';
  await prisma.profile.upsert({
    where: { user_id: seedOrganizerUserId },
    update: {},
    create: {
      user_id: seedOrganizerUserId,
      email: 'seed@tennisontable.local',
      full_name: 'BMTT 2025 Archive',
    },
  });
  await prisma.userRole.upsert({
    where: {
      user_id_role: {
        user_id: seedOrganizerUserId,
        role: 'organizer',
      },
    },
    update: {},
    create: {
      user_id: seedOrganizerUserId,
      role: 'organizer',
    },
  });
  return seedOrganizerUserId;
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const seedPath = resolve(__dirname, 'seeds', 'bmtt_july_2025_seed.json');
    const raw = JSON.parse(readFileSync(seedPath, 'utf-8'));
    const seed = seedSchema.parse(raw);

    console.log(
      `[SEED] Loaded ${seed.players.length} players, ${seed.matches.length} matches, ` +
        `${seed.rallyChallenge.length} rally challenge pairs.`
    );

    const organizerId = await resolveSeedOrganizerId(prisma);

    // 1. Upsert Tournament by canonical name
    let tournament = await prisma.tournament.findFirst({
      where: { name: seed.tournament.name },
    });
    if (!tournament) {
      tournament = await prisma.tournament.create({
        data: {
          name: seed.tournament.name,
          tournament_number: '2025-BMTT-01',
          type: 'singles',
          status: 'completed',
          points_per_set: 11,
          number_of_sets: 3,
          max_participants: Math.max(seed.players.length, 64),
          current_participants: seed.players.length,
          start_date: new Date(seed.tournament.startDate),
          end_date: new Date(seed.tournament.endDate),
          organizer_id: organizerId,
          is_public_spectator_enabled: true,
        },
      });
    } else {
      tournament = await prisma.tournament.update({
        where: { id: tournament.id },
        data: {
          status: 'completed',
          start_date: new Date(seed.tournament.startDate),
          end_date: new Date(seed.tournament.endDate),
          current_participants: seed.players.length,
          max_participants: Math.max(tournament.max_participants, seed.players.length),
        },
      });
    }

    // Compute Rally Challenge best shots per player
    const rallyBestByPlayer = new Map<string, number>();
    let bestRallyShots = -1;
    let bestRallyPair: [string, string] | null = null;
    for (const rc of seed.rallyChallenge) {
      if (rc.round2ShotsIn60s > bestRallyShots) {
        bestRallyShots = rc.round2ShotsIn60s;
        bestRallyPair = rc.pair;
      }
      for (const name of rc.pair) {
        const key = normalizeName(name);
        const prev = rallyBestByPlayer.get(key) ?? 0;
        if (rc.round2ShotsIn60s > prev) {
          rallyBestByPlayer.set(key, rc.round2ShotsIn60s);
        }
      }
    }

    // 2. Upsert all 39 players idempotently by normalized canonical name
    const existingParticipants = await prisma.participant.findMany();
    const participantByNormName = new Map<string, (typeof existingParticipants)[number]>();
    for (const p of existingParticipants) {
      participantByNormName.set(normalizeName(p.name), p);
    }

    const playerIdByNormName = new Map<string, string>();
    const playerNameById = new Map<string, string>();

    for (const p of seed.players) {
      const normKey = normalizeName(p.name);
      const existing = participantByNormName.get(normKey);
      const rallyBest = rallyBestByPlayer.get(normKey) ?? null;
      const email = p.email ? p.email.trim().toLowerCase() : makePlaceholderEmail(p.name);

      if (existing) {
        const updated = await prisma.participant.update({
          where: { id: existing.id },
          data: {
            name: p.name.trim(),
            email: existing.email || email,
            flat: p.flat,
            age: p.age,
            ageCategories: p.ageCategories,
            skillTier: p.skillTier,
            registeredEvents: p.registeredEvents,
            skill_level: mapSkillLevel(p.skillTier),
            preferred_categories: mapPreferredCategories(p.registeredEvents),
            rallyBestShots:
              rallyBest !== null
                ? Math.max(existing.rallyBestShots ?? 0, rallyBest)
                : existing.rallyBestShots,
          },
        });
        playerIdByNormName.set(normKey, updated.id);
        playerNameById.set(updated.id, updated.name);
      } else {
        const created = await prisma.participant.create({
          data: {
            name: p.name.trim(),
            email,
            flat: p.flat,
            age: p.age,
            ageCategories: p.ageCategories,
            skillTier: p.skillTier,
            registeredEvents: p.registeredEvents,
            skill_level: mapSkillLevel(p.skillTier),
            preferred_categories: mapPreferredCategories(p.registeredEvents),
            rallyBestShots: rallyBest,
          },
        });
        participantByNormName.set(normKey, created);
        playerIdByNormName.set(normKey, created.id);
        playerNameById.set(created.id, created.name);
      }
    }

    // 3. Upsert TournamentParticipant registrations
    for (const participantId of playerIdByNormName.values()) {
      await prisma.tournamentParticipant.upsert({
        where: {
          tournament_id_participant_id: {
            tournament_id: tournament.id,
            participant_id: participantId,
          },
        },
        update: { status: 'confirmed' },
        create: {
          tournament_id: tournament.id,
          participant_id: participantId,
          status: 'confirmed',
        },
      });
    }

    // 4. Upsert all 110 matches by (tournament_id, matchIndex) + MatchSet + MatchParticipant
    const sortedMatches = [...seed.matches].sort((a, b) => a.matchIndex - b.matchIndex);
    const championTeamNames = new Set(
      (seed.tournament.champions.Teams ?? []).map((t) => t.trim().toUpperCase())
    );
    const teamChampionPlayerIds = new Set<string>();

    for (const m of sortedMatches) {
      const side1Ids = m.side1.map((name) => {
        const id = playerIdByNormName.get(normalizeName(name));
        if (!id) throw new Error(`Unknown player on side1 of match #${m.matchIndex}: ${name}`);
        return id;
      });
      const side2Ids = m.side2.map((name) => {
        const id = playerIdByNormName.get(normalizeName(name));
        if (!id) throw new Error(`Unknown player on side2 of match #${m.matchIndex}: ${name}`);
        return id;
      });

      // Track players belonging to the champion team (e.g., TEAM A)
      if (m.event === 'Teams') {
        const stageUpper = m.stage.toUpperCase();
        for (const champTeam of championTeamNames) {
          if (stageUpper.startsWith(`${champTeam} VS`)) {
            side1Ids.forEach((id) => teamChampionPlayerIds.add(id));
          } else if (stageUpper.includes(`VS ${champTeam}`)) {
            side2Ids.forEach((id) => teamChampionPlayerIds.add(id));
          }
        }
      }

      // Preserve exact chronological ordering via playedAt + matchIndex
      const playedAt = new Date(`${m.date}T12:00:00.000Z`);
      playedAt.setSeconds(m.matchIndex);

      const matchData = {
        tournament_id: tournament.id,
        round: `${m.event} · ${m.stage}`,
        match_order: m.matchIndex,
        matchIndex: m.matchIndex,
        eventName: m.event,
        format: m.format,
        stage: m.stage,
        playedAt,
        setsJson: m.sets as unknown as Prisma.InputJsonValue,
        player1_id: side1Ids[0],
        player2_id: side2Ids[0],
        winner_id: m.winnerSide === 1 ? 'player1' : 'player2',
        status: 'completed' as const,
        scheduled_time: playedAt,
        actual_start_time: playedAt,
        end_time: playedAt,
      };

      const savedMatch = await prisma.match.upsert({
        where: {
          tournament_id_matchIndex: {
            tournament_id: tournament.id,
            matchIndex: m.matchIndex,
          },
        },
        update: matchData,
        create: matchData,
      });

      // Replace MatchParticipant join records cleanly
      await prisma.matchParticipant.deleteMany({
        where: { matchId: savedMatch.id },
      });
      await prisma.matchParticipant.createMany({
        data: [
          ...side1Ids.map((pid, idx) => ({
            matchId: savedMatch.id,
            participantId: pid,
            side: 1,
            position: idx + 1,
          })),
          ...side2Ids.map((pid, idx) => ({
            matchId: savedMatch.id,
            participantId: pid,
            side: 2,
            position: idx + 1,
          })),
        ],
        skipDuplicates: true,
      });

      // Replace MatchSet records cleanly
      await prisma.matchSet.deleteMany({
        where: { match_id: savedMatch.id },
      });
      if (m.sets.length > 0) {
        await prisma.matchSet.createMany({
          data: m.sets.map(([p1Score, p2Score], idx) => ({
            match_id: savedMatch.id,
            set_number: idx + 1,
            player1_score: p1Score,
            player2_score: p2Score,
            winner_id: p1Score > p2Score ? 'player1' : p2Score > p1Score ? 'player2' : null,
            started_at: playedAt,
            ended_at: playedAt,
          })),
        });
      }
    }

    // 5. Build extra titles for Teams & Rally Challenge champions
    const extraTitles = new Map<string, PlayerTitle[]>();
    const addExtraTitle = (pid: string, title: PlayerTitle) => {
      const list = extraTitles.get(pid) ?? [];
      list.push(title);
      extraTitles.set(pid, list);
    };

    for (const pid of teamChampionPlayerIds) {
      addExtraTitle(pid, {
        tournamentName: seed.tournament.name,
        event: 'Teams',
        placement: 'CHAMPION',
      });
    }

    if (bestRallyPair) {
      const [pAName, pBName] = bestRallyPair;
      const pAId = playerIdByNormName.get(normalizeName(pAName));
      const pBId = playerIdByNormName.get(normalizeName(pBName));
      if (pAId) {
        addExtraTitle(pAId, {
          tournamentName: seed.tournament.name,
          event: 'Rally Challenge',
          placement: 'CHAMPION',
          partnerName: pBName,
        });
      }
      if (pBId) {
        addExtraTitle(pBId, {
          tournamentName: seed.tournament.name,
          event: 'Rally Challenge',
          placement: 'CHAMPION',
          partnerName: pAName,
        });
      }
    }

    // 6. Replay Elo chronologically + compute all titles + career stats
    const result = await recalculateAllAnalytics(prisma, extraTitles);

    const dbPlayersCount = await prisma.participant.count();
    const dbMatchesCount = await prisma.match.count({
      where: { tournament_id: tournament.id },
    });

    console.log('\n=== BMTT July 2025 Seed Complete ===');
    console.log(`  Tournament:       ${tournament.name} (${tournament.id})`);
    console.log(`  Players seeded:   ${seed.players.length} (total in DB: ${dbPlayersCount})`);
    console.log(`  Matches seeded:   ${dbMatchesCount}`);
    console.log(`  Elo snapshots:    ${result.ratingSnapshots}`);
    console.log(`  Players updated:  ${result.playersUpdated}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('[SEED ERROR]', err);
  process.exit(1);
});
