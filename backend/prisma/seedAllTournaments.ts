import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { Prisma, PrismaClient, SkillLevel, TournamentType } from '@prisma/client';
import { z } from 'zod';
import {
  PlayerTitle,
  mergeParticipantMetadata,
  recalculateAllAnalytics,
} from '../src/services/playerAnalyticsService.js';
import { MASTER_ORGANIZER_EMAIL } from '../src/config/masterOrganizer.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const seedSchema = z.object({
  tournament: z.object({
    tournamentNumber: z.number().int().min(1).optional(),
    slug: z.string().min(1).optional(),
    name: z.string().min(1),
    shortName: z.string().min(1).optional(),
    startDate: z.string().min(1),
    endDate: z.string().min(1),
    events: z.array(z.string()),
    champions: z.record(z.string(), z.array(z.string())).default({}),
    runnersUp: z.record(z.string(), z.array(z.string())).optional(),
    secondRunnersUp: z.record(z.string(), z.array(z.string())).optional(),
    teams: z
      .record(
        z.string(),
        z.object({
          captain: z.string().optional(),
          members: z.array(z.string()),
        })
      )
      .optional(),
  }),
  players: z.array(
    z.object({
      name: z.string().min(1),
      aliases: z.array(z.string()).default([]),
      isReturningFromT1: z.boolean().optional(),
      isReturning: z.boolean().optional(),
      age: z.number().int().nullable(),
      flat: z.string().nullable(),
      email: z.string().nullable(),
      ageCategories: z.array(z.string()).default([]),
      skillTier: z.string().nullable(),
      registeredEvents: z.array(z.string()).default([]),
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
      isWalkover: z.boolean().optional(),
    })
  ),
  rallyChallenge: z
    .array(
      z.object({
        pair: z.tuple([z.string(), z.string()]),
        round1Status: z.string(),
        round2ShotsIn60s: z.number().int(),
      })
    )
    .default([]),
});

type SeedData = z.infer<typeof seedSchema>;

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

function formatMonthYear(isoDate: string): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function normalizeTournamentMeta(seed: SeedData, fileName: string, fallbackIndex: number) {
  const isJuly2025 =
    fileName === 'bmtt_july_2025_seed.json' ||
    seed.tournament.startDate === '2025-07-25';

  const tournamentNumber =
    seed.tournament.tournamentNumber ?? (isJuly2025 ? 1 : fallbackIndex);
  const slug =
    seed.tournament.slug ??
    (isJuly2025
      ? 'bmtt-1-july-2025'
      : `bmtt-${tournamentNumber}-${seed.tournament.startDate.slice(0, 7)}`);
  const shortName =
    seed.tournament.shortName ??
    (isJuly2025
      ? 'Tournament 1 (Jul 2025)'
      : `Tournament ${tournamentNumber} (${formatMonthYear(seed.tournament.startDate)})`);

  return {
    tournamentNumber,
    slug,
    shortName,
    tournamentCode: `BMTT-${String(tournamentNumber).padStart(2, '0')}`,
  };
}

async function resolveSeedOrganizerId(prisma: PrismaClient): Promise<string> {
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

  const seedOrganizerUserId = 'seed_bmtt_archive_organizer';
  await prisma.profile.upsert({
    where: { user_id: seedOrganizerUserId },
    update: {},
    create: {
      user_id: seedOrganizerUserId,
      email: 'seed@tennisontable.local',
      full_name: 'BMTT Tournament Archive',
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

function expandTeamOrPlayerNames(
  names: string[],
  teams?: Record<string, { captain?: string; members: string[] }>
): string[] {
  if (!teams) return names;
  const teamLookup = new Map<string, string[]>();
  for (const [teamName, roster] of Object.entries(teams)) {
    teamLookup.set(normalizeName(teamName), roster.members);
  }
  const expanded: string[] = [];
  for (const entry of names) {
    const members = teamLookup.get(normalizeName(entry));
    if (members) expanded.push(...members);
    else expanded.push(entry);
  }
  return expanded;
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const seedsDir = resolve(__dirname, 'seeds');
    const files = readdirSync(seedsDir)
      .filter((f) => /^bmtt_.*\.json$/i.test(f))
      .sort();

    if (files.length === 0) {
      throw new Error(`No bmtt_*.json seed files found in ${seedsDir}`);
    }

    const loaded = files
      .map((fileName) => {
        const raw = JSON.parse(readFileSync(resolve(seedsDir, fileName), 'utf-8'));
        return { fileName, seed: seedSchema.parse(raw) };
      })
      .sort((a, b) => {
        const dateDiff = a.seed.tournament.startDate.localeCompare(
          b.seed.tournament.startDate
        );
        if (dateDiff !== 0) return dateDiff;
        return (a.seed.tournament.tournamentNumber ?? 999) - (b.seed.tournament.tournamentNumber ?? 999);
      });

    const organizerId = await resolveSeedOrganizerId(prisma);

    // Load all existing participants once and index by normalized name & aliases
    const existingParticipants = await prisma.participant.findMany();
    const participantByKey = new Map<string, (typeof existingParticipants)[number]>();
    for (const p of existingParticipants) {
      participantByKey.set(normalizeName(p.name), p);
      for (const alias of p.aliases ?? []) {
        participantByKey.set(normalizeName(alias), p);
      }
    }

    const extraTitles = new Map<string, PlayerTitle[]>();
    const addExtraTitle = (pid: string, title: PlayerTitle) => {
      const list = extraTitles.get(pid) ?? [];
      list.push(title);
      extraTitles.set(pid, list);
    };

    const seededSummary: Array<{
      number: number;
      shortName: string;
      players: number;
      matches: number;
      walkovers: number;
    }> = [];

    for (let tIdx = 0; tIdx < loaded.length; tIdx++) {
      const { fileName, seed } = loaded[tIdx];
      const meta = normalizeTournamentMeta(seed, fileName, tIdx + 1);
      console.log(
        `\n[SEED] Processing ${meta.shortName} (${fileName}): ` +
          `${seed.players.length} players, ${seed.matches.length} matches...`
      );

      // 1. Upsert Tournament by slug or canonical name
      let tournament =
        (await prisma.tournament.findUnique({ where: { slug: meta.slug } })) ??
        (await prisma.tournament.findFirst({ where: { name: seed.tournament.name } }));

      if (!tournament) {
        tournament = await prisma.tournament.create({
          data: {
            name: seed.tournament.name,
            tournament_number: meta.tournamentCode,
            tournamentNumber: meta.tournamentNumber,
            slug: meta.slug,
            shortName: meta.shortName,
            teamsJson: seed.tournament.teams
              ? (seed.tournament.teams as unknown as Prisma.InputJsonValue)
              : Prisma.JsonNull,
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
            name: seed.tournament.name,
            tournamentNumber: meta.tournamentNumber,
            slug: meta.slug,
            shortName: meta.shortName,
            ...(seed.tournament.teams
              ? { teamsJson: seed.tournament.teams as unknown as Prisma.InputJsonValue }
              : {}),
            status: 'completed',
            start_date: new Date(seed.tournament.startDate),
            end_date: new Date(seed.tournament.endDate),
            current_participants: seed.players.length,
            max_participants: Math.max(tournament.max_participants, seed.players.length),
          },
        });
      }

      // Compute Rally Challenge best shots for this tournament
      const rallyBestByNormName = new Map<string, number>();
      let bestRallyShots = -1;
      let bestRallyPair: [string, string] | null = null;
      for (const rc of seed.rallyChallenge) {
        if (rc.round2ShotsIn60s > bestRallyShots) {
          bestRallyShots = rc.round2ShotsIn60s;
          bestRallyPair = rc.pair;
        }
        for (const name of rc.pair) {
          const key = normalizeName(name);
          rallyBestByNormName.set(
            key,
            Math.max(rallyBestByNormName.get(key) ?? 0, rc.round2ShotsIn60s)
          );
        }
      }

      // 2. Alias-aware merge of returning players or creation of new players cleanly
      const playerIdByNormName = new Map<string, string>();
      const registerParticipantKeys = (
        record: (typeof existingParticipants)[number],
        extraAliases: string[] = []
      ) => {
        for (const keyName of [record.name, ...(record.aliases ?? []), ...extraAliases]) {
          const k = normalizeName(keyName);
          if (!k) continue;
          participantByKey.set(k, record);
          playerIdByNormName.set(k, record.id);
        }
      };

      for (const p of seed.players) {
        const candidateNames = [p.name, ...(p.aliases ?? [])];
        const normKey = normalizeName(p.name);
        let existing: (typeof existingParticipants)[number] | undefined;
        for (const candidate of candidateNames) {
          const match = participantByKey.get(normalizeName(candidate));
          if (match) {
            existing = match;
            break;
          }
        }
        const rallyBest = rallyBestByNormName.get(normKey) ?? null;

        if (existing) {
          const merged = mergeParticipantMetadata(
            {
              name: existing.name,
              aliases: existing.aliases,
              age: existing.age,
              flat: existing.flat,
              email: existing.email,
              ageCategories: existing.ageCategories,
              skillTier: existing.skillTier,
              registeredEvents: existing.registeredEvents,
              rallyBestShots: existing.rallyBestShots,
            },
            {
              name: p.name,
              aliases: p.aliases,
              age: p.age,
              flat: p.flat,
              email: p.email,
              ageCategories: p.ageCategories,
              skillTier: p.skillTier,
              registeredEvents: p.registeredEvents,
              rallyBestShots: rallyBest,
            }
          );

          const upgradedLabel =
            merged.name !== existing.name ? ` (renamed from "${existing.name}")` : '';
          if (upgradedLabel) {
            console.log(`  [MERGE] Alias-merged "${p.name}"${upgradedLabel}`);
          }

          const updated = await prisma.participant.update({
            where: { id: existing.id },
            data: {
              name: merged.name,
              aliases: merged.aliases,
              age: merged.age,
              flat: merged.flat,
              email: merged.email || makePlaceholderEmail(merged.name),
              ageCategories: merged.ageCategories,
              skillTier: merged.skillTier,
              registeredEvents: merged.registeredEvents,
              skill_level: mapSkillLevel(merged.skillTier),
              preferred_categories: mapPreferredCategories(merged.registeredEvents),
              rallyBestShots: merged.rallyBestShots,
            },
          });

          registerParticipantKeys(updated, [existing.name, p.name, ...(p.aliases ?? [])]);
        } else {
          const initialAliases = Array.from(
            new Set(
              (p.aliases ?? [])
                .map((a) => a.trim())
                .filter((a) => a && normalizeName(a) !== normKey)
            )
          );
          const created = await prisma.participant.create({
            data: {
              name: p.name.trim(),
              aliases: initialAliases,
              email: p.email ? p.email.trim().toLowerCase() : makePlaceholderEmail(p.name),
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
          registerParticipantKeys(created, p.aliases ?? []);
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

      // 4. Upsert all matches idempotently by (tournament_id, matchIndex)
      const sortedMatches = [...seed.matches].sort((a, b) => a.matchIndex - b.matchIndex);
      const teamMemberIdsByNormName = new Map<string, Set<string>>();
      let walkoverCount = 0;

      for (const m of sortedMatches) {
        const isWalkover = Boolean(m.isWalkover);
        if (isWalkover) walkoverCount += 1;

        const side1Ids = m.side1.map((name) => {
          const id = playerIdByNormName.get(normalizeName(name));
          if (!id) throw new Error(`Unknown player on side1 of ${meta.shortName} match #${m.matchIndex}: ${name}`);
          return id;
        });
        const side2Ids = m.side2.map((name) => {
          const id = playerIdByNormName.get(normalizeName(name));
          if (!id) throw new Error(`Unknown player on side2 of ${meta.shortName} match #${m.matchIndex}: ${name}`);
          return id;
        });

        // Collect team rosters from matches when tournament.teams is absent (e.g. Tournament 1)
        if (m.event === 'Teams' && !seed.tournament.teams) {
          const teamMatch = m.stage.match(/^(TEAM\s+[A-Z])\s+vs\s+(TEAM\s+[A-Z])/i);
          if (teamMatch) {
            const t1Key = normalizeName(teamMatch[1]);
            const t2Key = normalizeName(teamMatch[2]);
            if (!teamMemberIdsByNormName.has(t1Key)) teamMemberIdsByNormName.set(t1Key, new Set());
            if (!teamMemberIdsByNormName.has(t2Key)) teamMemberIdsByNormName.set(t2Key, new Set());
            side1Ids.forEach((id) => teamMemberIdsByNormName.get(t1Key)!.add(id));
            side2Ids.forEach((id) => teamMemberIdsByNormName.get(t2Key)!.add(id));
          }
        }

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
          isWalkover,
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

        await prisma.matchParticipant.deleteMany({ where: { matchId: savedMatch.id } });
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

        await prisma.matchSet.deleteMany({ where: { match_id: savedMatch.id } });
        if (!isWalkover && m.sets.length > 0) {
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

      // 5. Build extra explicit titles for Teams, Rally Challenge, and Second Runners-Up
      const awardFromMap = (
        map: Record<string, string[]> | undefined,
        placement: PlayerTitle['placement']
      ) => {
        if (!map) return;
        for (const [event, winners] of Object.entries(map)) {
          if (event === 'Teams') {
            for (const teamOrName of winners) {
              if (seed.tournament.teams) {
                const members = expandTeamOrPlayerNames([teamOrName], seed.tournament.teams);
                for (const memberName of members) {
                  const pid = playerIdByNormName.get(normalizeName(memberName));
                  if (pid) {
                    addExtraTitle(pid, {
                      tournamentId: tournament.id,
                      tournamentNumber: meta.tournamentNumber,
                      tournamentShortName: meta.shortName,
                      tournamentName: seed.tournament.name,
                      event: 'Teams',
                      placement,
                    });
                  }
                }
              } else {
                const memberIds = teamMemberIdsByNormName.get(normalizeName(teamOrName));
                if (memberIds) {
                  for (const pid of memberIds) {
                    addExtraTitle(pid, {
                      tournamentId: tournament.id,
                      tournamentNumber: meta.tournamentNumber,
                      tournamentShortName: meta.shortName,
                      tournamentName: seed.tournament.name,
                      event: 'Teams',
                      placement,
                    });
                  }
                }
              }
            }
          } else if (placement === 'SECOND_RUNNER_UP') {
            for (const winnerName of winners) {
              const pid = playerIdByNormName.get(normalizeName(winnerName));
              if (pid) {
                addExtraTitle(pid, {
                  tournamentId: tournament.id,
                  tournamentNumber: meta.tournamentNumber,
                  tournamentShortName: meta.shortName,
                  tournamentName: seed.tournament.name,
                  event,
                  placement,
                });
              }
            }
          }
        }
      };

      awardFromMap(seed.tournament.champions, 'CHAMPION');
      awardFromMap(seed.tournament.runnersUp, 'RUNNER_UP');
      awardFromMap(seed.tournament.secondRunnersUp, 'SECOND_RUNNER_UP');

      if (bestRallyPair) {
        const [pAName, pBName] = bestRallyPair;
        const pAId = playerIdByNormName.get(normalizeName(pAName));
        const pBId = playerIdByNormName.get(normalizeName(pBName));
        if (pAId) {
          addExtraTitle(pAId, {
            tournamentId: tournament.id,
            tournamentNumber: meta.tournamentNumber,
            tournamentShortName: meta.shortName,
            tournamentName: seed.tournament.name,
            event: 'Rally Challenge',
            placement: 'CHAMPION',
            partnerName: pBName,
          });
        }
        if (pBId) {
          addExtraTitle(pBId, {
            tournamentId: tournament.id,
            tournamentNumber: meta.tournamentNumber,
            tournamentShortName: meta.shortName,
            tournamentName: seed.tournament.name,
            event: 'Rally Challenge',
            placement: 'CHAMPION',
            partnerName: pAName,
          });
        }
      }

      seededSummary.push({
        number: meta.tournamentNumber,
        shortName: meta.shortName,
        players: seed.players.length,
        matches: seed.matches.length,
        walkovers: walkoverCount,
      });
    }

    // 6. Replay continuous cross-tournament Elo + rebuild all titles and stats
    const result = await recalculateAllAnalytics(prisma, extraTitles);
    const totalTournaments = await prisma.tournament.count();
    const totalPlayers = await prisma.participant.count();
    const totalMatches = await prisma.match.count();
    const totalWalkovers = await prisma.match.count({ where: { isWalkover: true } });

    console.log('\n=== Multi-Tournament Career Seed Complete ===');
    for (const s of seededSummary) {
      console.log(
        `  T${s.number} ${s.shortName}: ${s.players} players, ${s.matches} matches (${s.walkovers} walkovers)`
      );
    }
    console.log(`  Total tournaments in DB: ${totalTournaments}`);
    console.log(`  Total unique players:    ${totalPlayers}`);
    console.log(`  Total matches in DB:     ${totalMatches} (${totalWalkovers} walkovers)`);
    console.log(`  Elo snapshots built:     ${result.ratingSnapshots}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('[MULTI-SEED ERROR]', err);
  process.exit(1);
});
