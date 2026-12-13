// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Database } from "../../db.ts";
import type { TournamentDay } from "./generate.ts";

export type DraftOptions = { teamReferees: boolean; maxMatchesPerDay: number | null };

export type SlotToSave = {
  matchKey: string;
  divisionId: string;
  court: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  refereeTeamId: string | null;
  unscheduledReason: string | null;
};

// The schedule tables (RALLY-83). Only this module reads or writes them.
export const createScheduleRepository = (db: Database) => ({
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

export type ScheduleRepository = ReturnType<typeof createScheduleRepository>;
