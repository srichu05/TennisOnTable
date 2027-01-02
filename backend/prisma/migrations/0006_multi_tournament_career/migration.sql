ALTER TABLE "participants"
ADD COLUMN "aliases" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "tournaments"
ADD COLUMN "tournament_edition" INTEGER,
ADD COLUMN "slug" TEXT,
ADD COLUMN "short_name" TEXT,
ADD COLUMN "teams_json" JSONB;

CREATE UNIQUE INDEX "tournaments_slug_key" ON "tournaments"("slug");

ALTER TABLE "matches"
ADD COLUMN "is_walkover" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "player_rating_history"
ADD COLUMN "tournament_id" UUID;

ALTER TABLE "player_rating_history"
ADD CONSTRAINT "player_rating_history_tournament_id_fkey"
FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "idx_player_rating_history_participant_tournament_played"
ON "player_rating_history"("participant_id", "tournament_id", "played_at");
