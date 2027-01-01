CREATE TYPE "organizer_access_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'REVOKED');

CREATE TABLE "organizer_access" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" TEXT NOT NULL,
    "clerk_user_id" TEXT,
    "display_name" TEXT,
    "note" TEXT,
    "status" "organizer_access_status" NOT NULL DEFAULT 'PENDING',
    "requested_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMPTZ(6),
    "reviewed_by_email" TEXT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organizer_access_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "organizer_access_email_key" ON "organizer_access"("email");
CREATE UNIQUE INDEX "organizer_access_clerk_user_id_key" ON "organizer_access"("clerk_user_id");
CREATE INDEX "idx_organizer_access_status" ON "organizer_access"("status");
