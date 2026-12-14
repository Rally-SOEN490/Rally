// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { describe, expect, test } from "vitest";
import {
  DEFAULT_POOL_FORMAT,
  DEFAULT_ROUND_FORMATS,
  matchMinutes,
} from "../../shared/game-setup.ts";
import { defaultDays, parseDays } from "../src/modules/scheduling/days.ts";
import { divisionMatches } from "../src/modules/scheduling/matches.ts";
import { testDb } from "./helpers.ts";
import {
  call,
  coed,
  cup,
  draft,
  pool,
  savePlayoffs,
  savePools,
  saveAssignment,
  teamIds,
  women,
  womenTeamIds,
} from "./game-setup-helpers.ts";

// RALLY-83: the matches built from Game set up, and the Schedule tab's API.

type Match = {
  key: string;
  phase: "POOL" | "PLAYOFF";
  code: string | null;
  teamIds: string[];
  placeholders: [string, string] | null;
  court: number | null;
  startsAt: string | null;
  refereeTeamId: string | null;
  unscheduledReason: string | null;
};

const scheduleUrl = (tournamentId = cup, path = "") =>
  `/tournaments/${tournamentId}/schedule${path}`;
const getSchedule = (uid: string | null = "Verdun Volley", tournamentId = cup) =>
  call("GET", uid, scheduleUrl(tournamentId));
const generate = (payload: object, uid = "Verdun Volley", tournamentId = cup) =>
  call("POST", uid, scheduleUrl(tournamentId, "/generate"), payload);

// The mockup's weekend: Sat 9:00–18:00 and Sun 9:00–14:00.
const weekend = [
  { startsAt: "2027-11-15T09:00", endsAt: "2027-11-15T18:00" },
  { startsAt: "2027-11-16T09:00", endsAt: "2027-11-16T14:00" },
];
const options = { teamReferees: true, maxMatchesPerDay: 3, days: weekend };

// Co-ed B's 12 teams in 4 pools of 3, the top 8 to a Gold bracket with a 3rd place game.
const fourPoolsOfThree = async () => {
  const saved = await savePools({
    format: "NORMAL",
    pools: ["A", "B", "C", "D"].map((letter) => pool(`Pool ${letter}`, 3)),
  });
  expect(saved.statusCode).toBe(200);
  const poolIds = saved.json().pools.pools.map((p: { id: string }) => p.id) as string[];
  const assigned = await saveAssignment(
    poolIds.map((poolId, i) => ({ poolId, teamIds: teamIds.slice(3 * i, 3 * i + 3) })),
  );
  expect(assigned.statusCode).toBe(200);
  const playoffs = await savePlayoffs({ name: "Gold bracket", teamCount: 8, thirdPlaceGame: true });
  expect(playoffs.statusCode).toBe(200);
};

describe("match length", () => {
  test("the default pool format books 50 minutes, like the mockups", () => {
    expect(matchMinutes(DEFAULT_POOL_FORMAT)).toBe(50);
  });

  test("a best of 3 books longer than 2 sets", () => {
    expect(matchMinutes(DEFAULT_ROUND_FORMATS.QUARTERFINAL)).toBeGreaterThan(50);
  });
});

describe("matches from Game set up", () => {
  const division = {
    id: "co-ed",
    pools: ["A", "B", "C", "D"].map((letter) => ({
      id: letter,
      name: `Pool ${letter}`,
      format: DEFAULT_POOL_FORMAT,
      teamIds: [1, 2, 3].map((n) => `${letter}${n}`),
    })),
    playoff: {
      name: "Gold bracket",
      teamCount: 8,
      thirdPlaceGame: true,
      rounds: DEFAULT_ROUND_FORMATS,
    },
  };

  test("4 pools of 3 and a Gold bracket of 8 with 3rd place give 12 + 8 matches", () => {
    const matches = divisionMatches([division]);
    expect(matches.filter((m) => m.phase === "POOL")).toHaveLength(12);
    expect(matches.filter((m) => m.phase === "PLAYOFF").map((m) => m.code)).toEqual([
      "QF1",
      "QF2",
      "QF3",
      "QF4",
      "SF1",
      "SF2",
      "F",
      "3RD",
    ]);
  });

  test("each playoff match waits for the matches that feed it", () => {
    const byCode = new Map(divisionMatches([division]).map((m) => [m.code, m]));
    expect(byCode.get("SF2")!.after).toEqual(["co-ed:QF3", "co-ed:QF4"]);
    expect(byCode.get("F")!.after).toEqual(["co-ed:SF1", "co-ed:SF2"]);
    expect(byCode.get("3RD")!.placeholders).toEqual(["L SF1", "L SF2"]);
    expect(byCode.get("QF1")!.placeholders).toEqual(["A1", "D2"]);
  });

  test("the same Game set up always gives the same match ids", () => {
    expect(divisionMatches([division]).map((m) => m.id)).toEqual(
      divisionMatches([division]).map((m) => m.id),
    );
  });

  test("no playoff gives pool matches only", () => {
    expect(divisionMatches([{ ...division, playoff: null }])).toHaveLength(12);
  });
});

describe("days", () => {
  test("a weekend tournament gets one day per date", () => {
    expect(defaultDays(new Date("2027-11-15T14:00Z"), new Date("2027-11-16T19:00Z"))).toEqual([
      { startsAt: "2027-11-15T09:00", endsAt: "2027-11-15T14:00" },
      { startsAt: "2027-11-16T09:00", endsAt: "2027-11-16T14:00" },
    ]);
  });

  test("no dates, no days", () => {
    expect(defaultDays(null, null)).toEqual([]);
  });

  test.each([
    [[], "noDays"],
    [[{ startsAt: "2027-11-15T18:00", endsAt: "2027-11-15T09:00" }], "endBeforeStart"],
    [[{ startsAt: "2027-02-30T09:00", endsAt: "2027-02-30T18:00" }], "invalidTime"],
    [
      [
        { startsAt: "2027-11-15T09:00", endsAt: "2027-11-15T18:00" },
        { startsAt: "2027-11-15T17:00", endsAt: "2027-11-15T20:00" },
      ],
      "overlap",
    ],
  ])("rejects %j", (days, problem) => {
    expect(parseDays(days)).toBe(problem);
  });
});

describe("GET /tournaments/:id/schedule", () => {
  test("before Generate: no schedule, the default options and what will be scheduled", async () => {
    await fourPoolsOfThree();
    const response = await getSchedule();
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.schedule).toBeNull();
    expect(body.courts).toBe(3);
    expect(body.options).toEqual({
      teamReferees: true,
      maxMatchesPerDay: 3,
      days: [{ startsAt: "2027-11-15T09:00", endsAt: "2027-11-15T19:00" }],
    });
    const coedSummary = body.divisions.find((d: { id: string }) => d.id === coed);
    expect(coedSummary).toMatchObject({ ready: true, poolMatches: 12, playoffMatches: 8 });
    expect(body.divisions.find((d: { id: string }) => d.id === women).ready).toBe(false);
  });

  test("is not found for another organizer, and forbidden to players", async () => {
    expect((await getSchedule("Laval Volley")).statusCode).toBe(404);
    expect((await getSchedule("lea")).statusCode).toBe(403);
    expect((await getSchedule(null)).statusCode).toBe(401);
  });
});

describe("rate limiting schedule generation", () => {
  test("rate-limits generation by organizer and tournament", async () => {
    const request = (uid: string | null) =>
      call("POST", uid, scheduleUrl(cup, "/generate"), options);

    for (let attempt = 0; attempt < 6; attempt++)
      expect((await request(null)).statusCode).toBe(401);

    for (let attempt = 0; attempt < 5; attempt++)
      expect((await request("Verdun Volley")).statusCode).toBe(409);

    const limited = await request("Verdun Volley");
    expect(limited.statusCode).toBe(429);
    expect(limited.headers["retry-after"]).toBeDefined();

    expect((await request("Laval Volley")).statusCode).toBe(404);
  });
});

describe("POST /tournaments/:id/schedule/generate", () => {
  test("fits the mockup's 20 matches over the weekend with no problems", async () => {
    await fourPoolsOfThree();
    const response = await generate(options);
    expect(response.statusCode).toBe(200);
    const { schedule } = response.json();
    const matches = schedule.matches as Match[];
    expect(matches).toHaveLength(20);
    expect(matches.every((m) => m.unscheduledReason === null)).toBe(true);
    expect(schedule.problems).toEqual([]);
    expect(schedule.status).toBe("DRAFT");

    // Pools Saturday from 9:00 with a team referee, the quarterfinals Saturday,
    // the semis and finals Sunday: a quarterfinalist already plays 3 on Saturday.
    const pools = matches.filter((m) => m.phase === "POOL");
    expect(pools.every((m) => m.startsAt!.startsWith("2027-11-15"))).toBe(true);
    expect(pools.every((m) => m.refereeTeamId !== null)).toBe(true);
    const at = (code: string) => matches.find((m) => m.code === code)!.startsAt!;
    expect(at("QF1").startsWith("2027-11-15")).toBe(true);
    expect(at("SF1").startsWith("2027-11-16T09:00")).toBe(true);
    expect(at("F").startsWith("2027-11-16")).toBe(true);
    expect(
      matches.filter((m) => m.phase === "PLAYOFF").every((m) => m.refereeTeamId === null),
    ).toBe(true);
  });

  test("saves the draft: the next GET shows it with the options used", async () => {
    await fourPoolsOfThree();
    await generate({ ...options, teamReferees: false });
    const body = (await getSchedule()).json();
    expect(body.options).toEqual({ teamReferees: false, maxMatchesPerDay: 3, days: weekend });
    expect(body.schedule.outOfDate).toBe(false);
    expect((body.schedule.matches as Match[]).every((m) => m.refereeTeamId === null)).toBe(true);
  });

  test("generating again replaces the draft, and gives the same schedule", async () => {
    await fourPoolsOfThree();
    const first = (await generate(options)).json().schedule.matches;
    const second = (await generate(options)).json().schedule.matches;
    expect(second).toEqual(first);
    expect(await testDb.schedule.count({ where: { tournamentId: cup } })).toBe(1);
  });

  test("says which matches don't fit", async () => {
    await fourPoolsOfThree();
    const response = await generate({
      ...options,
      days: [{ startsAt: "2027-11-15T09:00", endsAt: "2027-11-15T12:00" }],
    });
    const matches = response.json().schedule.matches as Match[];
    const unscheduled = matches.filter((m) => m.unscheduledReason !== null);
    expect(unscheduled.length).toBeGreaterThan(0);
    expect(unscheduled.every((m) => m.court === null && m.startsAt === null)).toBe(true);
    expect(unscheduled[0].unscheduledReason).toBe("It doesn't fit in the tournament's days.");
  });
});

describe("the saved draft", () => {
  test("shows the schedule is out of date once the pools change", async () => {
    await fourPoolsOfThree();
    await generate(options);
    // Women A gets a pool: two more teams, one more match.
    await savePools({ format: "NORMAL", pools: [pool("Pool A", 2)] }, "Verdun Volley", women);
    await call(
      "PUT",
      "Verdun Volley",
      `/tournaments/${cup}/divisions/${women}/game-setup/pools/assignment`,
      {
        pools: [
          {
            poolId: (await testDb.pool.findFirstOrThrow({ where: { divisionId: women } })).id,
            teamIds: womenTeamIds,
          },
        ],
      },
    );
    expect((await getSchedule()).json().schedule.outOfDate).toBe(true);
  });
});

describe("POST /tournaments/:id/schedule/generate refuses", () => {
  test("needs a division with pools", async () => {
    const response = await generate(options);
    expect(response.statusCode).toBe(409);
    expect(response.json().message).toBe(
      "Save the pools of a division and assign its teams first.",
    );
  });

  test("needs the tournament's courts", async () => {
    await testDb.tournament.update({ where: { id: draft }, data: { courts: null } });
    const response = await generate(options, "Verdun Volley", draft);
    expect(response.statusCode).toBe(409);
    expect(response.json().message).toBe(
      "Set the number of courts in the tournament's details first.",
    );
  });

  test("rejects overlapping days and unknown fields", async () => {
    await fourPoolsOfThree();
    const overlapping = await generate({
      ...options,
      days: [weekend[0], { startsAt: "2027-11-15T17:00", endsAt: "2027-11-15T20:00" }],
    });
    expect(overlapping.statusCode).toBe(400);
    expect(overlapping.json().message).toBe("Two days overlap.");
    expect((await generate({ ...options, minRest: 10 })).statusCode).toBe(400);
    expect((await generate({ ...options, maxMatchesPerDay: 0 })).statusCode).toBe(400);
  });

  test("only the tournament's organizer can generate", async () => {
    await fourPoolsOfThree();
    expect((await generate(options, "Laval Volley")).statusCode).toBe(404);
    expect((await generate(options, "lea")).statusCode).toBe(403);
    expect(await testDb.schedule.count()).toBe(0);
  });
});

describe("several divisions and pool formats", () => {
  // Women A: its 2 teams in one pool of 2.
  const womenInOnePool = async () => {
    const saved = await savePools(
      { format: "NORMAL", pools: [pool("Pool A", 2)] },
      "Verdun Volley",
      women,
    );
    expect(saved.statusCode).toBe(200);
    const poolId = saved.json().pools.pools[0].id;
    const assigned = await call(
      "PUT",
      "Verdun Volley",
      `/tournaments/${cup}/divisions/${women}/game-setup/pools/assignment`,
      { pools: [{ poolId, teamIds: womenTeamIds }] },
    );
    expect(assigned.statusCode).toBe(200);
  };

  test("schedules every ready division together on the shared courts", async () => {
    await fourPoolsOfThree();
    await womenInOnePool();
    const { schedule, divisions } = (await generate(options)).json();
    const matches = schedule.matches as (Match & { divisionId: string })[];
    expect(divisions.every((d: { ready: boolean }) => d.ready)).toBe(true);
    expect(matches.filter((m) => m.divisionId === women)).toHaveLength(1);
    expect(matches.filter((m) => m.divisionId === coed)).toHaveLength(20);
    expect(schedule.problems).toEqual([]);
    // No court holds two matches at once, across both divisions.
    const taken = new Set<string>();
    for (const m of matches) {
      const key = `${m.court}@${m.startsAt}`;
      expect(taken.has(key)).toBe(false);
      taken.add(key);
    }
  });

  test("a division with only its pools ready is scheduled without playoffs", async () => {
    await womenInOnePool();
    const { schedule } = (await generate(options)).json();
    expect(schedule.matches).toHaveLength(1);
    expect(schedule.matches[0].phase).toBe("POOL");
  });
});

describe("pool formats and big pools", () => {
  test("a cross-pool division waits until its matches can be built", async () => {
    const saved = await savePools({
      format: "CROSS_POOL",
      pools: [pool("Pool A", 6), pool("Pool B", 6)],
    });
    expect(saved.statusCode).toBe(200);
    const poolIds = saved.json().pools.pools.map((p: { id: string }) => p.id) as string[];
    await saveAssignment([
      { poolId: poolIds[0], teamIds: teamIds.slice(0, 6) },
      { poolId: poolIds[1], teamIds: teamIds.slice(6) },
    ]);
    const body = (await getSchedule()).json();
    expect(body.divisions.find((d: { id: string }) => d.id === coed)).toMatchObject({
      ready: false,
      notReadyReason: "CROSS_POOL",
    });
    expect((await generate(options)).statusCode).toBe(409);
  });

  test("one long day fits a big pool of 12", async () => {
    const saved = await savePools({ format: "NORMAL", pools: [pool("Pool A", 12)] });
    const poolId = saved.json().pools.pools[0].id;
    await saveAssignment([{ poolId, teamIds }]);
    const { schedule } = (
      await generate({
        ...options,
        maxMatchesPerDay: null,
        days: [{ startsAt: "2027-11-15T08:00", endsAt: "2027-11-15T23:00" }],
      })
    ).json();
    // 66 matches of 50 minutes on 3 courts don't fit in 15 hours.
    const matches = schedule.matches as Match[];
    expect(matches).toHaveLength(66);
    expect(matches.some((m) => m.unscheduledReason !== null)).toBe(true);
  });
});
