-- Game set up: a division's pools, its team assignment and seeds, and its
-- playoff (RALLY-79, RALLY-81).

-- CreateEnum
CREATE TYPE "pool_format" AS ENUM ('NORMAL', 'CROSS_POOL');

-- CreateEnum
CREATE TYPE "playoff_round" AS ENUM ('ROUND_OF_16', 'QUARTERFINAL', 'SEMIFINAL', 'FINAL');

-- AlterTable
ALTER TABLE "divisions" ADD COLUMN     "pool_format" "pool_format" NOT NULL DEFAULT 'NORMAL';

-- CreateTable
CREATE TABLE "pools" (
    "id" UUID NOT NULL,
    "division_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "name_key" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "team_count" INTEGER NOT NULL,
    "sets_per_match" INTEGER NOT NULL,
    "points_to_win" INTEGER NOT NULL,
    "point_cap" INTEGER,
    "timeouts_per_team" INTEGER NOT NULL,
    "timeout_seconds" INTEGER NOT NULL,
    "changeover_minutes" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "pools_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pool_teams" (
    "pool_id" UUID NOT NULL,
    "division_id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "seed" INTEGER NOT NULL,

    CONSTRAINT "pool_teams_pkey" PRIMARY KEY ("pool_id","team_id")
);

-- CreateTable
CREATE TABLE "playoffs" (
    "division_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "team_count" INTEGER NOT NULL,
    "third_place_game" BOOLEAN NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "playoffs_pkey" PRIMARY KEY ("division_id")
);

-- CreateTable
CREATE TABLE "playoff_round_formats" (
    "division_id" UUID NOT NULL,
    "round" "playoff_round" NOT NULL,
    "sets_per_match" INTEGER NOT NULL,
    "points_to_win" INTEGER NOT NULL,
    "point_cap" INTEGER,
    "timeouts_per_team" INTEGER NOT NULL,
    "timeout_seconds" INTEGER NOT NULL,
    "changeover_minutes" INTEGER NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "playoff_round_formats_pkey" PRIMARY KEY ("division_id","round")
);

-- CreateIndex
CREATE UNIQUE INDEX "pools_division_id_name_key_key" ON "pools"("division_id", "name_key");

-- CreateIndex
CREATE UNIQUE INDEX "pools_division_id_position_key" ON "pools"("division_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "pools_id_division_id_key" ON "pools"("id", "division_id");

-- CreateIndex
CREATE UNIQUE INDEX "pool_teams_team_id_key" ON "pool_teams"("team_id");

-- CreateIndex
CREATE UNIQUE INDEX "pool_teams_pool_id_seed_key" ON "pool_teams"("pool_id", "seed");

-- CreateIndex
CREATE UNIQUE INDEX "teams_id_division_id_key" ON "teams"("id", "division_id");

-- AddForeignKey
ALTER TABLE "pools" ADD CONSTRAINT "pools_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "divisions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pool_teams" ADD CONSTRAINT "pool_teams_pool_id_division_id_fkey" FOREIGN KEY ("pool_id", "division_id") REFERENCES "pools"("id", "division_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pool_teams" ADD CONSTRAINT "pool_teams_team_id_division_id_fkey" FOREIGN KEY ("team_id", "division_id") REFERENCES "teams"("id", "division_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playoffs" ADD CONSTRAINT "playoffs_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "divisions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playoff_round_formats" ADD CONSTRAINT "playoff_round_formats_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "divisions"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Written by hand (Prisma can't describe checks). The API checks the same
-- rules with apps/shared/game-setup.ts; these keep the data valid even if a
-- bug or a manual edit slips past it.
ALTER TABLE "pools" ADD CONSTRAINT "pools_name_check"
    CHECK (char_length("name") BETWEEN 1 AND 30 AND "name" = btrim("name"));
ALTER TABLE "pools" ADD CONSTRAINT "pools_position_check" CHECK ("position" >= 0);
ALTER TABLE "pools" ADD CONSTRAINT "pools_team_count_check" CHECK ("team_count" >= 2);
ALTER TABLE "pool_teams" ADD CONSTRAINT "pool_teams_seed_check" CHECK ("seed" >= 1);
ALTER TABLE "playoffs" ADD CONSTRAINT "playoffs_name_check"
    CHECK (char_length("name") BETWEEN 1 AND 40 AND "name" = btrim("name"));
ALTER TABLE "playoffs" ADD CONSTRAINT "playoffs_team_count_check"
    CHECK ("team_count" IN (2, 4, 8, 16));
-- Two semifinals are needed for a third place game.
ALTER TABLE "playoffs" ADD CONSTRAINT "playoffs_third_place_check"
    CHECK (NOT "third_place_game" OR "team_count" >= 4);

-- The match format, the same in pools and playoff rounds.
ALTER TABLE "pools" ADD CONSTRAINT "pools_match_format_check" CHECK (
    "sets_per_match" BETWEEN 1 AND 5
    AND "points_to_win" BETWEEN 10 AND 30
    AND ("point_cap" IS NULL OR ("point_cap" > "points_to_win" AND "point_cap" <= 40))
    AND "timeouts_per_team" BETWEEN 0 AND 3
    AND "timeout_seconds" BETWEEN 15 AND 120 AND "timeout_seconds" % 15 = 0
    AND "changeover_minutes" BETWEEN 0 AND 10);
ALTER TABLE "playoff_round_formats" ADD CONSTRAINT "playoff_round_formats_match_format_check" CHECK (
    "sets_per_match" BETWEEN 1 AND 5
    AND "points_to_win" BETWEEN 10 AND 30
    AND ("point_cap" IS NULL OR ("point_cap" > "points_to_win" AND "point_cap" <= 40))
    AND "timeouts_per_team" BETWEEN 0 AND 3
    AND "timeout_seconds" BETWEEN 15 AND 120 AND "timeout_seconds" % 15 = 0
    AND "changeover_minutes" BETWEEN 0 AND 10);
