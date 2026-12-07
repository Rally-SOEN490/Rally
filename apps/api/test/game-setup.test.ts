// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { describe, expect, test } from "vitest";
import { DEFAULT_POOL_FORMAT, DEFAULT_ROUND_FORMATS } from "../../shared/game-setup.ts";
import { testDb } from "./helpers.ts";
import { coedB } from "./tournament-helpers.ts";
import {
  coed,
  draft,
  draftDivision,
  getSetup,
  pool,
  savePools,
  saveTwoPools,
  teamIds,
  women,
} from "./game-setup-helpers.ts";

// A division's pools: reading its Game set up and saving its pools (RALLY-79).

// ---------- Reading ----------

test("sends the defaults when nothing is saved", async () => {
  const response = await getSetup();

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({
    division: { id: coed, name: coedB.name, registeredTeams: 12 },
    teams: teamIds.map((id, index) => ({ id, name: `Team ${index + 1}` })),
    pools: {
      saved: false,
      format: "NORMAL",
      pools: [{ name: "Pool A", teamCount: 12, matchFormat: DEFAULT_POOL_FORMAT }],
    },
    assignment: null,
    playoffs: {
      saved: false,
      name: "Gold bracket",
      teamCount: 8,
      thirdPlaceGame: true,
      rounds: DEFAULT_ROUND_FORMATS,
    },
  });
});

test("the default playoff fits a small division, without a third place game", async () => {
  const { playoffs } = (await getSetup("Verdun Volley", women)).json();

  expect(playoffs).toMatchObject({ teamCount: 2, thirdPlaceGame: false });
});

test("works on a draft too", async () => {
  const response = await getSetup("Verdun Volley", draftDivision, draft);

  expect(response.statusCode).toBe(200);
  expect(response.json().division.registeredTeams).toBe(0);
});

// ---------- Pools ----------

describe("saving pools", () => {
  test("saves the format and pools, and reads them back in order", async () => {
    const format = { ...DEFAULT_POOL_FORMAT, setsPerMatch: 3, pointCap: null };
    const response = await savePools({
      format: "CROSS_POOL",
      pools: [pool(" Pool A ", 5), pool("Gold pool", 7, { matchFormat: format })],
    });

    expect(response.statusCode).toBe(200);
    const { pools } = (await getSetup()).json();
    expect(pools).toEqual({
      saved: true,
      format: "CROSS_POOL",
      pools: [
        { id: expect.any(String), name: "Pool A", teamCount: 5, matchFormat: DEFAULT_POOL_FORMAT },
        { id: expect.any(String), name: "Gold pool", teamCount: 7, matchFormat: format },
      ],
    });
  });

  test("can be saved before the sizes add up", async () => {
    const response = await savePools({ format: "NORMAL", pools: [pool("Pool A", 4)] });

    expect(response.statusCode).toBe(200);
  });
});

describe("updating pools", () => {
  test("updates pools in place, so swapping two names keeps their ids", async () => {
    const [a, b] = await saveTwoPools();
    const response = await savePools({
      format: "NORMAL",
      pools: [pool("Pool B", 6, { id: a }), pool("Pool A", 6, { id: b })],
    });

    expect(response.statusCode).toBe(200);
    expect(
      response.json().pools.pools.map(({ id, name }: { id: string; name: string }) => [id, name]),
    ).toEqual([
      [a, "Pool B"],
      [b, "Pool A"],
    ]);
  });

  test("deletes the pools left out", async () => {
    const [a] = await saveTwoPools();
    await savePools({ format: "NORMAL", pools: [pool("Pool A", 12, { id: a })] });

    expect(await testDb.pool.count({ where: { divisionId: coed } })).toBe(1);
  });

  test("names are unique in the division, ignoring case", async () => {
    const response = await savePools({
      format: "NORMAL",
      pools: [pool("Pool A", 6), pool("pool a", 6)],
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().message).toBe(
      "pool a: Another pool in this division already has that name.",
    );
  });
});

describe("pool rules", () => {
  test("the same name can be used in another division", async () => {
    await saveTwoPools();
    const response = await savePools(
      { format: "NORMAL", pools: [pool("Pool A", 2)] },
      "Verdun Volley",
      women,
    );

    expect(response.statusCode).toBe(200);
  });

  test("cross-pool needs two pools", async () => {
    const response = await savePools({ format: "CROSS_POOL", pools: [pool("Pool A", 12)] });

    expect(response.statusCode).toBe(400);
    expect(response.json().message).toBe("Cross-pool needs at least 2 pools.");
  });

  test.each([
    ["fewer than 2 teams", pool("Pool A", 1), "Pool A: A pool needs at least 2 teams."],
    [
      "more teams than registered",
      pool("Pool A", 13),
      "Pool A: A pool can't have more teams than the division's 12 registered teams.",
    ],
    [
      "a name over 30 characters",
      pool("x".repeat(31), 6),
      `${"x".repeat(31)}: A pool name can be up to 30 characters.`,
    ],
    [
      "a cap at the points to win",
      pool("Pool A", 6, { matchFormat: { ...DEFAULT_POOL_FORMAT, pointCap: 25 } }),
      "Pool A: The point cap must be higher than the points to win, and 40 at most.",
    ],
  ])("refuses %s", async (_, invalid, message) => {
    const response = await savePools({ format: "NORMAL", pools: [invalid] });

    expect(response.statusCode).toBe(400);
    expect(response.json().message).toBe(message);
  });
});

describe("pool match formats", () => {
  test.each([
    ["sets out of range", { setsPerMatch: 6 }],
    ["a timeout that isn't a step of 15 seconds", { timeoutSeconds: 20 }],
    ["a missing field", { changeoverMinutes: undefined }],
  ])("refuses a match format with %s", async (_, changes) => {
    const response = await savePools({
      format: "NORMAL",
      pools: [pool("Pool A", 12, { matchFormat: { ...DEFAULT_POOL_FORMAT, ...changes } })],
    });

    expect(response.statusCode).toBe(400);
  });

  test("refuses a pool from another division", async () => {
    await savePools({ format: "NORMAL", pools: [pool("Pool A", 2)] }, "Verdun Volley", women);
    const womenPool = (await testDb.pool.findFirstOrThrow({ where: { divisionId: women } })).id;

    const response = await savePools({
      format: "NORMAL",
      pools: [pool("Pool A", 12, { id: womenPool })],
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().message).toBe("One of these pools isn't in this division.");
  });
});
