// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { describe, expect, test } from "vitest";
import { DEFAULT_POOL_FORMAT, DEFAULT_ROUND_FORMATS } from "../../shared/game-setup.ts";
import { authHeader, testDb } from "./helpers.ts";
import {
  app,
  assignInOrder,
  call,
  coed,
  cup,
  draft,
  draftDivision,
  getSetup,
  pool,
  savePlayoffs,
  saveRound,
  saveTwoPools,
  teamIds,
  url,
  women,
} from "./game-setup-helpers.ts";

// A division's playoff (RALLY-81), who may use Game set up, and its progress on the tournament page.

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
});

describe("round formats", () => {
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

  test("playoffs stop counting when too few teams are left to fill them", async () => {
    await savePlayoffs({ name: "Gold bracket", teamCount: 8, thirdPlaceGame: true });
    await testDb.team.deleteMany({ where: { id: { in: teamIds.slice(0, 4) } } });
    expect((await progressOf(coed)).playoffs).toBe(true);

    await testDb.team.delete({ where: { id: teamIds[4] } });

    expect((await progressOf(coed)).playoffs).toBe(false);
  });

  test("players don't get it", async () => {
    const { divisions } = (await page("lea")).json();

    expect(divisions[0]).not.toHaveProperty("setup");
  });
});
