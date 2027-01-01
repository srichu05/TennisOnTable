ALTER TABLE "tournaments"
ADD COLUMN "stream_url" TEXT,
ADD COLUMN "stream_title" TEXT,
ADD COLUMN "is_public_spectator_enabled" BOOLEAN NOT NULL DEFAULT true;
