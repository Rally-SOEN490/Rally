// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { afterAll, beforeEach, expect, test } from "vitest";
import { authHeader, testDb } from "./helpers.ts";
import {
  buildTournamentTestApp,
  coedB,
  createAccount,
  saveTournament,
  womenA,
} from "./tournament-helpers.ts";

// GET /tournaments/:id/teams: the registered teams and their players (RALLY-53).

const app = await buildTournamentTestApp();

const listTeams = (uid: string, tournamentId: string) =>
  app.inject({
    method: "GET",
    url: `/tournaments/${tournamentId}/teams`,
    headers: authHeader(uid),
  });

const setPaid = (uid: string, tournamentId: string, teamId: string, paid: boolean) =>
  app.inject({
    method: "PATCH",
    url: `/tournaments/${tournamentId}/teams/${teamId}/payment`,
    headers: authHeader(uid),
    payload: { paid },
  });

const dates = {
  startsAt: new Date("2027-11-15T14:00:00Z"),
  endsAt: new Date("2027-11-16T00:00:00Z"),
};

// Saves a team straight to the database. The first player is the captain.
// Teams get created one second apart, so their sign-up order is certain.
let clock = Date.parse("2027-10-01T12:00:00Z");
const saveTeam = async (
  tournamentId: string,
  divisionId: string,
  name: string,
  playerIds: string[],
  paidAt: Date | null = null,
) => {
  clock += 1000;
  return testDb.team.create({
    data: {
      tournamentId,
      divisionId,
      name,
      nameKey: name.toLowerCase(),
      paidAt,
      createdAt: new Date(clock),
      members: {
        create: playerIds.map((userId, index) => ({
          userId,
          isCaptain: index === 0,
          joinedAt: new Date(clock + index),
        })),
      },
    },
  });
};

// "Verdun Volley" organizes `cup` (Co-ed B with 15 spots, Women A with 8) and a
// draft. In Co-ed B, "Spike Lee" (lea, captain, then sam) signed up and paid,
// then "Net Results" (max). Women A has no teams. "Laval Volley" is another organizer.
let cup: string;
let draft: string;
let coed: string;
let women: string;
let lea: string;
let sam: string;
let max: string;
let spikeLee: string;
let netResults: string;
beforeEach(async () => {
  await testDb.user.deleteMany();
  const organizerId = (await createAccount("Verdun Volley")).id;
  await createAccount("Laval Volley");
  lea = (await createAccount("lea", "PLAYER")).id;
  sam = (await createAccount("sam", "PLAYER")).id;
  max = (await createAccount("max", "PLAYER")).id;
  await createAccount("outsider", "PLAYER");
  cup = (await saveTournament(organizerId, "Verdun Winter Cup", dates, [coedB, womenA])).id;
  draft = (await saveTournament(organizerId, "Draft Cup", { ...dates, status: "DRAFT" })).id;
  const divisions = await testDb.division.findMany({ where: { tournamentId: cup } });
  coed = divisions.find((division) => division.name === coedB.name)!.id;
  women = divisions.find((division) => division.name === womenA.name)!.id;
  spikeLee = (await saveTeam(cup, coed, "Spike Lee", [lea, sam], new Date())).id;
  netResults = (await saveTeam(cup, coed, "Net Results", [max])).id;
});
afterAll(async () => {
  await app.close();
  await testDb.$disconnect();
});

// ---------- What the organizer sees ----------

test("shows the organizer every team by division, with its players and whether it paid", async () => {
  const response = await listTeams("Verdun Volley", cup);

  expect(response.statusCode).toBe(200);
  // Exact match: nothing else about the players, such as their settings or Firebase id.
  expect(response.json()).toEqual({
    tournamentName: "Verdun Winter Cup",
    isOrganizer: true,
    myTeamId: null,
    pendingTeamIds: [],
    divisions: [
      {
        id: coed,
        name: coedB.name,
        maxTeams: 15,
        teams: [
          {
            id: spikeLee,
            name: "Spike Lee",
            paid: true,
            paidAt: expect.any(String),
            openToJoinRequests: true,
            players: [
              { id: lea, displayName: "lea", isCaptain: true },
              { id: sam, displayName: "sam", isCaptain: false },
            ],
          },
          {
            id: netResults,
            name: "Net Results",
            paid: false,
            paidAt: null,
            openToJoinRequests: true,
            players: [{ id: max, displayName: "max", isCaptain: true }],
          },
        ],
      },
      { id: women, name: womenA.name, maxTeams: 8, teams: [] },
    ],
  });
});

test("lets only the tournament organizer set and clear a team's paid status", async () => {
  const set = await setPaid("Verdun Volley", cup, netResults, true);
  expect(set.statusCode).toBe(200);
  expect(set.json()).toMatchObject({ paid: true, paidAt: expect.any(String) });
  expect((await listTeams("Verdun Volley", cup)).json().divisions[0].teams[1].paid).toBe(true);

  const clear = await setPaid("Verdun Volley", cup, netResults, false);
  expect(clear.statusCode).toBe(200);
  expect(clear.json()).toEqual({ paid: false, paidAt: null });
  expect((await listTeams("Verdun Volley", cup)).json().divisions[0].teams[1].paid).toBe(false);

  expect((await setPaid("lea", cup, netResults, true)).statusCode).toBe(403);
  expect((await setPaid("Laval Volley", cup, netResults, true)).statusCode).toBe(403);
});

test("keeps the original paid timestamp when marking an already-paid team again", async () => {
  const originalPaidAt = (await testDb.team.findUniqueOrThrow({ where: { id: spikeLee } })).paidAt;

  const response = await setPaid("Verdun Volley", cup, spikeLee, true);
  const storedTeam = await testDb.team.findUniqueOrThrow({ where: { id: spikeLee } });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({ paid: true, paidAt: originalPaidAt!.toISOString() });
  expect(storedTeam.paidAt).toEqual(originalPaidAt);
});

test("accepts only a paid boolean and requires a team in this tournament", async () => {
  const extraField = await app.inject({
    method: "PATCH",
    url: `/tournaments/${cup}/teams/${netResults}/payment`,
    headers: authHeader("Verdun Volley"),
    payload: { paid: true, amount: 240 },
  });
  expect(extraField.statusCode).toBe(400);

  const wrongTournament = await setPaid("Verdun Volley", draft, netResults, true);
  expect(wrongTournament.statusCode).toBe(404);
});

test("lists teams in the order they signed up, whatever their names", async () => {
  const zoe = (await createAccount("zoe", "PLAYER")).id;
  await saveTeam(cup, coed, "Aces", [zoe]);

  const names = (await listTeams("Verdun Volley", cup))
    .json()
    .divisions[0].teams.map((team: { name: string }) => team.name);

  expect(names).toEqual(["Spike Lee", "Net Results", "Aces"]);
});

test("shows the organizer their draft, which has no teams yet", async () => {
  const response = await listTeams("Verdun Volley", draft);

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({
    tournamentName: "Draft Cup",
    isOrganizer: true,
    myTeamId: null,
    pendingTeamIds: [],
    divisions: [{ id: expect.any(String), name: coedB.name, maxTeams: 15, teams: [] }],
  });
});

// ---------- What everyone else sees ----------

test.each(["outsider", "lea", "Laval Volley"])(
  "shows %s the teams and players but not who has paid",
  async (uid) => {
    const response = await listTeams(uid, cup);

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.isOrganizer).toBe(false);
    const teams = body.divisions.flatMap((division: { teams: object[] }) => division.teams);
    expect(teams).toHaveLength(2);
    for (const team of teams) {
      expect(team).not.toHaveProperty("paid");
      expect(team).not.toHaveProperty("paidAt");
    }
    expect(teams[0].players.map((player: { id: string }) => player.id)).toEqual([lea, sam]);
  },
);

test("hides a draft from everyone but its organizer", async () => {
  const response = await listTeams("Laval Volley", draft);

  expect(response.statusCode).toBe(404);
  expect(response.json()).toEqual({ message: "Tournament not found." });
});

test("treats a demoted organizer like a player: no paid status, no draft", async () => {
  await testDb.user.update({ where: { firebaseUid: "Verdun Volley" }, data: { role: "PLAYER" } });

  const published = await listTeams("Verdun Volley", cup);
  expect(published.json().isOrganizer).toBe(false);
  expect(published.json().divisions[0].teams[0]).not.toHaveProperty("paid");
  expect((await listTeams("Verdun Volley", draft)).statusCode).toBe(404);
});

// ---------- Refusals ----------

test("answers 404 for a tournament that doesn't exist", async () => {
  const response = await listTeams("Verdun Volley", "00000000-0000-4000-8000-000000000000");

  expect(response.statusCode).toBe(404);
});

test("answers 400 for an id that isn't a UUID", async () => {
  const response = await listTeams("Verdun Volley", "not-a-uuid");

  expect(response.statusCode).toBe(400);
});

test("needs a logged-in account", async () => {
  const response = await app.inject({ method: "GET", url: `/tournaments/${cup}/teams` });

  expect(response.statusCode).toBe(401);
});

test("drops a deleted player from their team's roster", async () => {
  await testDb.user.delete({ where: { id: sam } });

  const players = (await listTeams("Verdun Volley", cup)).json().divisions[0].teams[0].players;

  expect(players).toEqual([{ id: lea, displayName: "lea", isCaptain: true }]);
});

test("tells a player their team and the teams they asked to join", async () => {
  const zoe = (await createAccount("zoe", "PLAYER")).id;
  await testDb.teamJoinRequest.create({
    data: { teamId: netResults, tournamentId: cup, userId: zoe },
  });

  const asZoe = (await listTeams("zoe", cup)).json();
  expect(asZoe.myTeamId).toBeNull();
  expect(asZoe.pendingTeamIds).toEqual([netResults]);

  const asLea = (await listTeams("lea", cup)).json();
  expect(asLea.myTeamId).toBe(spikeLee);
  expect(asLea.pendingTeamIds).toEqual([]);
});
