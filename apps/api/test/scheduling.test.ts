// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { describe, expect, test } from "vitest";
import { canPublish, scheduleProblems } from "../src/modules/scheduling/check.ts";
import {
  generateSchedule,
  type ScheduleInput,
  type ScheduleMatch,
  type ScheduleSlot,
} from "../src/modules/scheduling/generate.ts";
import { roundRobin } from "../../shared/game-setup.ts";
import { poolsAndPlayoffs, saturday, sunday } from "./scheduling-helpers.ts";

// 12 teams in 2 pools of 6 on 3 courts, team referees. Pools 45', playoffs 60'.
const twelveTeams = (overrides: Partial<ScheduleInput> = {}): ScheduleInput => ({
  days: [saturday],
  courts: 3,
  minRestMinutes: 0,
  referees: "TEAMS",
  matches: poolsAndPlayoffs({ teams: 12, pools: 2, poolMinutes: 45, playoffMinutes: 60 }),
  ...overrides,
});

const longMatches = poolsAndPlayoffs({ teams: 12, pools: 2, poolMinutes: 55, playoffMinutes: 60 });

const dutiesOf = (slots: ScheduleSlot[]) => {
  const duties = new Map<string, number>();
  for (const { refereeTeamId } of slots)
    if (refereeTeamId) duties.set(refereeTeamId, (duties.get(refereeTeamId) ?? 0) + 1);
  return [...duties.values()];
};

describe("round robin fixture", () => {
  test.each([4, 5, 6])("%i teams each play every other team once", (count) => {
    const pairs = roundRobin(Array.from({ length: count }, (_, i) => `T${i}`)).flat();
    expect(pairs).toHaveLength((count * (count - 1)) / 2);
    expect(new Set(pairs.map((pair) => [...pair].sort().join("-"))).size).toBe(pairs.length);
  });
});

describe("schedule generation", () => {
  test("schedules a 12-team, 2-pool division on 3 courts with no conflicts", () => {
    const input = twelveTeams();
    const { slots, unscheduled } = generateSchedule(input);
    expect(unscheduled).toEqual([]);
    // 2 pools of 6: 15 matches each, then 7 playoff matches.
    expect(slots).toHaveLength(37);
    expect(scheduleProblems(input, slots)).toEqual([]);
  });

  test("a team that isn't playing referees every pool match, and duty is spread evenly", () => {
    const { slots } = generateSchedule(twelveTeams());
    const pool = slots.filter((slot) => !/QF|SF|-F$/.test(slot.matchId));
    expect(pool.every((slot) => slot.refereeTeamId !== null)).toBe(true);
    const duties = dutiesOf(pool);
    expect(Math.max(...duties) - Math.min(...duties)).toBeLessThanOrEqual(1);
  });

  test("playoff referees are left to the organizer until the teams are known", () => {
    const { slots } = generateSchedule(twelveTeams());
    const playoffs = slots.filter((slot) => /QF|SF|-F$/.test(slot.matchId));
    expect(playoffs.every((slot) => slot.refereeTeamId === null)).toBe(true);
  });

  test("with 5 teams, the team sitting out referees", () => {
    const input = twelveTeams({
      courts: 2,
      matches: poolsAndPlayoffs({ teams: 5, pools: 1, poolMinutes: 55 }),
    });
    const { slots, unscheduled } = generateSchedule(input);
    expect(unscheduled).toEqual([]);
    // 5 rounds of 2 matches: in each round, one team sits out and referees one match.
    expect(slots.filter((slot) => slot.refereeTeamId !== null)).toHaveLength(5);
    expect(scheduleProblems(input, slots)).toEqual([]);
  });

  test("assigns no referees when the organizer has dedicated referees", () => {
    const { slots } = generateSchedule(twelveTeams({ referees: "DEDICATED" }));
    expect(slots.every((slot) => slot.refereeTeamId === null)).toBe(true);
  });

  test("respects a minimum rest time", () => {
    const input = twelveTeams({ minRestMinutes: 15 });
    const { slots, unscheduled } = generateSchedule(input);
    expect(unscheduled).toEqual([]);
    expect(scheduleProblems(input, slots)).toEqual([]);
  });

  test("gives the same schedule for the same input", () => {
    expect(generateSchedule(twelveTeams())).toEqual(generateSchedule(twelveTeams()));
  });
});

describe("tournament days", () => {
  test("tells the organizer what doesn't fit in one day", () => {
    const input = twelveTeams({ matches: longMatches });
    const { slots, unscheduled } = generateSchedule(input);
    expect(unscheduled).toEqual([
      { matchId: "div-F", reason: "It doesn't fit in the tournament's days." },
    ]);
    expect(scheduleProblems(input, slots)).toEqual([]);
  });

  test("continues on the next day instead of at night", () => {
    const input = twelveTeams({ days: [saturday, sunday], matches: longMatches });
    const { slots, unscheduled } = generateSchedule(input);
    expect(unscheduled).toEqual([]);
    expect(slots.at(-1)?.startsAt.getTime()).toBeGreaterThanOrEqual(sunday.startsAt.getTime());
    // Every match is inside one of the two days.
    expect(scheduleProblems(input, slots)).toEqual([]);
  });

  test("shares the courts between two divisions", () => {
    const options = { teams: 8, pools: 2, poolMinutes: 45, playoffMinutes: 60 };
    const input = twelveTeams({
      courts: 4,
      matches: [
        ...poolsAndPlayoffs({ ...options, divisionId: "men" }),
        ...poolsAndPlayoffs({ ...options, divisionId: "women" }),
      ],
    });
    const { slots, unscheduled } = generateSchedule(input);
    expect(unscheduled).toEqual([]);
    expect(scheduleProblems(input, slots)).toEqual([]);
  });

  test("reports matches that wait for each other", () => {
    const match = (id: string, after: string): ScheduleMatch => ({
      id,
      divisionId: "div",
      phase: "POOL",
      teamIds: [],
      after: [after],
      minutes: 60,
      round: 0,
    });
    const input = twelveTeams({ matches: [match("a", "b"), match("b", "a")] });
    expect(generateSchedule(input).unscheduled).toHaveLength(2);
  });
});

// Helpers for checking hand-edited schedules.
const match = (id: string, teamIds: string[], extra: Partial<ScheduleMatch> = {}) => ({
  id,
  divisionId: "div",
  phase: "POOL" as const,
  teamIds,
  after: [],
  minutes: 60,
  round: 0,
  ...extra,
});
const input = twelveTeams({
  days: [saturday, sunday],
  minRestMinutes: 10,
  matches: [match("a", ["X", "Y"]), match("b", ["X", "Z"]), match("c", ["W", "V"])],
});
const at = (minutes: number) => new Date(saturday.startsAt.getTime() + minutes * 60_000);
const slot = (matchId: string, court: number, start: number, ref: string | null = null) => ({
  matchId,
  court,
  startsAt: at(start),
  endsAt: at(start + 60),
  refereeTeamId: ref,
});
const messages = (slots: ScheduleSlot[], data = input) =>
  scheduleProblems(data, slots).map((p) => p.message);

describe("checking an edited schedule", () => {
  test("a team playing twice at once blocks publishing", () => {
    const problems = scheduleProblems(input, [slot("a", 1, 0), slot("b", 2, 30)]);
    expect(problems.map((p) => p.message)).toEqual(["A team plays two matches at once."]);
    expect(canPublish(problems)).toBe(false);
  });

  test("a double-booked court blocks publishing", () => {
    expect(messages([slot("a", 1, 0), slot("c", 1, 30)])).toEqual(["Court 1 is double-booked."]);
  });

  test("a match at night, before the day or on a missing court blocks publishing", () => {
    // 22:00 on Saturday is between the two days.
    expect(messages([slot("a", 1, 14 * 60)])).toEqual([
      "The match is outside the tournament's times.",
    ]);
    expect(messages([slot("a", 4, -30)])).toEqual([
      "Court 4 doesn't exist.",
      "The match is outside the tournament's times.",
    ]);
  });
});

describe("checking referees", () => {
  test("a team can't play and referee at the same time", () => {
    expect(messages([slot("a", 1, 0), slot("c", 2, 30, "Y")])).toEqual([
      "A team plays and referees at the same time.",
    ]);
  });

  test("a team can't referee its own match or two matches at once", () => {
    expect(messages([slot("a", 1, 0, "X")])).toEqual(["A team can't referee its own match."]);
    expect(messages([slot("a", 1, 0, "Q"), slot("c", 2, 0, "Q")])).toEqual([
      "A team referees two matches at once.",
    ]);
  });
});

describe("checking order and rest", () => {
  test("a playoff before the pools end blocks publishing", () => {
    const withPlayoff = {
      ...input,
      matches: [...input.matches, match("qf", [], { phase: "PLAYOFF" })],
    };
    expect(messages([slot("a", 1, 0), slot("qf", 2, 30)], withPlayoff)).toEqual([
      "The match starts before a match it waits for has ended.",
    ]);
  });

  test("too little rest is only a warning", () => {
    const problems = scheduleProblems(input, [slot("a", 1, 0), slot("b", 2, 65)]);
    expect(problems).toEqual([
      {
        severity: "WARNING",
        code: "SHORT_REST",
        matchIds: ["a", "b"],
        teamIds: expect.any(Array),
        message: "A team rests less than 10 minutes.",
      },
    ]);
    expect(canPublish(problems)).toBe(true);
  });
});

// Matches per team per day, for checking the daily limit.
const perTeamPerDay = (input: ScheduleInput, slots: ScheduleSlot[]) => {
  const counts = new Map<string, number>();
  for (const slot of slots) {
    const day = slot.startsAt < sunday.startsAt ? "sat" : "sun";
    for (const team of input.matches.find((m) => m.id === slot.matchId)?.teamIds ?? [])
      counts.set(`${team}@${day}`, (counts.get(`${team}@${day}`) ?? 0) + 1);
  }
  return [...counts.values()];
};

describe("matches per team per day", () => {
  test("with pools of 6, a team could need 8 matches: too many for 2 days at 3 a day", () => {
    // 5 pool matches (3 on Saturday, 2 on Sunday) leave room for one playoff round
    // on Sunday, so the semifinals and the final don't fit.
    const input = twelveTeams({ days: [saturday, sunday], maxMatchesPerDay: 3 });
    const { slots, unscheduled } = generateSchedule(input);
    expect(unscheduled.map((u) => u.matchId)).toEqual(["div-SF1", "div-SF2", "div-F"]);
    expect(Math.max(...perTeamPerDay(input, slots))).toBeLessThanOrEqual(3);
    expect(scheduleProblems(input, slots)).toEqual([]);
  });

  test("keeps room for the playoff rounds a team could still play that day", () => {
    // 4 pools of 3: each team plays 2 pool matches, so only one playoff round fits
    // on the same day, and the semifinals and final move to the next day.
    const matches = [
      ...poolsAndPlayoffs({ teams: 12, pools: 4, poolMinutes: 50 }),
      ...poolsAndPlayoffs({ teams: 8, pools: 2, poolMinutes: 70, playoffMinutes: 70 }).filter(
        (m) => m.phase === "PLAYOFF",
      ),
    ];
    const input = twelveTeams({ days: [saturday, sunday], maxMatchesPerDay: 3, matches });
    const { slots, unscheduled } = generateSchedule(input);
    expect(unscheduled).toEqual([]);
    const onSunday = (id: string) =>
      (slots.find((slot) => slot.matchId === id)?.startsAt ?? saturday.startsAt) >= sunday.startsAt;
    expect(["div-QF1", "div-QF4"].some(onSunday)).toBe(false);
    expect(["div-SF1", "div-SF2", "div-F"].every(onSunday)).toBe(true);
  });

  test("says what doesn't fit when the limit needs more days", () => {
    const { unscheduled } = generateSchedule(twelveTeams({ maxMatchesPerDay: 3 }));
    expect(unscheduled.length).toBeGreaterThan(0);
    expect(new Set(unscheduled.map((u) => u.reason))).toEqual(
      new Set(["It doesn't fit in the tournament's days."]),
    );
  });
});

describe("checking the daily limit", () => {
  test("an edit over the limit is a warning", () => {
    const input = twelveTeams({ maxMatchesPerDay: 2, matches: [] });
    const matches = ["a", "b", "c"].map((id) => ({
      id,
      divisionId: "div",
      phase: "POOL" as const,
      teamIds: ["X", id],
      after: [],
      minutes: 60,
      round: 0,
    }));
    const at = (h: number) => new Date(saturday.startsAt.getTime() + h * 3_600_000);
    const slots = matches.map((m, i) => ({
      matchId: m.id,
      court: 1,
      startsAt: at(i * 2),
      endsAt: at(i * 2 + 1),
      refereeTeamId: null,
    }));
    expect(scheduleProblems({ ...input, matches }, slots)).toEqual([
      {
        severity: "WARNING",
        code: "OVER_DAILY_LIMIT",
        matchIds: ["a", "b", "c"],
        teamIds: ["X"],
        message: "A team plays more than 2 matches in one day.",
      },
    ]);
  });
});

// One court, 9:00 to 11:00. Pools of two divisions with different match
// lengths: after the first hour, the court has 60 minutes left.
const dayMatch = (id: string, divisionId: string, minutes: number, round: number) => ({
  id,
  divisionId,
  phase: "POOL" as const,
  teamIds: [`${id}-home`, `${id}-away`],
  after: [],
  minutes,
  round,
});
const twoHours = {
  startsAt: saturday.startsAt,
  endsAt: new Date(saturday.startsAt.getTime() + 2 * 3_600_000),
};
const endOfDayInput = (matches: ReturnType<typeof dayMatch>[]): ScheduleInput => ({
  days: [twoHours],
  courts: 1,
  minRestMinutes: 0,
  referees: "DEDICATED",
  matches,
});
const startOf = (slots: ScheduleSlot[], id: string) =>
  slots.find((slot) => slot.matchId === id)?.startsAt.getTime();
const minutesIn = (minutes: number) => saturday.startsAt.getTime() + minutes * 60_000;

describe("the end of the day", () => {
  test("a shorter match takes the last hour that a longer, more urgent one can't use", () => {
    const { slots, unscheduled } = generateSchedule(
      endOfDayInput([
        dayMatch("first", "div-a", 60, 0),
        // More urgent (round 1), but 75 minutes don't fit in the last hour.
        dayMatch("long", "div-a", 75, 1),
        // Less urgent (round 2), and 50 minutes fit.
        dayMatch("short", "div-b", 50, 2),
      ]),
    );
    expect(startOf(slots, "first")).toBe(minutesIn(0));
    expect(startOf(slots, "short")).toBe(minutesIn(60));
    expect(unscheduled.map((u) => u.matchId)).toEqual(["long"]);
  });

  test("the long match goes to the next day instead of closing the court for nothing", () => {
    const sunday2h = {
      startsAt: sunday.startsAt,
      endsAt: new Date(sunday.startsAt.getTime() + 2 * 3_600_000),
    };
    const { slots, unscheduled } = generateSchedule({
      ...endOfDayInput([
        dayMatch("first", "div-a", 60, 0),
        dayMatch("long", "div-a", 75, 1),
        dayMatch("short", "div-b", 50, 2),
      ]),
      days: [twoHours, sunday2h],
    });
    expect(unscheduled).toEqual([]);
    expect(startOf(slots, "short")).toBe(minutesIn(60));
    expect(startOf(slots, "long")).toBe(sunday.startsAt.getTime());
  });

  test("when nothing fits, the court closes until the next day", () => {
    const { slots, unscheduled } = generateSchedule(
      endOfDayInput([dayMatch("first", "div-a", 90, 0), dayMatch("long", "div-b", 75, 1)]),
    );
    expect(slots.map((s) => s.matchId)).toEqual(["first"]);
    expect(unscheduled.map((u) => u.matchId)).toEqual(["long"]);
  });
});
