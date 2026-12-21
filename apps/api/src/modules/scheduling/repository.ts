// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Database } from "../../db.ts";
import type { Prisma } from "../../generated/prisma/client.ts";
import type { DraftSlot } from "./edit.ts";
import type { TournamentDay } from "./generate.ts";

export type DraftOptions = { teamReferees: boolean; maxMatchesPerDay: number | null };

export type SlotToSave = {
  matchKey: string;
  divisionId: string;
  court: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  refereeTeamId: string | null;
  locked: boolean;
  unscheduledReason: string | null;
};

// The schedule tables (RALLY-83). Only this module reads or writes them.
export const createScheduleRepository = (db: Database) => ({
  findPublished: (tournamentId: string) =>
    db.schedule.findUnique({
      where: { tournamentId_status: { tournamentId, status: "PUBLISHED" } },
      include: withDaysAndSlots,
    }),
  publishDraft: (tournamentId: string) => publishDraft(db, tournamentId),

  updateDraftSlots: (scheduleId: string, slots: DraftSlot[]) =>
    updateDraftSlots(db, scheduleId, slots),

  findDraft: (tournamentId: string) =>
    db.schedule.findUnique({
      where: { tournamentId_status: { tournamentId, status: "DRAFT" } },
      include: {
        days: { orderBy: { startsAt: "asc" } },
        slots: { orderBy: [{ startsAt: "asc" }, { court: "asc" }, { matchKey: "asc" }] },
      },
    }),

  // Replaces the draft, its days and its slots in one transaction.
  replaceDraft: (
    tournamentId: string,
    options: DraftOptions,
    days: TournamentDay[],
    slots: SlotToSave[],
  ) =>
    db.$transaction(async (transaction) => {
      const generatedAt = new Date();
      const schedule = await transaction.schedule.upsert({
        where: { tournamentId_status: { tournamentId, status: "DRAFT" } },
        create: { tournamentId, status: "DRAFT", generatedAt, editedAt: generatedAt, ...options },
        update: { generatedAt, editedAt: generatedAt, ...options },
        select: { id: true },
      });
      await transaction.scheduleDay.deleteMany({ where: { scheduleId: schedule.id } });
      await transaction.scheduleSlot.deleteMany({ where: { scheduleId: schedule.id } });
      await transaction.scheduleDay.createMany({
        data: days.map((day) => ({ scheduleId: schedule.id, ...day })),
      });
      await transaction.scheduleSlot.createMany({
        data: slots.map((slot) => ({ scheduleId: schedule.id, ...slot })),
      });
    }),
});

// Saves an edited draft's slots: only the ones that changed (RALLY-216).
export const updateDraftSlots = (db: Database, scheduleId: string, slots: DraftSlot[]) =>
  db.$transaction(async (transaction) => {
    await transaction.schedule.update({
      where: { id: scheduleId },
      data: { editedAt: new Date() },
    });
    for (const slot of slots)
      await transaction.scheduleSlot.update({
        where: { scheduleId_matchKey: { scheduleId, matchKey: slot.matchKey } },
        data: {
          court: slot.court,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          refereeTeamId: slot.refereeTeamId,
          locked: slot.locked,
          unscheduledReason: slot.unscheduledReason,
        },
      });
  });

const withDaysAndSlots = {
  days: { orderBy: { startsAt: "asc" } },
  slots: { orderBy: [{ startsAt: "asc" }, { court: "asc" }, { matchKey: "asc" }] },
} satisfies Prisma.ScheduleInclude;

// Publishing (RALLY-217): replaces the published copy with the draft's days
// and slots, one version up, in one transaction.
export const publishDraft = (db: Database, tournamentId: string) =>
  db.$transaction(async (transaction) => {
    const draft = await transaction.schedule.findUniqueOrThrow({
      where: { tournamentId_status: { tournamentId, status: "DRAFT" } },
      include: withDaysAndSlots,
    });
    const previous = await transaction.schedule.findUnique({
      where: { tournamentId_status: { tournamentId, status: "PUBLISHED" } },
      select: { id: true, version: true },
    });
    if (previous) await transaction.schedule.delete({ where: { id: previous.id } });
    const publishedAt = new Date();
    await transaction.schedule.create({
      data: {
        tournamentId,
        status: "PUBLISHED",
        teamReferees: draft.teamReferees,
        maxMatchesPerDay: draft.maxMatchesPerDay,
        generatedAt: draft.generatedAt,
        editedAt: draft.editedAt,
        version: (previous?.version ?? 0) + 1,
        publishedAt,
        days: { create: draft.days.map(({ startsAt, endsAt }) => ({ startsAt, endsAt })) },
        slots: {
          create: draft.slots.map((slot) => ({
            matchKey: slot.matchKey,
            divisionId: slot.divisionId,
            court: slot.court,
            startsAt: slot.startsAt,
            endsAt: slot.endsAt,
            refereeTeamId: slot.refereeTeamId,
            locked: slot.locked,
            unscheduledReason: slot.unscheduledReason,
          })),
        },
      },
    });
    return { version: (previous?.version ?? 0) + 1, publishedAt };
  });

export type ScheduleRepository = ReturnType<typeof createScheduleRepository>;
