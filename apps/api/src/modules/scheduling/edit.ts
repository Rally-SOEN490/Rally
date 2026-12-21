// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// The organizer's changes to a draft schedule (RALLY-216). Pure code: a change
// gives new slots, or the reason it can't be made at all. A change that breaks
// a rule is still made; the rule checker (check.ts) shows the problem, and an
// error blocks publishing (RALLY-217), not saving the draft.

import type { ScheduleProblem } from "./check.ts";

export type DraftSlot = {
  matchKey: string;
  court: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  refereeTeamId: string | null;
  locked: boolean;
  unscheduledReason: string | null;
};

// MOVE also places a match that didn't fit.
export type ScheduleChange = { kind: "MOVE"; matchKey: string; court: number; startsAt: Date };

export type ChangeRefusal = "unknownMatch" | "noSuchCourt" | "locked";

type Context = {
  courts: number;
  // How long the match books its court.
  minutesOf: (matchKey: string) => number | undefined;
};

const MINUTE = 60_000;

const move = (
  slots: DraftSlot[],
  change: ScheduleChange,
  { courts, minutesOf }: Context,
): DraftSlot[] | ChangeRefusal => {
  const slot = slots.find((s) => s.matchKey === change.matchKey);
  const minutes = minutesOf(change.matchKey);
  if (!slot || minutes === undefined) return "unknownMatch";
  if (slot.locked) return "locked";
  if (change.court < 1 || change.court > courts) return "noSuchCourt";
  return slots.map((s) =>
    s === slot
      ? {
          ...s,
          court: change.court,
          startsAt: change.startsAt,
          endsAt: new Date(change.startsAt.getTime() + minutes * MINUTE),
          unscheduledReason: null,
        }
      : s,
  );
};

export const applyChange = (slots: DraftSlot[], change: ScheduleChange, context: Context) =>
  move(slots, change, context);

const problemKey = (problem: ScheduleProblem) =>
  `${problem.message}|${[...problem.matchIds].sort((a, b) => a.localeCompare(b)).join(",")}`;

// The problems a change brings: in `after` but not in `before`. Shown before
// the organizer applies the change, as in the mockups' edit sheet.
export const newProblems = (before: ScheduleProblem[], after: ScheduleProblem[]) => {
  const known = new Set(before.map(problemKey));
  return after.filter((problem) => !known.has(problemKey(problem)));
};
