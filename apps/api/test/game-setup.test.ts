// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { DEFAULT_POOL_FORMAT, DEFAULT_ROUND_FORMATS } from "../../shared/game-setup.ts";
import { authHeader, testDb } from "./helpers.ts";
import {
  buildTournamentTestApp,
  coedB,
  createAccount,
  saveTournament,
  womenA,
} from "./tournament-helpers.ts";

// A division's Game set up: its pools and team assignment (RALLY-79) and its
// playoff (RALLY-81), under /tournaments/:id/divisions/:divisionId/game-setup.

const app = await buildTournamentTestApp();
afterAll(async () => {
  await app.close();
  await testDb.$disconnect();
});

const dates = {
  startsAt: new Date("2027-11-15T14:00:00Z"),
  endsAt: new Date("2027-11-16T00:00:00Z"),
};

const url = (tournamentId: string, divisionId: string, path = "") =>
  `/tournaments/${tournamentId}/divisions/${divisionId}/game-setup${path}`;

const call = (method: "GET" | "PUT", uid: string | null, path: string, payload?: object) =>
  app.inject({
    method,
    url: path,
    headers: uid ? authHeader(uid) : {},
    ...(payload && { payload }),
  });

// Teams get created one second apart, so their sign-up order is certain.
let clock = Date.parse("2027-10-01T12:00:00Z");
const saveTeam = (tournamentId: string, divisionId: string, name: string) => {
  clock += 1000;
  return testDb.team.create({
    data: {
      tournamentId,
      divisionId,
      name,
      nameKey: name.toLowerCase(),
      createdAt: new Date(clock),
    },
  });
};

const pool = (name: string, teamCount: number, extra: object = {}) => ({
  name,
  teamCount,
  matchFormat: DEFAULT_POOL_FORMAT,
  ...extra,
});

// "Verdun Volley" organizes `cup`, published, with 12 teams in Co-ed B and 2
// in Women A, and a draft. "Laval Volley" is another organizer, lea a player.
let cup: string;
let draft: string;
let draftDivision: string;
let coed: string;
let women: string;
let teamIds: string[];
let womenTeamIds: string[];
beforeEach(async () => {
  await testDb.user.deleteMany();
  const organizerId = (await createAccount("Verdun Volley")).id;
  await createAccount("Laval Volley");
  await createAccount("lea", "PLAYER");
  await createAccount("admin", "ADMIN");
  cup = (await saveTournament(organizerId, "Verdun Winter Cup", dates, [coedB, womenA])).id;
  const draftTournament = await saveTournament(organizerId, "Draft Cup", {
    ...dates,
    status: "DRAFT",
  });
  draft = draftTournament.id;
  draftDivision = (await testDb.division.findFirstOrThrow({ where: { tournamentId: draft } })).id;
  const divisions = await testDb.division.findMany({ where: { tournamentId: cup } });
  coed = divisions.find((division) => division.name === coedB.name)!.id;
  women = divisions.find((division) => division.name === womenA.name)!.id;
  teamIds = [];
  for (let i = 1; i <= 12; i++) teamIds.push((await saveTeam(cup, coed, `Team ${i}`)).id);
  womenTeamIds = [
    (await saveTeam(cup, women, "Serve-ivors")).id,
    (await saveTeam(cup, women, "Bump Queens")).id,
  ];
});

const getSetup = (uid = "Verdun Volley", divisionId = coed, tournamentId = cup) =>
  call("GET", uid, url(tournamentId, divisionId));
const savePools = (payload: object, uid = "Verdun Volley", divisionId = coed) =>
  call("PUT", uid, url(cup, divisionId, "/pools"), payload);
const saveAssignment = (pools: { poolId: string; teamIds: string[] }[], uid = "Verdun Volley") =>
  call("PUT", uid, url(cup, coed, "/pools/assignment"), { pools });
const savePlayoffs = (payload: object, uid = "Verdun Volley", divisionId = coed) =>
  call("PUT", uid, url(cup, divisionId, "/playoffs"), payload);
const saveRound = (round: string, payload: object, uid = "Verdun Volley") =>
  call("PUT", uid, url(cup, coed, `/playoffs/rounds/${round}`), payload);

// Two pools of 6, then their ids.
const saveTwoPools = async () => {
  const response = await savePools({
    format: "NORMAL",
    pools: [pool("Pool A", 6), pool("Pool B", 6)],
  });
  expect(response.statusCode).toBe(200);
  return response.json().pools.pools.map((saved: { id: string }) => saved.id) as string[];
};

// Teams 1–6 in Pool A and 7–12 in Pool B, in order.
const assignInOrder = (poolIds: string[]) =>
  saveAssignment([
    { poolId: poolIds[0], teamIds: teamIds.slice(0, 6) },
    { poolId: poolIds[1], teamIds: teamIds.slice(6) },
  ]);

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

// ---------- Playoffs ----------

describe("playoffs", () => {
  test("saves the name, team count and third place game", async () => {
    const response = await savePlayoffs({ name: " Silver ", teamCount: 4, thirdPlaceGame: false });

    expect(response.statusCode).toBe(200);
    expect(response.json().playoffs).toMatchObject({
      saved: true,
      name: "Silver",
      teamCount: 4,
      thirdPlaceGame: false,
    });
  });

  test("saving again replaces it", async () => {
    await savePlayoffs({ name: "Gold bracket", teamCount: 8, thirdPlaceGame: true });
    await savePlayoffs({ name: "Gold bracket", teamCount: 2, thirdPlaceGame: false });

    expect(await testDb.playoff.findUnique({ where: { divisionId: coed } })).toMatchObject({
      teamCount: 2,
      thirdPlaceGame: false,
    });
  });

  test.each([
    [
      { name: "Gold", teamCount: 16, thirdPlaceGame: true },
      "Only 12 teams are registered in this division.",
    ],
    [
      { name: "Gold", teamCount: 2, thirdPlaceGame: true },
      "A third place game needs at least 4 teams in the playoffs.",
    ],
    [
      { name: "Gold", teamCount: 6, thirdPlaceGame: false },
      "Teams to playoffs must be 2, 4, 8 or 16.",
    ],
    [
      { name: "x".repeat(41), teamCount: 8, thirdPlaceGame: false },
      "A playoff name can be up to 40 characters.",
    ],
  ])("refuses %o", async (payload, message) => {
    const response = await savePlayoffs(payload);

    expect(response.statusCode).toBe(400);
    expect(response.json().message).toBe(message);
  });

  test("a round's format can be saved before the playoff", async () => {
    const format = { ...DEFAULT_POOL_FORMAT, setsPerMatch: 5, pointsToWin: 21, pointCap: null };
    const response = await saveRound("quarterfinal", format);

    expect(response.statusCode).toBe(200);
    expect(response.json().playoffs.saved).toBe(false);
    expect(response.json().playoffs.rounds).toEqual({
      ...DEFAULT_ROUND_FORMATS,
      QUARTERFINAL: format,
    });
  });

  test("saving a round again replaces its format", async () => {
    await saveRound("final", { ...DEFAULT_POOL_FORMAT, pointsToWin: 15, pointCap: 17 });
    const response = await saveRound("final", DEFAULT_ROUND_FORMATS.FINAL);

    expect(response.json().playoffs.rounds.FINAL).toEqual(DEFAULT_ROUND_FORMATS.FINAL);
  });

  test("refuses an unknown round or an invalid format", async () => {
    expect((await saveRound("eighth-final", DEFAULT_POOL_FORMAT)).statusCode).toBe(400);
    const invalid = await saveRound("final", { ...DEFAULT_POOL_FORMAT, pointCap: 20 });
    expect(invalid.statusCode).toBe(400);
  });
});

// ---------- Who gets in ----------

describe("permissions", () => {
  const everyRequest = (uid: string | null, tournamentId = cup, divisionId = coed) => [
    call("GET", uid, url(tournamentId, divisionId)),
    call("PUT", uid, url(tournamentId, divisionId, "/pools"), {
      format: "NORMAL",
      pools: [pool("Pool A", 12)],
    }),
    call("PUT", uid, url(tournamentId, divisionId, "/pools/assignment"), {
      pools: [{ poolId: crypto.randomUUID(), teamIds }],
    }),
    call("PUT", uid, url(tournamentId, divisionId, "/playoffs"), {
      name: "Gold",
      teamCount: 4,
      thirdPlaceGame: true,
    }),
    call("PUT", uid, url(tournamentId, divisionId, "/playoffs/rounds/final"), DEFAULT_POOL_FORMAT),
  ];

  test("the organizer may change a published tournament's set up", async () => {
    const responses = await Promise.all(everyRequest("Verdun Volley"));

    // The assignment's pool doesn't exist; everything else saves.
    expect(responses.map(({ statusCode }) => statusCode)).toEqual([200, 200, 400, 200, 200]);
  });

  test.each([
    ["another organizer", "Laval Volley", 404],
    ["an admin who isn't its organizer", "admin", 404],
    ["a player", "lea", 403],
    ["someone not logged in", null, 401],
  ])("%s can't see or change it", async (_, uid, status) => {
    for (const response of await Promise.all(everyRequest(uid)))
      expect(response.statusCode).toBe(status);
  });

  test("another organizer gets 'not found' for a draft too", async () => {
    const response = await getSetup("Laval Volley", draftDivision, draft);

    expect(response.statusCode).toBe(404);
    expect(response.json().message).toBe("Tournament not found.");
  });

  test("a division of another tournament, or an unknown tournament, is not found", async () => {
    const wrongDivision = await getSetup("Verdun Volley", draftDivision, cup);
    expect(wrongDivision.statusCode).toBe(404);
    expect(wrongDivision.json().message).toBe("Division not found.");

    const unknown = await getSetup("Verdun Volley", coed, crypto.randomUUID());
    expect(unknown.statusCode).toBe(404);
    expect(unknown.json().message).toBe("Tournament not found.");
  });

  test("a demoted organizer loses access", async () => {
    await testDb.user.update({ where: { firebaseUid: "Verdun Volley" }, data: { role: "PLAYER" } });

    expect((await getSetup()).statusCode).toBe(403);
  });
});

// ---------- Progress on the tournament page ----------

describe("progress on the tournament page", () => {
  const page = (uid: string) =>
    app.inject({ method: "GET", url: `/tournaments/${cup}`, headers: authHeader(uid) });
  const progressOf = async (divisionId: string) =>
    (await page("Verdun Volley"))
      .json()
      .divisions.find(({ id }: { id: string }) => id === divisionId).setup;

  test("nothing is done at first", async () => {
    expect(await progressOf(coed)).toEqual({ pools: false, playoffs: false });
  });

  test("pools count once every team is assigned; playoffs once saved", async () => {
    const poolIds = await saveTwoPools();
    expect(await progressOf(coed)).toEqual({ pools: false, playoffs: false });

    await assignInOrder(poolIds);
    await savePlayoffs({ name: "Gold bracket", teamCount: 8, thirdPlaceGame: true });

    expect(await progressOf(coed)).toEqual({ pools: true, playoffs: true });
    expect(await progressOf(women)).toEqual({ pools: false, playoffs: false });
  });

  test("players don't get it", async () => {
    const { divisions } = (await page("lea")).json();

    expect(divisions[0]).not.toHaveProperty("setup");
  });
});
