// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { describe, expect, test } from "vitest";
import { DEFAULT_POOL_FORMAT } from "../../shared/game-setup.ts";
import { testDb } from "./helpers.ts";
import {
  assignInOrder,
  coed,
  cup,
  getSetup,
  pool,
  saveAssignment,
  savePools,
  saveTeam,
  saveTwoPools,
  teamIds,
  women,
  womenTeamIds,
} from "./game-setup-helpers.ts";

// A division's team assignment: which pool and seed each team gets (RALLY-79).

const cases: [string, (ids: string[]) => { poolId: string; teamIds: string[] }[], string][] = [
  [
    "a team in two pools",
    ([a, b]) => [
      { poolId: a, teamIds: teamIds.slice(0, 6) },
      { poolId: b, teamIds: [...teamIds.slice(6, 11), teamIds[0]] },
    ],
    "A team can only be in one pool.",
  ],
  [
    "a team listed twice in a pool",
    ([a, b]) => [
      { poolId: a, teamIds: [...teamIds.slice(0, 5), teamIds[0]] },
      { poolId: b, teamIds: teamIds.slice(6) },
    ],
    "A team can only be in one pool.",
  ],
  [
    "a team from another division",
    ([a, b]) => [
      { poolId: a, teamIds: teamIds.slice(0, 6) },
      { poolId: b, teamIds: [...teamIds.slice(6, 11), womenTeamIds[0]] },
    ],
    "One of these teams isn't in this division.",
  ],
  [
    "the wrong pool size",
    ([a, b]) => [
      { poolId: a, teamIds: teamIds.slice(0, 5) },
      { poolId: b, teamIds: teamIds.slice(5) },
    ],
    "Each pool needs exactly its number of teams.",
  ],
  [
    "a missing pool",
    ([a]) => [{ poolId: a, teamIds: teamIds.slice(0, 6) }],
    "Every pool needs its teams.",
  ],
];

// ---------- Assigning teams ----------

describe("assigning teams", () => {
  test("saves every team's pool and seed", async () => {
    const poolIds = await saveTwoPools();
    const order = [...teamIds].reverse();
    const response = await saveAssignment([
      { poolId: poolIds[0], teamIds: order.slice(0, 6) },
      { poolId: poolIds[1], teamIds: order.slice(6) },
    ]);

    expect(response.statusCode).toBe(200);
    expect(response.json().assignment).toEqual({
      complete: true,
      pools: [
        { poolId: poolIds[0], teamIds: order.slice(0, 6) },
        { poolId: poolIds[1], teamIds: order.slice(6) },
      ],
    });
    const seeds = await testDb.poolTeam.findMany({
      where: { poolId: poolIds[0] },
      orderBy: { seed: "asc" },
    });
    expect(seeds.map(({ seed, teamId }) => [seed, teamId])).toEqual(
      order.slice(0, 6).map((teamId, index) => [index + 1, teamId]),
    );
  });
});

describe("changing pools", () => {
  test("renaming a pool or changing a format keeps the assignment", async () => {
    const [a, b] = await saveTwoPools();
    await assignInOrder([a, b]);

    const response = await savePools({
      format: "CROSS_POOL",
      pools: [
        pool("Gold", 6, {
          id: a,
          matchFormat: { ...DEFAULT_POOL_FORMAT, pointsToWin: 21, pointCap: 23 },
        }),
        pool("Pool B", 6, { id: b }),
      ],
    });

    expect(response.json().assignment.complete).toBe(true);
  });

  test("changing a pool's size clears the assignment", async () => {
    const [a, b] = await saveTwoPools();
    await assignInOrder([a, b]);

    const response = await savePools({
      format: "NORMAL",
      pools: [pool("Pool A", 5, { id: a }), pool("Pool B", 7, { id: b })],
    });

    expect(response.json().assignment).toBeNull();
    expect(await testDb.poolTeam.count({ where: { divisionId: coed } })).toBe(0);
  });

  test("changing the number of pools clears the assignment", async () => {
    const [a, b] = await saveTwoPools();
    await assignInOrder([a, b]);

    const response = await savePools({
      format: "NORMAL",
      pools: [pool("Pool A", 6, { id: a }), pool("Pool B", 3, { id: b }), pool("Pool C", 3)],
    });

    expect(response.json().assignment).toBeNull();
  });

  test("is no longer complete once a team is deleted", async () => {
    const [a, b] = await saveTwoPools();
    await assignInOrder([a, b]);
    await testDb.team.delete({ where: { id: teamIds[3] } });

    const { assignment } = (await getSetup()).json();

    expect(assignment.complete).toBe(false);
  });

  test("is no longer complete once a team signs up", async () => {
    const [a, b] = await saveTwoPools();
    await assignInOrder([a, b]);
    await saveTeam(cup, coed, "Late Comers");

    expect((await getSetup()).json().assignment.complete).toBe(false);
  });
});

describe("refusing an assignment", () => {
  test("needs the pools saved first", async () => {
    const response = await saveAssignment([{ poolId: crypto.randomUUID(), teamIds }]);

    expect(response.statusCode).toBe(400);
    expect(response.json().message).toBe("Save this division's pools first.");
  });

  test("needs pools whose sizes add up to the teams", async () => {
    const response = await savePools({ format: "NORMAL", pools: [pool("Pool A", 6)] });
    const [a] = response.json().pools.pools.map(({ id }: { id: string }) => id);

    const assigned = await saveAssignment([{ poolId: a, teamIds: teamIds.slice(0, 6) }]);

    expect(assigned.statusCode).toBe(400);
    expect(assigned.json().message).toMatch(/don't match this division's teams/);
  });

  test.each(cases)("refuses %s", async (_, assignment, message) => {
    const poolIds = await saveTwoPools();

    const response = await saveAssignment(assignment(poolIds));

    expect(response.statusCode).toBe(400);
    expect(response.json().message).toBe(message);
  });

  test("refuses a pool from another division", async () => {
    const [a] = await saveTwoPools();
    await savePools({ format: "NORMAL", pools: [pool("Pool A", 2)] }, "Verdun Volley", women);
    const womenPool = (await testDb.pool.findFirstOrThrow({ where: { divisionId: women } })).id;

    const response = await saveAssignment([
      { poolId: a, teamIds: teamIds.slice(0, 6) },
      { poolId: womenPool, teamIds: teamIds.slice(6) },
    ]);

    expect(response.statusCode).toBe(400);
    expect(response.json().message).toBe("One of these pools isn't in this division.");
  });
});
