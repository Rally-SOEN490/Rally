-- Publishing a tournament's schedule (RALLY-217): the published copy's version
-- and time, and when the draft last changed.

-- AlterTable
ALTER TABLE "schedules" ADD COLUMN     "edited_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "published_at" TIMESTAMPTZ,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 0;


-- Checks written by hand: Prisma can't declare them. A published schedule has
-- a version from 1 and a time; a draft has neither.
ALTER TABLE "schedules" ADD CONSTRAINT "schedules_published_check"
    CHECK (
        ("status" = 'DRAFT' AND "version" = 0 AND "published_at" IS NULL)
        OR ("status" = 'PUBLISHED' AND "version" >= 1 AND "published_at" IS NOT NULL)
    );
