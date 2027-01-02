ALTER TABLE "participants"
ADD COLUMN "clerk_user_id" TEXT,
ADD COLUMN "flat" TEXT,
ADD COLUMN "age" INTEGER,
ADD COLUMN "age_categories" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "skill_tier" TEXT,
ADD COLUMN "registered_events" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "elo_rating" INTEGER NOT NULL DEFAULT 1200,
ADD COLUMN "peak_elo" INTEGER NOT NULL DEFAULT 1200,
ADD COLUMN "rally_best_shots" INTEGER,
ADD COLUMN "titles_json" JSONB;

CREATE UNIQUE INDEX "participants_clerk_user_id_key" ON "participants"("clerk_user_id");
CREATE INDEX "idx_participants_elo" ON "participants"("elo_rating");

ALTER TABLE "matches"
ADD COLUMN "match_index" INTEGER,
ADD COLUMN "event_name" TEXT,
ADD COLUMN "format" TEXT,
ADD COLUMN "stage" TEXT,
ADD COLUMN "played_at" TIMESTAMPTZ(6),
ADD COLUMN "sets_json" JSONB;

CREATE UNIQUE INDEX "idx_matches_tournament_match_index" ON "matches"("tournament_id", "match_index");

CREATE TABLE "match_participants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "match_id" UUID NOT NULL,
    "participant_id" UUID NOT NULL,
    "side" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_participants_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "match_participants_match_id_fkey"
        FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "match_participants_participant_id_fkey"
        FOREIGN KEY ("participant_id") REFERENCES "participants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "idx_match_participants_unique" ON "match_participants"("match_id", "participant_id");
CREATE INDEX "idx_match_participants_participant" ON "match_participants"("participant_id");
CREATE INDEX "idx_match_participants_match_side" ON "match_participants"("match_id", "side");

CREATE TABLE "player_rating_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "participant_id" UUID NOT NULL,
    "match_id" UUID NOT NULL,
    "event_name" TEXT,
    "rating_before" INTEGER NOT NULL,
    "rating_after" INTEGER NOT NULL,
    "delta" INTEGER NOT NULL,
    "played_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "player_rating_history_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "player_rating_history_participant_id_fkey"
        FOREIGN KEY ("participant_id") REFERENCES "participants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "player_rating_history_match_id_fkey"
        FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "idx_player_rating_history_unique" ON "player_rating_history"("participant_id", "match_id");
CREATE INDEX "idx_player_rating_history_participant_played" ON "player_rating_history"("participant_id", "played_at");
