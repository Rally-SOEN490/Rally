// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { describe, expect, test } from "vitest";
import { newProblems } from "../src/modules/scheduling/edit.ts";
import type { ScheduleProblem } from "../src/modules/scheduling/check.ts";
import { testDb } from "./helpers.ts";
import {
  change,
  fourPoolsOfThree,
  generate,
  getSchedule,
  options,
  type Match,
} from "./schedule-helpers.ts";

// RALLY-216: moving a match in the draft, and the problems shown before and
// after the change.

type Problem = { severity: string; code: string; matchKeys: string[]; teamIds: string[] };
type Draft = { matches: (Match & { teamIds: string[]; endsAt: string | null })[] };

const generated = async (overrides: object = {}) => {
  await fourPoolsOfThree();
  const response = await generate({ ...options, ...overrides });
  expect(response.statusCode).toBe(200);
  return response.json().schedule as Draft;
};

const pools = (draft: Draft) => draft.matches.filter((m) => m.phase === "POOL");
const move = (matchKey: string, court: number, startsAt: string, preview = false) =>
  change({ preview, change: { kind: "MOVE", matchKey, court, startsAt } });

// A free court and time: after the last match of the day on court 3.
const FREE = { court: 3, startsAt: "2027-11-15T16:00" };

describe("moving a match", () => {
  test("to a free court and time: saved, no new problem", async () => {
    const draft = await generated();
    // QF4 plays alone at its time: the courts next to it are free.
    const qf4 = draft.matches.find((m) => m.code === "QF4")!;
    const court = qf4.court === 1 ? 2 : 1;
    const response = await move(qf4.key, court, qf4.startsAt!);
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.newProblems).toEqual([]);
    const moved = body.schedule.matches.find((m: Match) => m.key === qf4.key);
    expect(moved).toMatchObject({ court, startsAt: qf4.startsAt, endsAt: qf4.endsAt });
  });

  test("onto a time its team already plays: the clash names the team, and is saved", async () => {
    const draft = await generated();
    const [first, ...rest] = pools(draft);
    // Another match of one of its teams, at a different time.
    const other = rest.find(
      (m) => m.startsAt !== first.startsAt && m.teamIds.some((t) => first.teamIds.includes(t)),
    )!;
    const freeCourt = [1, 2, 3].find(
      (c) => !draft.matches.some((m) => m.startsAt === other.startsAt && m.court === c),
    );
    const court = freeCourt ?? other.court!;
    const response = await move(first.key, court, other.startsAt!);
    const problems = response.json().newProblems as Problem[];
    const clash = problems.find((p) => p.code === "TEAM_PLAYS_TWICE")!;
    expect(clash.severity).toBe("ERROR");
    expect(clash.matchKeys.sort()).toEqual([first.key, other.key].sort());
    expect(first.teamIds).toContain(clash.teamIds[0]);
    // Saved anyway: errors block publishing, not the draft.
    const after = (await getSchedule()).json().schedule;
    expect(after.matches.find((m: Match) => m.key === first.key).startsAt).toBe(other.startsAt);
    expect(after.problems.some((p: Problem) => p.code === "TEAM_PLAYS_TWICE")).toBe(true);
  });

  test("onto a busy court: the court is double-booked", async () => {
    const draft = await generated();
    const first = pools(draft)[0];
    const later = pools(draft).find(
      (m) =>
        m.startsAt !== first.startsAt &&
        !m.teamIds.some((t) => first.teamIds.includes(t)) &&
        m.refereeTeamId !== null &&
        !first.teamIds.includes(m.refereeTeamId),
    )!;
    const response = await move(first.key, later.court!, later.startsAt!);
    const codes = (response.json().newProblems as Problem[]).map((p) => p.code);
    expect(codes).toContain("COURT_DOUBLE_BOOKED");
  });
});

describe("moving a match: referees, hours, order and limits", () => {
  test("onto a time its referee plays: the team plays and referees at once", async () => {
    const draft = await generated();
    const refereed = pools(draft).find((m) => m.refereeTeamId !== null)!;
    const refereeMatch = pools(draft).find(
      (m) => m.teamIds.includes(refereed.refereeTeamId!) && m.startsAt !== refereed.startsAt,
    )!;
    const response = await move(refereed.key, FREE.court, refereeMatch.startsAt!, true);
    const codes = (response.json().newProblems as Problem[]).map((p) => p.code);
    expect(codes).toContain("PLAYS_AND_REFEREES");
  });

  test("outside the day's hours", async () => {
    const draft = await generated();
    const response = await move(pools(draft)[0].key, 1, "2027-11-15T20:00", true);
    expect((response.json().newProblems as Problem[]).map((p) => p.code)).toContain("OUTSIDE_DAYS");
  });

  test("a quarterfinal before the pools end", async () => {
    const draft = await generated();
    const qf = draft.matches.find((m) => m.code === "QF1")!;
    const response = await move(qf.key, 3, "2027-11-15T08:00", true);
    expect((response.json().newProblems as Problem[]).map((p) => p.code)).toContain(
      "BEFORE_PREREQUISITE",
    );
  });

  test("a second match on a day with a limit of 1 is a warning", async () => {
    const draft = await generated({ maxMatchesPerDay: 1 });
    // A team with a pool match on each day.
    const on = (date: string) => pools(draft).filter((m) => m.startsAt?.startsWith(date));
    const sunday = on("2027-11-16").find((m) =>
      on("2027-11-15").some((sat) => sat.teamIds.some((t) => m.teamIds.includes(t))),
    )!;
    const response = await move(sunday.key, 3, "2027-11-15T17:00", true);
    const warning = (response.json().newProblems as Problem[]).find(
      (p) => p.code === "OVER_DAILY_LIMIT",
    )!;
    expect(warning.severity).toBe("WARNING");
    expect(warning.teamIds.some((t) => sunday.teamIds.includes(t))).toBe(true);
  });
});

describe("preview", () => {
  test("shows the problems without saving", async () => {
    const draft = await generated();
    const match = pools(draft)[0];
    const response = await move(match.key, 1, "2027-11-15T20:00", true);
    expect(response.statusCode).toBe(200);
    expect(response.json().schedule).toBeUndefined();
    const after = (await getSchedule()).json().schedule;
    expect(after.matches.find((m: Match) => m.key === match.key).startsAt).toBe(match.startsAt);
  });
});

describe("placing a match that didn't fit", () => {
  test("gives it a court and time, and clears why it didn't fit", async () => {
    const draft = await generated({
      days: [{ startsAt: "2027-11-15T09:00", endsAt: "2027-11-15T12:00" }],
    });
    const missing = draft.matches.find((m) => m.unscheduledReason !== null)!;
    const response = await move(missing.key, 1, "2027-11-15T11:00");
    const placed = response.json().schedule.matches.find((m: Match) => m.key === missing.key);
    expect(placed).toMatchObject({
      court: 1,
      startsAt: "2027-11-15T11:00",
      unscheduledReason: null,
    });
  });
});

describe("refused changes", () => {
  test("a court that doesn't exist", async () => {
    const draft = await generated();
    // The schema allows up to 100; the tournament has 3.
    const response = await move(pools(draft)[0].key, 4, "2027-11-15T09:00");
    expect(response.statusCode).toBe(400);
    expect(response.json().message).toBe("That court doesn't exist.");
  });

  test("a match that isn't in the schedule", async () => {
    await generated();
    expect((await move("pool:nobody:nobody", 1, "2027-11-15T09:00")).statusCode).toBe(404);
  });

  test("a time that doesn't exist", async () => {
    const draft = await generated();
    expect((await move(pools(draft)[0].key, 1, "2027-02-30T09:00")).statusCode).toBe(400);
  });

  test("before Generate", async () => {
    await fourPoolsOfThree();
    const response = await move("pool:a:b", 1, "2027-11-15T09:00");
    expect(response.statusCode).toBe(404);
    expect(response.json().message).toBe("Generate a schedule first.");
  });
});

describe("refused changes: locks, bad requests, other people", () => {
  test("a locked match", async () => {
    const draft = await generated();
    const match = pools(draft)[0];
    await testDb.scheduleSlot.updateMany({
      where: { matchKey: match.key },
      data: { locked: true },
    });
    const response = await move(match.key, 3, FREE.startsAt);
    expect(response.statusCode).toBe(409);
  });

  test("an unknown kind of change or extra field", async () => {
    const draft = await generated();
    const key = pools(draft)[0].key;
    expect(
      (await change({ preview: false, change: { kind: "TELEPORT", matchKey: key } })).statusCode,
    ).toBe(400);
    expect(
      (
        await change({
          preview: false,
          change: { kind: "MOVE", matchKey: key, court: 1, startsAt: "2027-11-15T09:00", x: 1 },
        })
      ).statusCode,
    ).toBe(400);
  });

  test("only the tournament's organizer", async () => {
    const draft = await generated();
    const payload = {
      preview: false,
      change: { kind: "MOVE", matchKey: pools(draft)[0].key, ...FREE },
    };
    expect((await change(payload, "Laval Volley")).statusCode).toBe(404);
    expect((await change(payload, "lea")).statusCode).toBe(403);
  });
});

describe("new problems", () => {
  const problem = (message: string, matchIds: string[]): ScheduleProblem => ({
    severity: "ERROR",
    code: "TEAM_PLAYS_TWICE",
    matchIds,
    teamIds: [],
    message,
  });

  test("only the ones the change brings, whatever the order of their matches", () => {
    const before = [problem("A", ["x", "y"])];
    const after = [problem("A", ["y", "x"]), problem("B", ["x", "z"])];
    expect(newProblems(before, after)).toEqual([problem("B", ["x", "z"])]);
  });

  test("none when the change fixes a problem", () => {
    expect(newProblems([problem("A", ["x", "y"])], [])).toEqual([]);
  });
});
