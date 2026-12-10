// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// Checks a schedule against the rules (stories RALLY-216 and RALLY-217). The
// organizer can save a draft with problems, but an ERROR blocks publishing. A
// WARNING (rest time, matches per day) only asks the organizer to confirm.

import type { ScheduleInput, ScheduleSlot } from "./generate.ts";

export type ProblemCode =
  | "NO_SUCH_COURT"
  | "OUTSIDE_DAYS"
  | "REFEREES_OWN_MATCH"
  | "BEFORE_PREREQUISITE"
  | "COURT_DOUBLE_BOOKED"
  | "TEAM_PLAYS_TWICE"
  | "SHORT_REST"
  | "REFEREES_TWICE"
  | "PLAYS_AND_REFEREES"
  | "OVER_DAILY_LIMIT";

// `teamIds` are the teams the problem is about, so the app can name them.
export type ScheduleProblem = {
  severity: "ERROR" | "WARNING";
  code: ProblemCode;
  matchIds: string[];
  teamIds: string[];
  message: string;
};

const overlaps = (a: ScheduleSlot, b: ScheduleSlot) =>
  a.startsAt < b.endsAt && b.startsAt < a.endsAt;

const minutesBetween = (from: Date, to: Date) => (to.getTime() - from.getTime()) / 60_000;

const error = (
  code: ProblemCode,
  matchIds: string[],
  message: string,
  teamIds: string[] = [],
): ScheduleProblem => ({ severity: "ERROR", code, matchIds, teamIds, message });

// Problems with one match on its own: its court, its times, what it waits for.
function slotProblems(
  input: ScheduleInput,
  slot: ScheduleSlot,
  slotOf: Map<string, ScheduleSlot>,
): ScheduleProblem[] {
  const problems: ScheduleProblem[] = [];
  if (slot.court < 1 || slot.court > input.courts)
    problems.push(error("NO_SUCH_COURT", [slot.matchId], `Court ${slot.court} doesn't exist.`));
  if (!input.days.some((day) => day.startsAt <= slot.startsAt && slot.endsAt <= day.endsAt))
    problems.push(
      error("OUTSIDE_DAYS", [slot.matchId], "The match is outside the tournament's times."),
    );

  const match = input.matches.find((m) => m.id === slot.matchId);
  if (slot.refereeTeamId !== null && match?.teamIds.includes(slot.refereeTeamId))
    problems.push(
      error("REFEREES_OWN_MATCH", [slot.matchId], "A team can't referee its own match.", [
        slot.refereeTeamId,
      ]),
    );
  const pools = input.matches.filter(
    (other) =>
      match?.phase === "PLAYOFF" && other.phase === "POOL" && other.divisionId === match.divisionId,
  );
  for (const id of [...(match?.after ?? []), ...pools.map((m) => m.id)]) {
    const earlier = slotOf.get(id);
    if (earlier && earlier.endsAt > slot.startsAt)
      problems.push(
        error(
          "BEFORE_PREREQUISITE",
          [slot.matchId, id],
          "The match starts before a match it waits for has ended.",
        ),
      );
  }
  return problems;
}

// Problems between two matches: the same court or the same team.
function pairProblems(
  input: ScheduleInput,
  a: ScheduleSlot,
  b: ScheduleSlot,
  teamsOf: Map<string, string[]>,
): ScheduleProblem[] {
  const ids = [a.matchId, b.matchId];
  const problems: ScheduleProblem[] = [];
  if (a.court === b.court && overlaps(a, b))
    problems.push(error("COURT_DOUBLE_BOOKED", ids, `Court ${a.court} is double-booked.`));

  const teamsA = teamsOf.get(a.matchId) ?? [];
  const shared = (teamsOf.get(b.matchId) ?? []).filter((team) => teamsA.includes(team));
  if (shared.length === 0) return problems;
  if (overlaps(a, b))
    return [
      ...problems,
      error("TEAM_PLAYS_TWICE", ids, "A team plays two matches at once.", shared),
    ];

  const [first, second] = a.startsAt < b.startsAt ? [a, b] : [b, a];
  if (minutesBetween(first.endsAt, second.startsAt) < input.minRestMinutes)
    problems.push({
      severity: "WARNING",
      code: "SHORT_REST",
      matchIds: ids,
      teamIds: shared,
      message: `A team rests less than ${input.minRestMinutes} minutes.`,
    });
  return problems;
}

// Referee problems between two matches at the same time.
function refereeProblems(
  a: ScheduleSlot,
  b: ScheduleSlot,
  teamsOf: Map<string, string[]>,
): ScheduleProblem[] {
  if (!overlaps(a, b)) return [];
  const ids = [a.matchId, b.matchId];
  const problems: ScheduleProblem[] = [];
  if (a.refereeTeamId !== null && a.refereeTeamId === b.refereeTeamId)
    problems.push(
      error("REFEREES_TWICE", ids, "A team referees two matches at once.", [a.refereeTeamId]),
    );
  const refereesWhilePlaying = (ref: ScheduleSlot, play: ScheduleSlot) =>
    ref.refereeTeamId !== null && (teamsOf.get(play.matchId) ?? []).includes(ref.refereeTeamId);
  for (const [ref, play] of [
    [a, b],
    [b, a],
  ])
    if (refereesWhilePlaying(ref, play))
      problems.push(
        error("PLAYS_AND_REFEREES", ids, "A team plays and referees at the same time.", [
          ref.refereeTeamId!,
        ]),
      );
  return problems;
}

// A team with more matches in one day than the organizer's limit.
function dailyLimitProblems(input: ScheduleInput, slots: ScheduleSlot[]): ScheduleProblem[] {
  const max = input.maxMatchesPerDay;
  if (max === undefined) return [];
  const teamsOf = new Map(input.matches.map((match) => [match.id, match.teamIds]));
  const byTeamAndDay = new Map<string, string[]>();
  for (const slot of slots) {
    const day = input.days.findIndex(
      (d) => d.startsAt <= slot.startsAt && slot.startsAt < d.endsAt,
    );
    for (const team of teamsOf.get(slot.matchId) ?? []) {
      const key = `${team}@${day}`;
      byTeamAndDay.set(key, [...(byTeamAndDay.get(key) ?? []), slot.matchId]);
    }
  }
  return [...byTeamAndDay]
    .filter(([, matchIds]) => matchIds.length > max)
    .map(([key, matchIds]) => ({
      severity: "WARNING",
      code: "OVER_DAILY_LIMIT",
      matchIds,
      teamIds: [key.split("@")[0]],
      message: `A team plays more than ${max} matches in one day.`,
    }));
}

export function scheduleProblems(input: ScheduleInput, slots: ScheduleSlot[]): ScheduleProblem[] {
  const slotOf = new Map(slots.map((slot) => [slot.matchId, slot]));
  const teamsOf = new Map(input.matches.map((match) => [match.id, match.teamIds]));
  const problems = slots.flatMap((slot) => slotProblems(input, slot, slotOf));
  for (let i = 0; i < slots.length; i++)
    for (let j = i + 1; j < slots.length; j++)
      problems.push(
        ...pairProblems(input, slots[i], slots[j], teamsOf),
        ...refereeProblems(slots[i], slots[j], teamsOf),
      );
  return [...problems, ...dailyLimitProblems(input, slots)];
}

export const canPublish = (problems: ScheduleProblem[]) =>
  problems.every((problem) => problem.severity !== "ERROR");
