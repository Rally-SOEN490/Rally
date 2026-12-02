-- CreateEnum
CREATE TYPE "join_request_status" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED');

-- AlterTable
ALTER TABLE "teams" ADD COLUMN     "open_to_join_requests" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "team_join_requests" (
    "id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "tournament_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "message" TEXT,
    "status" "join_request_status" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" TIMESTAMPTZ,

    CONSTRAINT "team_join_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "team_join_requests_team_id_status_idx" ON "team_join_requests"("team_id", "status");

-- CreateIndex
CREATE INDEX "team_join_requests_tournament_id_user_id_idx" ON "team_join_requests"("tournament_id", "user_id");

-- CreateIndex
CREATE INDEX "team_join_requests_user_id_idx" ON "team_join_requests"("user_id");

-- AddForeignKey
ALTER TABLE "team_join_requests" ADD CONSTRAINT "team_join_requests_team_id_tournament_id_fkey" FOREIGN KEY ("team_id", "tournament_id") REFERENCES "teams"("id", "tournament_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_join_requests" ADD CONSTRAINT "team_join_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
