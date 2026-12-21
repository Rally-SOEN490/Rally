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

// MOVE also places a match that didn't fit (RALLY-216). SWAP, REMOVE and
// LOCK come with RALLY-306: a locked match keeps its place when the organizer
// generates again, and can't be changed until it's unlocked.
export type ScheduleChange =
  | { kind: "MOVE"; matchKey: string; court: number; startsAt: Date }
  | { kind: "SWAP"; matchKey: string; otherKey: string }
  | { kind: "REMOVE"; matchKey: string }
  | { kind: "LOCK"; matchKey: string; locked: boolean };

export type ChangeRefusal = "unknownMatch" | "noSuchCourt" | "locked" | "notPlaced" | "sameMatch";

export const REMOVED_REASON = "Removed by the organizer.";

type Context = {
  courts: number;
  // How long the match books its court.
  minutesOf: (matchKey: string) => number | undefined;
};

const MINUTE = 60_000;

const move = (
  slots: DraftSlot[],
  change: Extract<ScheduleChange, { kind: "MOVE" }>,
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

const replace = (slots: DraftSlot[], changes: Map<string, Partial<DraftSlot>>) =>
  slots.map((slot) => {
    const change = changes.get(slot.matchKey);
    return change ? { ...slot, ...change } : slot;
  });

// The two matches trade courts and start times; each keeps its own length.
const swap = (
  slots: DraftSlot[],
  { matchKey, otherKey }: { matchKey: string; otherKey: string },
  { minutesOf }: Context,
): DraftSlot[] | ChangeRefusal => {
  const a = slots.find((s) => s.matchKey === matchKey);
  const b = slots.find((s) => s.matchKey === otherKey);
  const [minutesA, minutesB] = [minutesOf(matchKey), minutesOf(otherKey)];
  if (!a || !b || minutesA === undefined || minutesB === undefined) return "unknownMatch";
  if (a === b) return "sameMatch";
  if (a.locked || b.locked) return "locked";
  if (!a.startsAt || !b.startsAt) return "notPlaced";
  const at = (start: Date, minutes: number) => new Date(start.getTime() + minutes * MINUTE);
  return replace(
    slots,
    new Map([
      [a.matchKey, { court: b.court, startsAt: b.startsAt, endsAt: at(b.startsAt, minutesA) }],
      [b.matchKey, { court: a.court, startsAt: a.startsAt, endsAt: at(a.startsAt, minutesB) }],
    ]),
  );
};

// Off the grid, into the list of matches to place. It loses its referee.
const remove = (slots: DraftSlot[], matchKey: string): DraftSlot[] | ChangeRefusal => {
  const slot = slots.find((s) => s.matchKey === matchKey);
  if (!slot) return "unknownMatch";
  if (slot.locked) return "locked";
  if (!slot.startsAt) return "notPlaced";
  return replace(
    slots,
    new Map([
      [
        matchKey,
        {
          court: null,
          startsAt: null,
          endsAt: null,
          refereeTeamId: null,
          unscheduledReason: REMOVED_REASON,
        },
      ],
    ]),
  );
};

const lock = (slots: DraftSlot[], matchKey: string, locked: boolean) => {
  const slot = slots.find((s) => s.matchKey === matchKey);
  if (!slot) return "unknownMatch" as const;
  if (locked && !slot.startsAt) return "notPlaced" as const;
  return replace(slots, new Map([[matchKey, { locked }]]));
};

export const applyChange = (
  slots: DraftSlot[],
  change: ScheduleChange,
  context: Context,
): DraftSlot[] | ChangeRefusal => {
  switch (change.kind) {
    case "MOVE":
      return move(slots, change, context);
    case "SWAP":
      return swap(slots, change, context);
    case "REMOVE":
      return remove(slots, change.matchKey);
    case "LOCK":
      return lock(slots, change.matchKey, change.locked);
  }
};

const problemKey = (problem: ScheduleProblem) =>
  `${problem.message}|${[...problem.matchIds].sort((a, b) => a.localeCompare(b)).join(",")}`;

// The problems a change brings: in `after` but not in `before`. Shown before
// the organizer applies the change, as in the mockups' edit sheet.
export const newProblems = (before: ScheduleProblem[], after: ScheduleProblem[]) => {
  const known = new Set(before.map(problemKey));
  return after.filter((problem) => !known.has(problemKey(problem)));
};
