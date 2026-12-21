// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Database } from "../../db.ts";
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
        create: { tournamentId, status: "DRAFT", generatedAt, ...options },
        update: { generatedAt, ...options },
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

export type ScheduleRepository = ReturnType<typeof createScheduleRepository>;
