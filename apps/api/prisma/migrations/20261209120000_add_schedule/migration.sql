-- A tournament's draft schedule: its days, and when, where and by whom each
-- match is played (RALLY-83). See docs/architecture/scheduling.md.

-- CreateEnum
CREATE TYPE "schedule_status" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateTable
CREATE TABLE "schedules" (
    "id" UUID NOT NULL,
    "tournament_id" UUID NOT NULL,
    "status" "schedule_status" NOT NULL,
    "team_referees" BOOLEAN NOT NULL,
    "max_matches_per_day" INTEGER,
    "generated_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "schedule_days" (
    "schedule_id" UUID NOT NULL,
    "starts_at" TIMESTAMPTZ NOT NULL,
    "ends_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "schedule_days_pkey" PRIMARY KEY ("schedule_id","starts_at")
);

-- CreateTable
CREATE TABLE "schedule_slots" (
    "schedule_id" UUID NOT NULL,
    "match_key" TEXT NOT NULL,
    "division_id" UUID NOT NULL,
    "court" INTEGER,
    "starts_at" TIMESTAMPTZ,
    "ends_at" TIMESTAMPTZ,
    "referee_team_id" UUID,
    "locked" BOOLEAN NOT NULL DEFAULT false,
    "unscheduled_reason" TEXT,

    CONSTRAINT "schedule_slots_pkey" PRIMARY KEY ("schedule_id","match_key")
);

-- CreateIndex
CREATE UNIQUE INDEX "schedules_tournament_id_status_key" ON "schedules"("tournament_id", "status");

-- CreateIndex
CREATE INDEX "schedule_slots_schedule_id_court_starts_at_idx" ON "schedule_slots"("schedule_id", "court", "starts_at");

-- CreateIndex
CREATE INDEX "schedule_slots_division_id_idx" ON "schedule_slots"("division_id");

-- CreateIndex
CREATE INDEX "schedule_slots_referee_team_id_idx" ON "schedule_slots"("referee_team_id");

-- AddForeignKey
ALTER TABLE "schedules" ADD CONSTRAINT "schedules_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_days" ADD CONSTRAINT "schedule_days_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_slots" ADD CONSTRAINT "schedule_slots_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_slots" ADD CONSTRAINT "schedule_slots_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "divisions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_slots" ADD CONSTRAINT "schedule_slots_referee_team_id_fkey" FOREIGN KEY ("referee_team_id") REFERENCES "teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Checks written by hand: Prisma can't declare them.
ALTER TABLE "schedules" ADD CONSTRAINT "schedules_max_matches_per_day_check"
    CHECK ("max_matches_per_day" IS NULL OR "max_matches_per_day" BETWEEN 1 AND 10);
ALTER TABLE "schedule_days" ADD CONSTRAINT "schedule_days_times_check"
    CHECK ("ends_at" > "starts_at");
-- A placed match has a court and both times; a match that didn't fit has none.
ALTER TABLE "schedule_slots" ADD CONSTRAINT "schedule_slots_placed_check"
    CHECK (
        ("court" IS NULL AND "starts_at" IS NULL AND "ends_at" IS NULL)
        OR ("court" >= 1 AND "starts_at" IS NOT NULL AND "ends_at" > "starts_at")
    );
