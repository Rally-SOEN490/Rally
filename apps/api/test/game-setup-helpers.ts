// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { afterAll, beforeEach, expect } from "vitest";
import { DEFAULT_POOL_FORMAT } from "../../shared/game-setup.ts";
import { authHeader, testDb } from "./helpers.ts";
import {
  buildTournamentTestApp,
  coedB,
  createAccount,
  saveTournament,
  womenA,
} from "./tournament-helpers.ts";

// What the Game set up tests share (RALLY-79, RALLY-81): the app, a tournament
// with two divisions, and short calls for each endpoint. Importing this file
// sets the data up before every test.

export const app = await buildTournamentTestApp();
afterAll(async () => {
  await app.close();
  await testDb.$disconnect();
});

export const dates = {
  startsAt: new Date("2027-11-15T14:00:00Z"),
  endsAt: new Date("2027-11-16T00:00:00Z"),
};

export const url = (tournamentId: string, divisionId: string, path = "") =>
  `/tournaments/${tournamentId}/divisions/${divisionId}/game-setup${path}`;

export const call = (
  method: "GET" | "PUT" | "POST",
  uid: string | null,
  path: string,
  payload?: object,
) =>
  app.inject({
    method,
    url: path,
    headers: uid ? authHeader(uid) : {},
    ...(payload && { payload }),
  });

// Teams get created one second apart, so their sign-up order is certain.
export let clock = Date.parse("2027-10-01T12:00:00Z");
export const saveTeam = (tournamentId: string, divisionId: string, name: string) => {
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

export const pool = (name: string, teamCount: number, extra: object = {}) => ({
  name,
  teamCount,
  matchFormat: DEFAULT_POOL_FORMAT,
  ...extra,
});

// "Verdun Volley" organizes `cup`, published, with 12 teams in Co-ed B and 2
// in Women A, and a draft. "Laval Volley" is another organizer, lea a player.
export let cup: string;
export let draft: string;
export let draftDivision: string;
export let coed: string;
export let women: string;
export let teamIds: string[];
export let womenTeamIds: string[];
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

export const getSetup = (uid = "Verdun Volley", divisionId = coed, tournamentId = cup) =>
  call("GET", uid, url(tournamentId, divisionId));
export const savePools = (payload: object, uid = "Verdun Volley", divisionId = coed) =>
  call("PUT", uid, url(cup, divisionId, "/pools"), payload);
export const saveAssignment = (
  pools: { poolId: string; teamIds: string[] }[],
  uid = "Verdun Volley",
) => call("PUT", uid, url(cup, coed, "/pools/assignment"), { pools });
export const savePlayoffs = (payload: object, uid = "Verdun Volley", divisionId = coed) =>
  call("PUT", uid, url(cup, divisionId, "/playoffs"), payload);
export const saveRound = (round: string, payload: object, uid = "Verdun Volley") =>
  call("PUT", uid, url(cup, coed, `/playoffs/rounds/${round}`), payload);

// Two pools of 6, then their ids.
export const saveTwoPools = async () => {
  const response = await savePools({
    format: "NORMAL",
    pools: [pool("Pool A", 6), pool("Pool B", 6)],
  });
  expect(response.statusCode).toBe(200);
  return response.json().pools.pools.map((saved: { id: string }) => saved.id) as string[];
};

// Teams 1–6 in Pool A and 7–12 in Pool B, in order.
export const assignInOrder = (poolIds: string[]) =>
  saveAssignment([
    { poolId: poolIds[0], teamIds: teamIds.slice(0, 6) },
    { poolId: poolIds[1], teamIds: teamIds.slice(6) },
  ]);
