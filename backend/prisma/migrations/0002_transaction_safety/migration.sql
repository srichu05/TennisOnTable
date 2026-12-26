ALTER TABLE "tournaments"
ADD COLUMN "creation_key" UUID;

CREATE UNIQUE INDEX "idx_tournaments_organizer_creation_key"
ON "tournaments"("organizer_id", "creation_key");

CREATE TABLE "tournament_counters" (
    "year" INTEGER NOT NULL,
    "last_number" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "tournament_counters_pkey" PRIMARY KEY ("year"),
    CONSTRAINT "tournament_counters_last_number_check" CHECK ("last_number" >= 0)
);

INSERT INTO "tournament_counters" ("year", "last_number")
SELECT split_part("tournament_number", '-', 1)::INTEGER,
       MAX(split_part("tournament_number", '-', 2)::INTEGER)
FROM "tournaments"
WHERE "tournament_number" ~ '^[0-9]{4}-[0-9]+$'
GROUP BY split_part("tournament_number", '-', 1)::INTEGER;

CREATE TABLE "match_commands" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "match_id" UUID NOT NULL,
    "idempotency_key" UUID NOT NULL,
    "command_type" TEXT NOT NULL,
    "result" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "match_commands_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "match_commands_match_id_fkey"
        FOREIGN KEY ("match_id") REFERENCES "matches"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "idx_match_commands_match_idempotency"
ON "match_commands"("match_id", "idempotency_key");

CREATE INDEX "idx_match_commands_match"
ON "match_commands"("match_id");
