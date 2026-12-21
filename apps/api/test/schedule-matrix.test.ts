// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { describe, expect, test } from "vitest";
import {
  DEFAULT_POOL_FORMAT,
  DEFAULT_ROUND_FORMATS,
  PLAYOFF_TEAM_COUNTS,
  defaultPoolName,
  type MatchFormat,
} from "../../shared/game-setup.ts";
import { scheduleProblems } from "../src/modules/scheduling/check.ts";
import {
  generateSchedule,
  type ScheduleInput,
  type ScheduleSlot,
  type TournamentDay,
} from "../src/modules/scheduling/generate.ts";
import { divisionMatches, type DivisionSetup } from "../src/modules/scheduling/matches.ts";

// RALLY-83: Generate on many shapes of tournament, not only the mockups' 12
// teams. Every case is built the way the API builds it (Game set up → matches
// → generator) and checked against the rules the schedule must keep.

const MINUTE = 60_000;

// Montreal in November is UTC-5: 9:00 is 14:00Z.
const day = (date: string, from = 9, to = 21): TournamentDay => {
  const midnight = Date.parse(`${date}T05:00Z`);
  return {
    startsAt: new Date(midnight + from * 60 * MINUTE),
    endsAt: new Date(midnight + to * 60 * MINUTE),
  };
};
const DAYS = [day("2027-11-13"), day("2027-11-14"), day("2027-11-15")];

// Pool sizes as even as possible: 10 teams in 3 pools → 4, 3, 3.
const split = (teams: number, pools: number) =>
  Array.from({ length: pools }, (_, i) => Math.floor(teams / pools) + (i < teams % pools ? 1 : 0));

type Shape = {
  teams: number;
  pools: number;
  playoffTeams?: number;
  thirdPlace?: boolean;
  format?: MatchFormat;
  id?: string;
};

const division = ({
  teams,
  pools,
  playoffTeams,
  thirdPlace = false,
  format = DEFAULT_POOL_FORMAT,
  id = "div",
}: Shape): DivisionSetup => {
  let next = 0;
  return {
    id,
    pools: split(teams, pools).map((size, index) => ({
      id: `${id}-pool${index}`,
      name: defaultPoolName(index),
      format,
      teamIds: Array.from({ length: size }, () => `${id}-team${++next}`),
    })),
    playoff:
      playoffTeams === undefined
        ? null
        : {
            name: "Gold bracket",
            teamCount: playoffTeams,
            thirdPlaceGame: thirdPlace,
            rounds: DEFAULT_ROUND_FORMATS,
          },
  };
};

const input = (
  divisions: DivisionSetup[],
  overrides: Partial<ScheduleInput> = {},
): ScheduleInput => ({
  days: DAYS,
  courts: 3,
  minRestMinutes: 0,
  maxMatchesPerDay: undefined,
  referees: "TEAMS",
  matches: divisionMatches(divisions),
  ...overrides,
});

const dayOf = (days: TournamentDay[], at: Date) =>
  days.findIndex((d) => d.startsAt <= at && at < d.endsAt);

// The rules a generated schedule keeps, checked one by one so a failure says
// which rule broke.
const expectValid = (scheduleInput: ScheduleInput) => {
  const { slots, unscheduled } = generateSchedule(scheduleInput);
  const matches = new Map(scheduleInput.matches.map((m) => [m.id, m]));
  const slotOf = new Map(slots.map((s) => [s.matchId, s]));

  // Every match is placed once, or reported as not fitting.
  const placedOrNot = [...slots.map((s) => s.matchId), ...unscheduled.map((u) => u.matchId)];
  expect(placedOrNot.sort()).toEqual([...matches.keys()].sort());
  expect(new Set(slots.map((s) => s.matchId)).size).toBe(slots.length);

  // The rule checker finds no error in what Generate made.
  const errors = scheduleProblems(scheduleInput, slots).filter((p) => p.severity === "ERROR");
  expect(errors).toEqual([]);

  for (const slot of slots) {
    const match = matches.get(slot.matchId)!;
    // Inside one day, on a real court, for the match's length.
    expect(dayOf(scheduleInput.days, slot.startsAt)).toBeGreaterThanOrEqual(0);
    expect(slot.court).toBeGreaterThanOrEqual(1);
    expect(slot.court).toBeLessThanOrEqual(scheduleInput.courts);
    expect((slot.endsAt.getTime() - slot.startsAt.getTime()) / MINUTE).toBe(match.minutes);
    // A playoff match waits for what feeds it and for its division's pools.
    if (match.phase === "PLAYOFF") {
      for (const id of match.after)
        if (slotOf.has(id)) expect(slotOf.get(id)!.endsAt <= slot.startsAt).toBe(true);
      for (const other of scheduleInput.matches)
        if (other.phase === "POOL" && other.divisionId === match.divisionId && slotOf.has(other.id))
          expect(slotOf.get(other.id)!.endsAt <= slot.startsAt).toBe(true);
    }
    // A referee is a team of the same division that isn't in the match.
    if (slot.refereeTeamId !== null) {
      expect(match.teamIds).not.toContain(slot.refereeTeamId);
      expect(slot.refereeTeamId.startsWith(`${match.divisionId}-`)).toBe(true);
    }
  }
  if (scheduleInput.referees === "DEDICATED")
    expect(slots.every((s) => s.refereeTeamId === null)).toBe(true);
  return { slots, unscheduled, matches };
};

// Pool matches a team plays on each day, at most the daily limit.
const mostPoolMatchesInADay = (scheduleInput: ScheduleInput, slots: ScheduleSlot[]): number => {
  const counts = new Map<string, number>();
  const matches = new Map(scheduleInput.matches.map((m) => [m.id, m]));
  for (const slot of slots)
    for (const team of matches.get(slot.matchId)!.teamIds) {
      const key = `${team}@${dayOf(scheduleInput.days, slot.startsAt)}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  return Math.max(0, ...counts.values());
};

describe("one division, every team count from 2 to 32", () => {
  // Pools of about 4, and the largest bracket the teams can fill.
  const cases = Array.from({ length: 31 }, (_, i) => i + 2).map((teams) => ({
    teams,
    pools: Math.max(1, Math.round(teams / 4)),
    playoffTeams: [...PLAYOFF_TEAM_COUNTS].reverse().find((n) => n <= teams),
  }));

  test.each(cases)("$teams teams in $pools pools, top $playoffTeams", (shape) => {
    const scheduleInput = input([division({ ...shape, thirdPlace: true })], { courts: 4 });
    const { unscheduled, slots } = expectValid(scheduleInput);
    expect(unscheduled).toEqual([]);
    const pool = slots.filter((s) => s.matchId.startsWith("pool:"));
    // n(n-1)/2 matches in each pool.
    const expected = split(shape.teams, shape.pools).reduce((sum, n) => sum + (n * (n - 1)) / 2, 0);
    expect(pool).toHaveLength(expected);
  });
});

describe("pool sizes", () => {
  test.each([
    [6, 1],
    [7, 1],
    [9, 3],
    [10, 3],
    [11, 2],
    [13, 4],
    [15, 4],
    [17, 3],
    [20, 5],
    [24, 8],
    [25, 5],
  ])("%i teams in %i pools, uneven and odd pools", (teams, pools) => {
    const { unscheduled } = expectValid(input([division({ teams, pools, playoffTeams: 4 })]));
    expect(unscheduled).toEqual([]);
  });

  test("a pool of 2 plays one match", () => {
    const { slots } = expectValid(input([division({ teams: 2, pools: 1 })]));
    expect(slots).toHaveLength(1);
  });

  test("with 5 teams on 2 courts, the team sitting out referees one match a round", () => {
    const scheduleInput = input([division({ teams: 5, pools: 1 })], { courts: 2 });
    const { slots } = expectValid(scheduleInput);
    // 5 rounds of 2 matches: one free team a round, so 5 refereed matches.
    expect(slots).toHaveLength(10);
    expect(slots.filter((s) => s.refereeTeamId !== null)).toHaveLength(5);
  });
});

describe("brackets", () => {
  test.each([
    [2, false, 1],
    [4, false, 3],
    [4, true, 4],
    [8, false, 7],
    [8, true, 8],
    [16, false, 15],
    [16, true, 16],
  ])("top %i, third place %s: %i playoff matches", (playoffTeams, thirdPlace, games) => {
    const shape = { teams: 16, pools: 4, playoffTeams, thirdPlace };
    const { slots } = expectValid(input([division(shape)], { courts: 4 }));
    expect(slots.filter((s) => !s.matchId.startsWith("pool:"))).toHaveLength(games);
  });

  test("the final starts after both semifinals end", () => {
    const { slots } = expectValid(
      input([division({ teams: 8, pools: 2, playoffTeams: 4, thirdPlace: true })]),
    );
    const at = (code: string) => slots.find((s) => s.matchId === `div:${code}`)!;
    expect(at("F").startsAt >= at("SF1").endsAt).toBe(true);
    expect(at("F").startsAt >= at("SF2").endsAt).toBe(true);
    expect(at("3RD").startsAt >= at("SF2").endsAt).toBe(true);
  });

  test("playoff matches get no referee: their teams aren't known yet", () => {
    const { slots } = expectValid(input([division({ teams: 12, pools: 3, playoffTeams: 8 })]));
    expect(
      slots.filter((s) => !s.matchId.startsWith("pool:")).every((s) => s.refereeTeamId === null),
    ).toBe(true);
  });
});

describe("courts", () => {
  test.each([1, 2, 3, 4, 6, 10])("%i courts, never double-booked", (courts) => {
    const { slots } = expectValid(
      input([division({ teams: 12, pools: 3, playoffTeams: 4 })], { courts }),
    );
    expect(Math.max(...slots.map((s) => s.court))).toBeLessThanOrEqual(courts);
  });

  test("more courts finish sooner", () => {
    const shape = { teams: 16, pools: 4, playoffTeams: 8 };
    const end = (courts: number) =>
      Math.max(
        ...generateSchedule(input([division(shape)], { courts })).slots.map((s) =>
          s.endsAt.getTime(),
        ),
      );
    expect(end(4)).toBeLessThan(end(2));
  });

  test("one court plays every match one after the other", () => {
    const { slots } = expectValid(input([division({ teams: 6, pools: 2 })], { courts: 1 }));
    const sorted = [...slots].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
    for (let i = 1; i < sorted.length; i++)
      expect(sorted[i].startsAt >= sorted[i - 1].endsAt).toBe(true);
  });
});

describe("days and what doesn't fit", () => {
  test("a short day reports the matches that don't fit, and places the rest", () => {
    const scheduleInput = input([division({ teams: 12, pools: 2, playoffTeams: 8 })], {
      days: [day("2027-11-13", 9, 12)],
    });
    const { slots, unscheduled } = expectValid(scheduleInput);
    expect(slots.length).toBeGreaterThan(0);
    expect(unscheduled.length).toBeGreaterThan(0);
    expect(unscheduled.every((u) => u.reason === "It doesn't fit in the tournament's days.")).toBe(
      true,
    );
  });

  test("a day too short for any match places nothing", () => {
    const { slots, unscheduled } = expectValid(
      input([division({ teams: 4, pools: 1 })], {
        days: [
          {
            startsAt: DAYS[0].startsAt,
            endsAt: new Date(DAYS[0].startsAt.getTime() + 20 * MINUTE),
          },
        ],
      }),
    );
    expect(slots).toEqual([]);
    expect(unscheduled).toHaveLength(6);
  });

  test("a second day takes what doesn't fit on the first", () => {
    const shape = { teams: 12, pools: 2, playoffTeams: 8 };
    const one = generateSchedule(input([division(shape)], { days: [day("2027-11-13", 9, 17)] }));
    const two = expectValid(
      input([division(shape)], { days: [day("2027-11-13", 9, 17), day("2027-11-14", 9, 17)] }),
    );
    expect(one.unscheduled.length).toBeGreaterThan(0);
    expect(two.unscheduled).toEqual([]);
  });

  test("days given out of order are used in order", () => {
    const { unscheduled } = expectValid(
      input([division({ teams: 8, pools: 2, playoffTeams: 4 })], {
        days: [day("2027-11-14"), day("2027-11-13")],
      }),
    );
    expect(unscheduled).toEqual([]);
  });
});

describe("most matches per team per day", () => {
  test.each([1, 2, 3, 4])("a limit of %i is never passed by pool matches", (max) => {
    const scheduleInput = input([division({ teams: 12, pools: 2 })], {
      maxMatchesPerDay: max,
      days: [
        day("2027-11-13"),
        day("2027-11-14"),
        day("2027-11-15"),
        day("2027-11-16"),
        day("2027-11-17"),
        day("2027-11-18"),
      ],
    });
    const { slots } = expectValid(scheduleInput);
    expect(mostPoolMatchesInADay(scheduleInput, slots)).toBeLessThanOrEqual(max);
  });

  test("the mockups' weekend: quarterfinals Saturday, semis and finals Sunday", () => {
    const scheduleInput = input(
      [division({ teams: 12, pools: 4, playoffTeams: 8, thirdPlace: true })],
      { maxMatchesPerDay: 3, days: [day("2027-11-13", 9, 18), day("2027-11-14", 9, 14)] },
    );
    const { slots, unscheduled } = expectValid(scheduleInput);
    expect(unscheduled).toEqual([]);
    const dayOfCode = (code: string) =>
      dayOf(scheduleInput.days, slots.find((s) => s.matchId === `div:${code}`)!.startsAt);
    expect(dayOfCode("QF1")).toBe(0);
    expect(dayOfCode("SF1")).toBe(1);
    expect(dayOfCode("F")).toBe(1);
  });

  test("too low a limit for the days reports what doesn't fit", () => {
    const { unscheduled } = expectValid(
      input([division({ teams: 8, pools: 1 })], { maxMatchesPerDay: 1, days: [day("2027-11-13")] }),
    );
    expect(unscheduled.length).toBeGreaterThan(0);
  });
});

describe("several divisions share the courts", () => {
  const divisions = [
    division({ id: "coed", teams: 12, pools: 3, playoffTeams: 8, thirdPlace: true }),
    division({ id: "women", teams: 6, pools: 2, playoffTeams: 4 }),
    division({ id: "men", teams: 9, pools: 3, playoffTeams: 2 }),
  ];

  test("no court is double-booked across divisions", () => {
    const { unscheduled } = expectValid(input(divisions, { courts: 4 }));
    expect(unscheduled).toEqual([]);
  });

  test("referees come from their own division", () => {
    const { slots, matches } = expectValid(input(divisions, { courts: 4 }));
    for (const slot of slots)
      if (slot.refereeTeamId)
        expect(slot.refereeTeamId.split("-")[0]).toBe(matches.get(slot.matchId)!.divisionId);
  });

  // Pools come first everywhere; a division's playoffs only start early on a
  // court that would otherwise sit idle.
  test("with courts to spare, one division's playoffs start while another is in pools", () => {
    // Co-ed's pools of 6 play 5 rounds; men's pools of 3 play 3.
    const long = [
      division({ id: "coed", teams: 12, pools: 2, playoffTeams: 4 }),
      division({ id: "men", teams: 9, pools: 3, playoffTeams: 2 }),
    ];
    const { slots, matches } = expectValid(input(long, { courts: 12 }));
    const menFinal = slots.find((s) => s.matchId === "men:F")!;
    const coedPools = slots.filter(
      (s) => matches.get(s.matchId)!.divisionId === "coed" && s.matchId.startsWith("pool:"),
    );
    expect(coedPools.some((s) => s.endsAt > menFinal.startsAt)).toBe(true);
  });
});

describe("match formats", () => {
  test.each([
    [{ ...DEFAULT_POOL_FORMAT, setsPerMatch: 1, pointsToWin: 15, timeoutsPerTeam: 0 }],
    [{ ...DEFAULT_POOL_FORMAT, setsPerMatch: 3 }],
    [
      {
        ...DEFAULT_POOL_FORMAT,
        setsPerMatch: 5,
        pointsToWin: 30,
        timeoutsPerTeam: 3,
        timeoutSeconds: 120,
      },
    ],
  ])("matches are booked for their format's length", (format) => {
    const { slots, matches } = expectValid(input([division({ teams: 8, pools: 2, format })]));
    for (const slot of slots)
      expect((slot.endsAt.getTime() - slot.startsAt.getTime()) / MINUTE).toBe(
        matches.get(slot.matchId)!.minutes,
      );
  });
});

describe("referees", () => {
  test("dedicated referees: none assigned", () => {
    expectValid(
      input([division({ teams: 12, pools: 3, playoffTeams: 8 })], { referees: "DEDICATED" }),
    );
  });

  test("duty is spread evenly when there are free teams", () => {
    const { slots } = expectValid(input([division({ teams: 12, pools: 2 })], { courts: 3 }));
    const duties = new Map<string, number>();
    for (const s of slots)
      if (s.refereeTeamId) duties.set(s.refereeTeamId, (duties.get(s.refereeTeamId) ?? 0) + 1);
    expect(Math.max(...duties.values()) - Math.min(...duties.values())).toBeLessThanOrEqual(1);
  });

  test("when every team plays, the match has no referee instead of a clash", () => {
    // 4 teams on 2 courts: all 4 play in every round.
    const { slots } = expectValid(input([division({ teams: 4, pools: 1 })], { courts: 2 }));
    expect(slots.some((s) => s.refereeTeamId === null)).toBe(true);
  });
});

describe("the same input always gives the same schedule", () => {
  test.each([
    { teams: 7, pools: 2, playoffTeams: 4 },
    { teams: 16, pools: 4, playoffTeams: 8, thirdPlace: true },
    { teams: 30, pools: 6, playoffTeams: 16 },
  ])("$teams teams", (shape) => {
    const a = generateSchedule(input([division(shape)], { courts: 5, maxMatchesPerDay: 3 }));
    const b = generateSchedule(input([division(shape)], { courts: 5, maxMatchesPerDay: 3 }));
    expect(b).toEqual(a);
  });
});

describe("a large tournament", () => {
  test("4 divisions, 64 teams, 8 courts, 2 days, in well under a second", () => {
    const divisions = [
      division({ id: "a", teams: 16, pools: 4, playoffTeams: 8, thirdPlace: true }),
      division({ id: "b", teams: 16, pools: 4, playoffTeams: 8 }),
      division({ id: "c", teams: 20, pools: 5, playoffTeams: 16 }),
      division({ id: "d", teams: 12, pools: 3, playoffTeams: 4 }),
    ];
    const started = performance.now();
    const { unscheduled } = expectValid(
      input(divisions, { courts: 8, maxMatchesPerDay: 4, days: DAYS.slice(0, 2) }),
    );
    expect(performance.now() - started).toBeLessThan(1000);
    expect(unscheduled).toEqual([]);
  });
});

const lockedShape = { teams: 12, pools: 3, playoffTeams: 8, thirdPlace: true };

// Generates once, then locks some matches somewhere else and generates again.
const regenerate = (pick: (slots: ScheduleSlot[]) => ScheduleSlot[]) => {
  const base = input([division(lockedShape)]);
  const first = generateSchedule(base).slots;
  const fixed = pick(first);
  return { fixed, ...expectValid({ ...base, fixed }) };
};

describe("locked matches (RALLY-306)", () => {
  test("a locked match keeps its court, time and referee", () => {
    const moved = (slots: ScheduleSlot[]) => {
      const slot = slots.find((s) => s.matchId.startsWith("pool:"))!;
      // Late in the afternoon, on court 3.
      const startsAt = new Date(DAYS[0].startsAt.getTime() + 6 * 60 * MINUTE);
      return [
        {
          ...slot,
          court: 3,
          startsAt,
          endsAt: new Date(startsAt.getTime() + (slot.endsAt.getTime() - slot.startsAt.getTime())),
        },
      ];
    };
    const { fixed, slots } = regenerate(moved);
    const kept = slots.find((s) => s.matchId === fixed[0].matchId)!;
    expect(kept).toEqual(fixed[0]);
  });

  test("other matches keep clear of a locked match's court and teams", () => {
    const { fixed, slots, matches } = regenerate((first) => first.filter((_, i) => i % 5 === 0));
    for (const lock of fixed) {
      const teams = matches.get(lock.matchId)!.teamIds;
      for (const slot of slots) {
        if (slot.matchId === lock.matchId) continue;
        const overlaps = slot.startsAt < lock.endsAt && lock.startsAt < slot.endsAt;
        if (!overlaps) continue;
        expect(slot.court).not.toBe(lock.court);
        expect(matches.get(slot.matchId)!.teamIds.some((t) => teams.includes(t))).toBe(false);
      }
    }
  });
});

describe("locked matches: order, all locked, referees", () => {
  test("a locked final at its old time still comes after the semifinals", () => {
    const { slots } = regenerate((first) => first.filter((s) => s.matchId === "div:F"));
    const at = (code: string) => slots.find((s) => s.matchId === `div:${code}`)!;
    expect(at("SF1").endsAt <= at("F").startsAt).toBe(true);
  });

  test("locking every match gives the same schedule back", () => {
    const base = input([division(lockedShape)]);
    const first = generateSchedule(base).slots;
    const again = generateSchedule({ ...base, fixed: first }).slots;
    expect(again).toEqual(first);
  });

  test("dedicated referees: locked matches lose their team referee too", () => {
    const base = input([division(lockedShape)]);
    const first = generateSchedule(base).slots;
    const { slots } = generateSchedule({
      ...base,
      referees: "DEDICATED",
      fixed: first.slice(0, 3),
    });
    expect(slots.every((s) => s.refereeTeamId === null)).toBe(true);
  });
});
