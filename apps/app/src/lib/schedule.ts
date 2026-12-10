// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { User } from "firebase/auth";
import { request } from "@/lib/api";
import { scheduleCopy } from "@/translations/schedule.en";
import type { RoundKind } from "@/lib/game-setup";

// A tournament's schedule (RALLY-83): calling the API, and turning its answer
// into what the Schedule tab shows. Times are Montreal times,
// "YYYY-MM-DDTHH:mm", read as written. The divisions share the tournament's
// courts, so there is one schedule per tournament; the tab shows one division.

export type ScheduleDay = { startsAt: string; endsAt: string };

export type ScheduleOptions = {
  teamReferees: boolean;
  maxMatchesPerDay: number | null;
  days: ScheduleDay[];
};

export type ScheduledMatch = {
  key: string;
  divisionId: string;
  phase: "POOL" | "PLAYOFF";
  poolId: string | null;
  // QF1, SF2, F or 3RD for playoff matches.
  code: string | null;
  round: number;
  teamIds: string[];
  // A playoff match's teams before they're known, like "A1" and "W QF1".
  placeholders: [string, string] | null;
  court: number | null;
  startsAt: string | null;
  endsAt: string | null;
  refereeTeamId: string | null;
  locked: boolean;
  // Why it isn't on the grid, when it didn't fit.
  unscheduledReason: string | null;
};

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

// An ERROR blocks publishing (RALLY-217); a WARNING asks the organizer to
// confirm. `teamIds` are the teams it's about.
export type ScheduleProblem = {
  severity: "ERROR" | "WARNING";
  code: ProblemCode;
  matchKeys: string[];
  teamIds: string[];
  message: string;
};

export type DivisionSummary = {
  id: string;
  name: string;
  // Its pools are saved and every team is assigned.
  ready: boolean;
  // Why not: pools aren't set, or they're cross-pools (RALLY-213 builds those).
  notReadyReason: "POOLS_NOT_SET" | "CROSS_POOL" | null;
  pools: { id: string; name: string; teamCount: number; minutes: number }[];
  playoff: {
    name: string;
    teamCount: number;
    thirdPlaceGame: boolean;
    rounds: { kind: RoundKind; games: number; minutes: number }[];
  } | null;
  poolMatches: number;
  playoffMatches: number;
};

// What GET /tournaments/:id/schedule sends.
export type Schedule = {
  courts: number | null;
  options: ScheduleOptions;
  divisions: DivisionSummary[];
  teams: { id: string; name: string; divisionId: string }[];
  schedule: {
    status: "DRAFT" | "PUBLISHED";
    generatedAt: string;
    // Pools or playoffs changed since Generate.
    outOfDate: boolean;
    matches: ScheduledMatch[];
    problems: ScheduleProblem[];
  } | null;
  // What players see (RALLY-217), and whether the draft has changed since.
  published: { version: number; publishedAt: string; upToDate: boolean } | null;
};

const schedulePath = (id: string) => `/tournaments/${id}/schedule`;

export const getSchedule = (user: User, id: string): Promise<Schedule> =>
  request(user, "GET", schedulePath(id));

export const generateSchedule = (
  user: User,
  id: string,
  options: ScheduleOptions,
): Promise<Schedule> => request(user, "POST", `${schedulePath(id)}/generate`, options);

// One change to the draft. MOVE also places a match that didn't fit
// (RALLY-216); SWAP, REMOVE and LOCK come with RALLY-306.
export type ScheduleChange =
  | { kind: "MOVE"; matchKey: string; court: number; startsAt: string }
  | { kind: "SWAP"; matchKey: string; otherKey: string }
  | { kind: "REMOVE"; matchKey: string }
  | { kind: "LOCK"; matchKey: string; locked: boolean };

// The change that puts things back, for Undo. A removed match goes back to its
// court and time; one placed from the list goes back to the list.
export const undoOf = (change: ScheduleChange, before: ScheduledMatch): ScheduleChange => {
  switch (change.kind) {
    case "SWAP":
      return change;
    case "LOCK":
      return { ...change, locked: !change.locked };
    case "MOVE":
    case "REMOVE":
      return restoreOf(before);
  }
};

// Back to where a match was: its court and time, or the list it came from.
export const restoreOf = (before: ScheduledMatch): ScheduleChange =>
  before.court !== null && before.startsAt !== null
    ? { kind: "MOVE", matchKey: before.key, court: before.court, startsAt: before.startsAt }
    : { kind: "REMOVE", matchKey: before.key };

// With preview, nothing is saved: the answer only lists the new problems.
export const previewChange = (
  user: User,
  id: string,
  change: ScheduleChange,
): Promise<{ newProblems: ScheduleProblem[] }> =>
  request(user, "POST", `${schedulePath(id)}/changes`, { preview: true, change });

export const applyChange = (
  user: User,
  id: string,
  change: ScheduleChange,
): Promise<Schedule & { newProblems: ScheduleProblem[] }> =>
  request(user, "POST", `${schedulePath(id)}/changes`, { preview: false, change });

// Publish (RALLY-217): players see this version; publishing again replaces it.
export const publishSchedule = (
  user: User,
  id: string,
  acknowledgeWarnings: boolean,
): Promise<Schedule> =>
  request(user, "POST", `${schedulePath(id)}/publish`, { acknowledgeWarnings });

// Why the draft can't be published yet, as the server decides it too.
export type PublishBlocker = "OUT_OF_DATE" | "OFF_GRID" | "ERRORS";

export const publishBlocker = (schedule: Schedule): PublishBlocker | null => {
  const draft = schedule.schedule;
  if (!draft) return null;
  if (draft.outOfDate) return "OUT_OF_DATE";
  if (draft.matches.some((match) => match.startsAt === null)) return "OFF_GRID";
  if (draft.problems.some((problem) => problem.severity === "ERROR")) return "ERRORS";
  return null;
};

// The publish screen's summary: matches, the busiest day, referee duties.
export const publishSummary = (schedule: Schedule) => {
  const matches = schedule.schedule?.matches ?? [];
  const duties = new Map<string, number>();
  for (const team of schedule.teams) duties.set(team.id, 0);
  for (const match of matches)
    if (match.refereeTeamId)
      duties.set(match.refereeTeamId, (duties.get(match.refereeTeamId) ?? 0) + 1);
  const counts = [...duties.values()];
  return {
    poolMatches: matches.filter((m) => m.phase === "POOL").length,
    playoffMatches: matches.filter((m) => m.phase === "PLAYOFF").length,
    mostInADay: mostMatchesInADay(matches),
    duties: counts.length > 0 ? ([Math.min(...counts), Math.max(...counts)] as const) : null,
    locked: matches.filter((m) => m.locked).length,
    warnings: (schedule.schedule?.problems ?? []).filter((p) => p.severity === "WARNING"),
  };
};

// ---------- What the tab shows ----------

export const MAX_MATCHES_PER_DAY = { min: 1, max: 10 } as const;

// "A1" → "1st A", "B2" → "2nd B", in the app's words. "W QF1" and "L SF2"
// stay as they are.
export const placeholderLabel = (placeholder: string) => {
  const seed = /^([A-Z]+)(\d+)$/.exec(placeholder);
  return seed ? scheduleCopy.seed(Number(seed[2]), seed[1]) : placeholder;
};

// The date of a time: "2027-11-15".
export const dateOf = (time: string) => time.slice(0, 10);

// "9:00" from "2027-11-15T09:00".
export const clock = (time: string) => String(Number(time.slice(11, 13))) + time.slice(13, 16);

// One row of a day's grid: a start time and what each court plays then.
// `null` is a free court.
export type GridRow = { startsAt: string; courts: (ScheduledMatch | null)[] };

// A day's grid: every start time on that date, courts 1 to `courts`. Matches
// of other divisions are in it too, since they take the same courts.
export const dayGrid = (matches: ScheduledMatch[], date: string, courts: number): GridRow[] => {
  const placed = matches.filter((match) => match.startsAt && dateOf(match.startsAt) === date);
  const times = [...new Set(placed.map((match) => match.startsAt!))].sort((a, b) =>
    a.localeCompare(b),
  );
  return times.map((startsAt) => ({
    startsAt,
    courts: Array.from(
      { length: courts },
      (_, court) =>
        placed.find((match) => match.startsAt === startsAt && match.court === court + 1) ?? null,
    ),
  }));
};

// When a division's placed matches start and end, by phase and day, for the
// fit summary: "Pools Saturday 9:00 – 12:20".
export const span = (matches: ScheduledMatch[]) => {
  const placed = matches.filter((match) => match.startsAt && match.endsAt);
  if (placed.length === 0) return null;
  const starts = placed.map((match) => match.startsAt!).sort((a, b) => a.localeCompare(b));
  const ends = placed.map((match) => match.endsAt!).sort((a, b) => a.localeCompare(b));
  return { startsAt: starts[0], endsAt: ends[ends.length - 1] };
};

// The matches a team plays on each date, for the "Max 3 matches a day" check.
export const mostMatchesInADay = (matches: ScheduledMatch[]) => {
  const counts = new Map<string, number>();
  for (const match of matches)
    if (match.startsAt)
      for (const team of match.teamIds) {
        const key = `${team}@${dateOf(match.startsAt)}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
  return Math.max(0, ...counts.values());
};

// One colour per pool, in order (A lime, B mint, C sand, D lilac), then the
// bracket's green, like the mockups' legend.
export const POOL_COLOURS = ["#d8e88a", "#b9dcc8", "#f1d9a6", "#d6d1ef", "#f2c4c4", "#c9dff2"];
export const BRACKET_COLOUR = "#1d3f30";

export const poolColour = (poolIds: string[], poolId: string | null) => {
  if (poolId === null) return BRACKET_COLOUR;
  const index = poolIds.indexOf(poolId);
  return POOL_COLOURS[index % POOL_COLOURS.length] ?? POOL_COLOURS[0];
};

// ---------- Editing the days ----------

// The API's limit.
export const MAX_DAYS = 7;

const nextDate = (date: string) => {
  const next = new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
};

// Adds the day after the last one, with the same hours.
export const addDay = (days: ScheduleDay[]): ScheduleDay[] => {
  const last = days[days.length - 1];
  if (!last || days.length >= MAX_DAYS) return days;
  const date = nextDate(dateOf(last.startsAt));
  return [
    ...days,
    { startsAt: `${date}T${last.startsAt.slice(11)}`, endsAt: `${date}T${last.endsAt.slice(11)}` },
  ];
};

export const removeDay = (days: ScheduleDay[], index: number) => days.filter((_, i) => i !== index);

// Sets a day's start or end to a time of day, "HH:mm".
export const setDayTime = (
  days: ScheduleDay[],
  index: number,
  edge: "startsAt" | "endsAt",
  time: string,
) => days.map((day, i) => (i === index ? { ...day, [edge]: `${dateOf(day[edge])}T${time}` } : day));

export type DaysProblem = "noDays" | "endBeforeStart";

// The first problem the organizer can fix here. The API checks the rest.
export const daysProblem = (days: ScheduleDay[]): DaysProblem | null => {
  if (days.length === 0) return "noDays";
  if (days.some((day) => day.endsAt <= day.startsAt)) return "endBeforeStart";
  return null;
};

// ---------- Problems in words ----------

type Names = Map<string, string>;

// Playoff matches whose teams aren't known yet, in words.
const PLAYOFF_NAMES: Record<string, string> = { F: "the final", "3RD": "the 3rd place game" };

// "Net Profits – Block Party", or "QF1" and "the final" before the playoff
// teams are known.
export const matchLabel = (match: ScheduledMatch, names: Names) =>
  match.teamIds.length === 2
    ? `${names.get(match.teamIds[0]) ?? "?"} – ${names.get(match.teamIds[1]) ?? "?"}`
    : (PLAYOFF_NAMES[match.code ?? ""] ?? match.code ?? "");

export type ProblemWords = {
  team: string;
  // The other match the problem is with, and where it is.
  other: string;
  court: string;
  max: number | null;
};

// What a problem's message needs: the team's name and the other match.
export const problemWords = (
  problem: ScheduleProblem,
  matches: ScheduledMatch[],
  names: Names,
  maxPerDay: number | null,
  // The match being looked at, when there is one.
  focus?: string,
): ProblemWords => {
  // The match it's with: not the one being looked at, or else the second one.
  const otherKey = focus
    ? (problem.matchKeys.find((key) => key !== focus) ?? problem.matchKeys[0])
    : problem.matchKeys[problem.matchKeys.length - 1];
  const other = matches.find((match) => match.key === otherKey);
  return {
    team: names.get(problem.teamIds[0] ?? "") ?? "",
    other: other ? matchLabel(other, names) : "",
    court: other?.court ? String(other.court) : "",
    max: maxPerDay,
  };
};

// Errors first, then warnings.
export const sortProblems = (problems: ScheduleProblem[]) =>
  [...problems].sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "ERROR" ? -1 : 1));
