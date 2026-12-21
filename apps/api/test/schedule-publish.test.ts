// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { describe, expect, test } from "vitest";
import { testDb } from "./helpers.ts";
import {
  call,
  cup,
  draft,
  pool,
  saveAssignment,
  savePools,
  teamIds,
} from "./game-setup-helpers.ts";
import {
  change,
  fourPoolsOfThree,
  generate,
  getSchedule,
  options,
  scheduleUrl,
  type Match,
} from "./schedule-helpers.ts";

// RALLY-217: publishing the draft. Players see only what's published, and
// publishing again replaces it.

const publish = (acknowledgeWarnings = false, uid = "Verdun Volley", tournamentId = cup) =>
  call("POST", uid, scheduleUrl(tournamentId, "/publish"), { acknowledgeWarnings });
const published = (uid: string | null = "lea", tournamentId = cup) =>
  call("GET", uid, scheduleUrl(tournamentId, "/published"));

const generated = async (overrides: object = {}) => {
  await fourPoolsOfThree();
  return (await generate({ ...options, ...overrides })).json().schedule.matches as Match[];
};

describe("publishing", () => {
  test("a schedule with no problems: version 1, and players see it", async () => {
    const matches = await generated();
    const response = await publish();
    expect(response.statusCode).toBe(200);
    expect(response.json().published).toMatchObject({ version: 1, upToDate: true });

    const seen = await published("lea");
    expect(seen.statusCode).toBe(200);
    expect(seen.json()).toMatchObject({ version: 1, courts: 3 });
    expect(seen.json().matches).toHaveLength(matches.length);
    expect(seen.json().teams.length).toBeGreaterThan(0);
  });

  test("players never see the draft's later changes until it's published again", async () => {
    const matches = await generated();
    await publish();
    const qf4 = matches.find((m) => m.code === "QF4")!;
    const court = qf4.court === 1 ? 2 : 1;
    await change({
      preview: false,
      change: { kind: "MOVE", matchKey: qf4.key, court, startsAt: qf4.startsAt },
    });

    expect((await getSchedule()).json().published.upToDate).toBe(false);
    const before = (await published()).json().matches.find((m: Match) => m.key === qf4.key);
    expect(before.court).toBe(qf4.court);

    const again = await publish();
    expect(again.json().published).toMatchObject({ version: 2, upToDate: true });
    const after = (await published()).json().matches.find((m: Match) => m.key === qf4.key);
    expect(after.court).toBe(court);
    // Still one published copy.
    expect(await testDb.schedule.count({ where: { tournamentId: cup, status: "PUBLISHED" } })).toBe(
      1,
    );
  });

  test("generating again changes the draft, not what players see", async () => {
    await generated();
    await publish();
    await generate({ ...options, teamReferees: false });
    const seen = (await published()).json().matches as Match[];
    expect(seen.some((m) => m.refereeTeamId !== null)).toBe(true);
    expect((await getSchedule()).json().published.upToDate).toBe(false);
  });
});

describe("what blocks publishing", () => {
  test("nothing generated yet", async () => {
    await fourPoolsOfThree();
    const response = await publish();
    expect(response.statusCode).toBe(404);
    expect(response.json().message).toBe("Generate a schedule first.");
  });

  test("an error, like a team playing twice at once", async () => {
    const matches = await generated();
    const [first, ...rest] = matches.filter((m) => m.phase === "POOL");
    const other = rest.find(
      (m) => m.startsAt !== first.startsAt && m.teamIds.some((t) => first.teamIds.includes(t)),
    )!;
    await change({
      preview: false,
      change: { kind: "MOVE", matchKey: first.key, court: other.court, startsAt: other.startsAt },
    });
    const response = await publish(true);
    expect(response.statusCode).toBe(409);
    expect(response.json().message).toBe("Fix the schedule's errors before publishing.");
    expect((await published()).statusCode).toBe(404);
  });

  test("matches off the grid", async () => {
    const matches = await generated();
    await change({ preview: false, change: { kind: "REMOVE", matchKey: matches[0].key } });
    const response = await publish(true);
    expect(response.statusCode).toBe(409);
    expect(response.json().message).toBe("1 match isn't on the grid yet.");
  });
});

describe("what blocks publishing: changed pools and warnings", () => {
  test("pools changed since Generate", async () => {
    await generated();
    const pools = await testDb.pool.findMany({ orderBy: { position: "asc" } });
    // Reverse the seeds of every pool: new pairings, new match keys.
    await saveAssignment(
      pools.map((p, i) => ({ poolId: p.id, teamIds: teamIds.slice(3 * i, 3 * i + 3).reverse() })),
    );
    const response = await publish(true);
    expect(response.statusCode).toBe(409);
    expect(response.json().message).toBe(
      "The pools or playoffs changed since Generate. Generate again first.",
    );
  });

  test("warnings need acknowledging", async () => {
    // Pools only, one match a team a day: a pool of 3 needs three days.
    await fourPoolsOfThree();
    await testDb.playoff.deleteMany();
    const days = ["15", "16", "17"].map((d) => ({
      startsAt: `2027-11-${d}T09:00`,
      endsAt: `2027-11-${d}T18:00`,
    }));
    const matches = (await generate({ ...options, maxMatchesPerDay: 1, days })).json().schedule
      .matches as Match[];
    expect(matches.every((m) => m.startsAt !== null)).toBe(true);
    // A team's Sunday match moved to Saturday afternoon: a second match that day.
    const sunday = matches.find((m) => m.startsAt!.startsWith("2027-11-16"))!;
    await change({
      preview: false,
      change: { kind: "MOVE", matchKey: sunday.key, court: 1, startsAt: "2027-11-15T15:00" },
    });
    const problems = (await getSchedule()).json().schedule.problems as {
      severity: string;
      code: string;
    }[];
    expect(problems.map((p) => [p.severity, p.code])).toEqual([["WARNING", "OVER_DAILY_LIMIT"]]);

    const refused = await publish(false);
    expect(refused.statusCode).toBe(409);
    expect(refused.json().message).toBe("Check the warnings, then publish anyway.");
    expect((await publish(true)).statusCode).toBe(200);
  });
});

describe("who can publish and see it", () => {
  test("only the tournament's organizer publishes", async () => {
    await generated();
    expect((await publish(false, "Laval Volley")).statusCode).toBe(404);
    expect((await publish(false, "lea")).statusCode).toBe(403);
    expect((await publish(false, null as unknown as string)).statusCode).toBe(401);
  });

  test("any signed-in user sees the published schedule; signed out, nobody", async () => {
    await generated();
    await publish();
    expect((await published("Laval Volley")).statusCode).toBe(200);
    expect((await published("lea")).statusCode).toBe(200);
    expect((await published(null)).statusCode).toBe(401);
  });

  test("nothing is shown for a draft tournament, even published", async () => {
    // The draft tournament has no ready division: nothing to publish, nothing to see.
    expect((await published("lea", draft)).statusCode).toBe(404);
  });

  test("a big single pool publishes once it all fits", async () => {
    const saved = await savePools({ format: "NORMAL", pools: [pool("Pool A", 12)] });
    await saveAssignment([{ poolId: saved.json().pools.pools[0].id, teamIds }]);
    await generate({
      ...options,
      maxMatchesPerDay: null,
      days: [
        { startsAt: "2027-11-15T08:00", endsAt: "2027-11-15T23:00" },
        { startsAt: "2027-11-16T08:00", endsAt: "2027-11-16T23:00" },
      ],
    });
    expect((await publish(true)).statusCode).toBe(200);
    expect((await published()).json().matches).toHaveLength(66);
  });
});
