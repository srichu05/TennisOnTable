-- CreateEnum
CREATE TYPE "app_role" AS ENUM ('organizer', 'participant');

-- CreateEnum
CREATE TYPE "tournament_type" AS ENUM ('singles', 'doubles', 'teams');

-- CreateEnum
CREATE TYPE "tournament_status" AS ENUM ('draft', 'active', 'completed', 'cancelled');

-- CreateEnum
CREATE TYPE "match_status" AS ENUM ('scheduled', 'in_progress', 'paused', 'completed', 'cancelled');

-- CreateEnum
CREATE TYPE "skill_level" AS ENUM ('beginner', 'intermediate', 'advanced', 'professional');

-- CreateEnum
CREATE TYPE "registration_status" AS ENUM ('registered', 'confirmed', 'withdrawn');

-- CreateTable
CREATE TABLE "profiles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" TEXT NOT NULL,
    "email" TEXT,
    "full_name" TEXT,
    "avatar_url" TEXT,
    "phone" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" TEXT NOT NULL,
    "role" "app_role" NOT NULL DEFAULT 'participant',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" TEXT NOT NULL,
    "skill_level" "skill_level" NOT NULL DEFAULT 'intermediate',
    "notifications" JSONB NOT NULL DEFAULT '{"matchReminders":true,"scoreUpdates":true,"tournamentUpdates":false,"emailNotifications":true,"pushNotifications":true}',
    "tournament_defaults" JSONB NOT NULL DEFAULT '{"pointsPerSet":"11","setsPerMatch":"5","defaultTournamentType":"singles"}',
    "appearance" JSONB NOT NULL DEFAULT '{"theme":"system","accentColor":"blue","compactMode":false}',
    "shortcuts" JSONB NOT NULL DEFAULT '{"enableKeyboardShortcuts":true,"soundEffects":true,"vibration":true}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "user_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "participants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "avatar_url" TEXT,
    "skill_level" "skill_level" NOT NULL DEFAULT 'beginner',
    "preferred_categories" "tournament_type"[] DEFAULT ARRAY['singles']::"tournament_type"[],
    "matches_played" INTEGER NOT NULL DEFAULT 0,
    "matches_won" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tournaments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "tournament_number" TEXT NOT NULL,
    "type" "tournament_type" NOT NULL DEFAULT 'singles',
    "status" "tournament_status" NOT NULL DEFAULT 'draft',
    "points_per_set" INTEGER NOT NULL DEFAULT 11 CHECK ("points_per_set" IN (11, 21)),
    "number_of_sets" INTEGER NOT NULL DEFAULT 3 CHECK ("number_of_sets" IN (3, 5, 7)),
    "max_participants" INTEGER NOT NULL DEFAULT 16 CHECK ("max_participants" BETWEEN 2 AND 256),
    "current_participants" INTEGER NOT NULL DEFAULT 0,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "organizer_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tournaments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "valid_dates" CHECK ("end_date" >= "start_date")
);

-- CreateTable
CREATE TABLE "tournament_participants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tournament_id" UUID NOT NULL,
    "participant_id" UUID NOT NULL,
    "registration_date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "registration_status" NOT NULL DEFAULT 'registered',
    "seed_number" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tournament_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teams" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "tournament_id" UUID NOT NULL,
    "captain_id" UUID NOT NULL,
    "matches_played" INTEGER NOT NULL DEFAULT 0,
    "matches_won" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_members" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "team_id" UUID NOT NULL,
    "participant_id" UUID NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 1,
    "is_substitute" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "team_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "matches" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tournament_id" UUID NOT NULL,
    "round" TEXT NOT NULL,
    "match_order" INTEGER NOT NULL DEFAULT 1,
    "player1_id" UUID,
    "player2_id" UUID,
    "team1_id" UUID,
    "team2_id" UUID,
    "winner_id" TEXT,
    "status" "match_status" NOT NULL DEFAULT 'scheduled',
    "scheduled_time" TIMESTAMPTZ(6),
    "actual_start_time" TIMESTAMPTZ(6),
    "end_time" TIMESTAMPTZ(6),
    "court" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_sets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "match_id" UUID NOT NULL,
    "set_number" INTEGER NOT NULL,
    "player1_score" INTEGER NOT NULL DEFAULT 0,
    "player2_score" INTEGER NOT NULL DEFAULT 0,
    "winner_id" TEXT,
    "duration_seconds" INTEGER,
    "started_at" TIMESTAMPTZ(6),
    "ended_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_points" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "match_id" UUID NOT NULL,
    "set_id" UUID NOT NULL,
    "point_number" INTEGER NOT NULL,
    "scorer" TEXT NOT NULL CHECK ("scorer" IN ('player1', 'player2')),
    "player1_score_after" INTEGER NOT NULL,
    "player2_score_after" INTEGER NOT NULL,
    "is_deuce" BOOLEAN NOT NULL DEFAULT false,
    "timestamp" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_points_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activities" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "type" TEXT NOT NULL CHECK ("type" IN ('match_completed', 'tournament_created', 'participant_registered', 'match_started')),
    "description" TEXT NOT NULL,
    "tournament_id" UUID,
    "match_id" UUID,
    "created_by" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "profiles_user_id_key" ON "profiles"("user_id");
CREATE INDEX "idx_profiles_user_id" ON "profiles"("user_id");

-- CreateIndex
CREATE INDEX "idx_user_roles_user_id" ON "user_roles"("user_id");
CREATE INDEX "idx_user_roles_role" ON "user_roles"("role");
CREATE UNIQUE INDEX "user_roles_user_id_role_key" ON "user_roles"("user_id", "role");

-- CreateIndex
CREATE UNIQUE INDEX "user_settings_user_id_key" ON "user_settings"("user_id");
CREATE INDEX "idx_user_settings_user_id" ON "user_settings"("user_id");

-- CreateIndex
CREATE INDEX "idx_participants_user" ON "participants"("user_id");
CREATE INDEX "idx_participants_skill" ON "participants"("skill_level");

-- CreateIndex
CREATE UNIQUE INDEX "tournaments_tournament_number_key" ON "tournaments"("tournament_number");
CREATE INDEX "idx_tournaments_organizer" ON "tournaments"("organizer_id");
CREATE INDEX "idx_tournaments_status" ON "tournaments"("status");
CREATE INDEX "idx_tournaments_dates" ON "tournaments"("start_date", "end_date");

-- CreateIndex
CREATE INDEX "idx_tournament_participants_tournament" ON "tournament_participants"("tournament_id");
CREATE INDEX "idx_tournament_participants_participant" ON "tournament_participants"("participant_id");
CREATE UNIQUE INDEX "tournament_participants_tournament_id_participant_id_key" ON "tournament_participants"("tournament_id", "participant_id");

-- CreateIndex
CREATE INDEX "idx_teams_tournament" ON "teams"("tournament_id");
CREATE UNIQUE INDEX "teams_tournament_id_name_key" ON "teams"("tournament_id", "name");

-- CreateIndex
CREATE INDEX "idx_team_members_team" ON "team_members"("team_id");
CREATE UNIQUE INDEX "team_members_team_id_participant_id_key" ON "team_members"("team_id", "participant_id");
CREATE UNIQUE INDEX "team_members_team_id_position_key" ON "team_members"("team_id", "position");

-- CreateIndex
CREATE INDEX "idx_matches_tournament" ON "matches"("tournament_id");
CREATE INDEX "idx_matches_status" ON "matches"("status");
CREATE INDEX "idx_matches_scheduled" ON "matches"("scheduled_time");
CREATE INDEX "idx_matches_status_tournament" ON "matches"("status", "tournament_id");

-- CreateIndex
CREATE INDEX "idx_match_sets_match" ON "match_sets"("match_id");
CREATE INDEX "idx_match_sets_match_set" ON "match_sets"("match_id", "set_number");
CREATE UNIQUE INDEX "match_sets_match_id_set_number_key" ON "match_sets"("match_id", "set_number");

-- CreateIndex
CREATE INDEX "idx_match_points_match" ON "match_points"("match_id");
CREATE INDEX "idx_match_points_set" ON "match_points"("set_id");
CREATE INDEX "idx_match_points_match_set" ON "match_points"("match_id", "set_id");

-- CreateIndex
CREATE INDEX "idx_activities_tournament" ON "activities"("tournament_id");
CREATE INDEX "idx_activities_created" ON "activities"("created_at" DESC);

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participants" ADD CONSTRAINT "participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournaments" ADD CONSTRAINT "tournaments_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournament_participants" ADD CONSTRAINT "tournament_participants_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournament_participants" ADD CONSTRAINT "tournament_participants_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "participants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_captain_id_fkey" FOREIGN KEY ("captain_id") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "participants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_player1_id_fkey" FOREIGN KEY ("player1_id") REFERENCES "participants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_player2_id_fkey" FOREIGN KEY ("player2_id") REFERENCES "participants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_team1_id_fkey" FOREIGN KEY ("team1_id") REFERENCES "teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_team2_id_fkey" FOREIGN KEY ("team2_id") REFERENCES "teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_sets" ADD CONSTRAINT "match_sets_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_points" ADD CONSTRAINT "match_points_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_points" ADD CONSTRAINT "match_points_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "match_sets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "profiles"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
