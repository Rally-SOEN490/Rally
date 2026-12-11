// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { afterAll, beforeEach, expect, test } from "vitest";
import { authHeader, testDb } from "./helpers.ts";
import {
  buildTournamentTestApp,
  coedB,
  createAccount,
  hoursFromNow,
  saveTournament,
  tournamentCalls,
  womenA,
} from "./tournament-helpers.ts";

const app = await buildTournamentTestApp();
const call = tournamentCalls(app);

const getTeam = (uid: string, tournamentId: string, teamId: string) =>
  app.inject({
    method: "GET",
    url: `/tournaments/${tournamentId}/teams/${teamId}`,
    headers: authHeader(uid),
  });

const setOpen = (uid: string, teamId: string, payload: object, tournamentId = cup) =>
  app.inject({
    method: "PATCH",
    url: `/tournaments/${tournamentId}/teams/${teamId}`,
    headers: authHeader(uid),
    payload,
  });

const askToJoin = (uid: string, teamId: string, payload: object = {}, tournamentId = cup) =>
  app.inject({
    method: "POST",
    url: `/tournaments/${tournamentId}/teams/${teamId}/join-requests`,
    headers: authHeader(uid),
    payload,
  });

const answer = (
  uid: string,
  teamId: string,
  requestId: string,
  choice: "accept" | "decline",
  tournamentId = cup,
) =>
  app.inject({
    method: "POST",
    url: `/tournaments/${tournamentId}/teams/${teamId}/join-requests/${requestId}/${choice}`,
    headers: authHeader(uid),
  });

const createTeam = (uid: string, divisionId: string, name: string, tournamentId = cup) =>
  app.inject({
    method: "POST",
    url: `/tournaments/${tournamentId}/teams`,
    headers: authHeader(uid),
    payload: { divisionId, name },
  });

const setSignUps = (opensInHours: number, closesInHours: number, tournamentId = cup) =>
  testDb.tournament.update({
    where: { id: tournamentId },
    data: {
      registrationOpensAt: hoursFromNow(opensInHours),
      registrationClosesAt: hoursFromNow(closesInHours),
    },
  });

// Sign-ups are open: they opened 2 hours ago and close in 10 hours.
const openDates = {
  startsAt: hoursFromNow(48),
  endsAt: hoursFromNow(58),
  registrationOpensAt: hoursFromNow(-2),
  registrationClosesAt: hoursFromNow(10),
};

// "Verdun Volley" organizes `cup` with Co-ed B and Women A. lea captains
// "Spike Lee" in Co-ed B and max captains "Net Results" in Women A. chloe and
// tom are players without a team. `other` is a second published tournament.
const ids: Record<string, string> = {};
let cup: string;
let other: string;
let coed: string;
let women: string;
let spikeLee: string;
let netResults: string;
beforeEach(async () => {
  await testDb.user.deleteMany();
  const organizerId = (await createAccount("Verdun Volley")).id;
  for (const uid of ["lea", "max", "chloe", "tom"])
    ids[uid] = (await createAccount(uid, "PLAYER")).id;
  cup = (await saveTournament(organizerId, "Verdun Winter Cup", openDates, [coedB, womenA])).id;
  other = (await saveTournament(organizerId, "Laval Open", openDates)).id;
  const divisions = await testDb.division.findMany({ where: { tournamentId: cup } });
  coed = divisions.find((division) => division.name === coedB.name)!.id;
  women = divisions.find((division) => division.name === womenA.name)!.id;
  spikeLee = (await createTeam("lea", coed, "Spike Lee")).json().id;
  netResults = (await createTeam("max", women, "Net Results")).json().id;
});
afterAll(async () => {
  await app.close();
  await testDb.$disconnect();
});

const ask = async (uid: string, teamId: string, message?: string) =>
  (await askToJoin(uid, teamId, message === undefined ? {} : { message })).json().id as string;

test("shows anyone the team, its tournament, division and players, and nothing private", async () => {
  const response = await getTeam("chloe", cup, spikeLee);

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({
    id: spikeLee,
    name: "Spike Lee",
    openToJoinRequests: true,
    tournament: { id: cup, name: "Verdun Winter Cup" },
    division: { id: coed, name: coedB.name },
    signUps: "OPEN",
    rostersLocked: false,
    players: [{ id: ids.lea, displayName: "lea", isCaptain: true }],
    viewer: {
      isCaptain: false,
      isMember: false,
      onATeamHere: false,
      request: null,
      canAskToJoin: true,
    },
  });
});

test("shows the captain the waiting requests with their messages, oldest first", async () => {
  await ask("chloe", spikeLee, "Libero, free all day");
  await ask("tom", spikeLee);

  const body = (await getTeam("lea", cup, spikeLee)).json();

  expect(body.viewer).toMatchObject({ isCaptain: true, isMember: true, canAskToJoin: false });
  expect(body.requests).toEqual([
    {
      id: expect.any(String),
      player: { id: ids.chloe, displayName: "chloe" },
      message: "Libero, free all day",
      createdAt: expect.any(String),
    },
    {
      id: expect.any(String),
      player: { id: ids.tom, displayName: "tom" },
      message: null,
      createdAt: expect.any(String),
    },
  ]);
});

test("shows paid status only to current members of that team", async () => {
  const paidAt = new Date("2026-12-08T20:55:00.000Z");
  await testDb.team.update({ where: { id: spikeLee }, data: { paidAt } });
  await answer("lea", spikeLee, await ask("tom", spikeLee), "accept");

  const captain = (await getTeam("lea", cup, spikeLee)).json();
  const player = (await getTeam("tom", cup, spikeLee)).json();
  const outsider = (await getTeam("chloe", cup, spikeLee)).json();

  expect(captain).toMatchObject({ paid: true });
  expect(player).toMatchObject({ paid: true });
  expect(captain).not.toHaveProperty("paidAt");
  expect(player).not.toHaveProperty("paidAt");
  expect(outsider).not.toHaveProperty("paid");
  expect(outsider).not.toHaveProperty("paidAt");
});

test("never shows the requests to anyone but the captain", async () => {
  await ask("chloe", spikeLee);
  const tomId = await ask("tom", spikeLee);
  await answer("lea", spikeLee, tomId, "accept");

  expect((await getTeam("tom", cup, spikeLee)).json()).not.toHaveProperty("requests");
  expect((await getTeam("max", cup, spikeLee)).json()).not.toHaveProperty("requests");
  expect((await getTeam("Verdun Volley", cup, spikeLee)).json()).not.toHaveProperty("requests");
});

test("lists the captain first, then players in the order they joined", async () => {
  await answer("lea", spikeLee, await ask("tom", spikeLee), "accept");
  await answer("lea", spikeLee, await ask("chloe", spikeLee), "accept");

  const players = (await getTeam("max", cup, spikeLee)).json().players;

  expect(players.map(({ displayName }: { displayName: string }) => displayName)).toEqual([
    "lea",
    "tom",
    "chloe",
  ]);
});

test("tells a player who is on another team here that they can't ask", async () => {
  const viewer = (await getTeam("max", cup, spikeLee)).json().viewer;

  expect(viewer).toMatchObject({ isMember: false, onATeamHere: true, canAskToJoin: false });
});

test("shows a waiting request instead of the Ask to join button", async () => {
  const requestId = await ask("chloe", spikeLee);

  const viewer = (await getTeam("chloe", cup, spikeLee)).json().viewer;

  expect(viewer.request).toEqual({ id: requestId, status: "PENDING" });
  expect(viewer.canAskToJoin).toBe(false);
});

test("doesn't offer to ask once sign-ups have closed", async () => {
  await setSignUps(-5, -1);

  const body = (await getTeam("chloe", cup, spikeLee)).json();

  expect(body.signUps).toBe("CLOSED");
  expect(body.viewer.canAskToJoin).toBe(false);
});

test.each([
  ["a team from another tournament", () => getTeam("chloe", other, spikeLee), "Team not found."],
  [
    "a team that doesn't exist",
    () => getTeam("chloe", cup, "00000000-0000-4000-8000-000000000000"),
    "Team not found.",
  ],
  [
    "a tournament that doesn't exist",
    () => getTeam("chloe", "00000000-0000-4000-8000-000000000000", spikeLee),
    "Tournament not found.",
  ],
])("answers 404 for %s", async (_, request, message) => {
  const response = await request();

  expect(response.statusCode).toBe(404);
  expect(response.json().message).toBe(message);
});

test("answers 404 for a team in a draft", async () => {
  await testDb.tournament.update({ where: { id: cup }, data: { status: "DRAFT" } });

  expect((await getTeam("lea", cup, spikeLee)).statusCode).toBe(404);
});

test("answers 400 for ids that aren't UUIDs, and 401 without a login", async () => {
  expect((await getTeam("chloe", cup, "not-a-uuid")).statusCode).toBe(400);
  const response = await app.inject({
    method: "GET",
    url: `/tournaments/${cup}/teams/${spikeLee}`,
  });
  expect(response.statusCode).toBe(401);
});

// ---------- Open to join requests ----------

test("lets the captain stop and restart join requests", async () => {
  const closed = await setOpen("lea", spikeLee, { openToJoinRequests: false });

  expect(closed.statusCode).toBe(200);
  expect(closed.json().openToJoinRequests).toBe(false);
  expect((await getTeam("chloe", cup, spikeLee)).json().viewer.canAskToJoin).toBe(false);
  const refused = await askToJoin("chloe", spikeLee);
  expect(refused.statusCode).toBe(409);
  expect(refused.json().message).toBe("This team isn't taking join requests.");

  await setOpen("lea", spikeLee, { openToJoinRequests: true });
  expect((await askToJoin("chloe", spikeLee)).statusCode).toBe(201);
});

test("keeps waiting requests when the captain closes the team", async () => {
  await ask("chloe", spikeLee);

  const body = (await setOpen("lea", spikeLee, { openToJoinRequests: false })).json();

  expect(body.requests).toHaveLength(1);
});

test("only lets the captain change whether the team takes requests", async () => {
  await answer("lea", spikeLee, await ask("tom", spikeLee), "accept");

  for (const uid of ["tom", "chloe", "Verdun Volley"]) {
    const response = await setOpen(uid, spikeLee, { openToJoinRequests: false });
    expect(response.statusCode).toBe(403);
    expect(response.json().message).toBe("Only the team's captain can change this.");
  }
});

test.each([
  ["no value", {}],
  ["a value that isn't true or false", { openToJoinRequests: "no" }],
  ["another field", { openToJoinRequests: false, name: "New name" }],
])("refuses a change with %s", async (_, payload) => {
  expect((await setOpen("lea", spikeLee, payload)).statusCode).toBe(400);
});

// ---------- Asking to join (RALLY-38) ----------

test("sends a waiting request, with the message tidied", async () => {
  const response = await askToJoin("chloe", spikeLee, { message: "  Setter, played B+  " });

  expect(response.statusCode).toBe(201);
  expect(response.json()).toEqual({ id: expect.any(String), status: "PENDING" });
  const saved = await testDb.teamJoinRequest.findUniqueOrThrow({
    where: { id: response.json().id },
  });
  expect(saved).toMatchObject({
    teamId: spikeLee,
    tournamentId: cup,
    userId: ids.chloe,
    message: "Setter, played B+",
    status: "PENDING",
  });
});

test.each([
  ["no message", {}],
  ["a blank message", { message: "   " }],
])("saves %s as no message", async (_, payload) => {
  const { id } = (await askToJoin("chloe", spikeLee, payload)).json();

  expect((await testDb.teamJoinRequest.findUniqueOrThrow({ where: { id } })).message).toBeNull();
});

test.each([
  ["a 141-character message", { message: "a".repeat(141) }],
  ["a message on two lines", { message: "Setter\nLibero" }],
  ["another field", { message: "Hi", teamId: "x" }],
])("refuses %s", async (_, payload) => {
  expect((await askToJoin("chloe", spikeLee, payload)).statusCode).toBe(400);
});

test("allows one waiting request per team, but several teams", async () => {
  expect((await askToJoin("chloe", spikeLee)).statusCode).toBe(201);

  const again = await askToJoin("chloe", spikeLee);
  expect(again.statusCode).toBe(409);
  expect(again.json().message).toBe("You already asked to join this team.");

  expect((await askToJoin("chloe", netResults)).statusCode).toBe(201);
  expect(await testDb.teamJoinRequest.count({ where: { userId: ids.chloe } })).toBe(2);
});

test("keeps a double tap to one waiting request", async () => {
  const responses = await Promise.all([askToJoin("chloe", spikeLee), askToJoin("chloe", spikeLee)]);

  expect(responses.map(({ statusCode }) => statusCode).sort()).toEqual([201, 409]);
  expect(await testDb.teamJoinRequest.count()).toBe(1);
});

test("refuses a player who is already on a team in the tournament", async () => {
  const response = await askToJoin("max", spikeLee);

  expect(response.statusCode).toBe(409);
  expect(response.json().message).toBe("You're already on a team in this tournament.");
});

test("refuses a captain asking to join their own team", async () => {
  expect((await askToJoin("lea", spikeLee)).statusCode).toBe(409);
});

test.each([
  ["haven't opened", 2, 10, "Sign-ups for this tournament haven't opened yet."],
  ["have closed", -10, -1, "Sign-ups for this tournament are closed."],
])("refuses a request when sign-ups %s", async (_, opens, closes, message) => {
  await setSignUps(opens, closes);

  const response = await askToJoin("chloe", spikeLee);

  expect(response.statusCode).toBe(409);
  expect(response.json().message).toBe(message);
});

test("answers 404 for a team from another tournament", async () => {
  const response = await askToJoin("chloe", spikeLee, {}, other);

  expect(response.statusCode).toBe(404);
  expect(response.json().message).toBe("Team not found.");
});

test("asks someone without a Rally account to finish signing up first", async () => {
  const response = await askToJoin("no-account-yet", spikeLee);

  expect(response.statusCode).toBe(404);
  expect(response.json().message).toBe("No Rally account found.");
});

// ---------- Accepting and declining ----------

test("accepting adds the player and cancels their other waiting requests", async () => {
  const toSpikeLee = await ask("chloe", spikeLee);
  const toNetResults = await ask("chloe", netResults);

  const response = await answer("lea", spikeLee, toSpikeLee, "accept");

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({ id: toSpikeLee, status: "ACCEPTED" });
  const team = (await getTeam("chloe", cup, spikeLee)).json();
  expect(team.players.map(({ id }: { id: string }) => id)).toEqual([ids.lea, ids.chloe]);
  expect(team.viewer).toMatchObject({ isMember: true, isCaptain: false });
  const other = await testDb.teamJoinRequest.findUniqueOrThrow({ where: { id: toNetResults } });
  expect(other.status).toBe("CANCELLED");
  expect(other.decidedAt).not.toBeNull();
  expect((await getTeam("max", cup, netResults)).json().requests).toEqual([]);
});

test("shows the accepted player their team on the tournament page", async () => {
  await answer("lea", spikeLee, await ask("chloe", spikeLee), "accept");

  const page = (await call.get("chloe", cup)).json();

  expect(page.myTeam).toMatchObject({ id: spikeLee, name: "Spike Lee", isCaptain: false });
  expect(page.myJoinRequests).toEqual([]);
});

test("has no player limit", async () => {
  for (let index = 0; index < 12; index++) {
    const uid = `player${index}`;
    await createAccount(uid, "PLAYER");
    await answer("lea", spikeLee, await ask(uid, spikeLee), "accept");
  }

  expect((await getTeam("lea", cup, spikeLee)).json().players).toHaveLength(13);
});

test("declining keeps the player free to ask again", async () => {
  const requestId = await ask("chloe", spikeLee);

  const response = await answer("lea", spikeLee, requestId, "decline");

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({ id: requestId, status: "DECLINED" });
  expect((await getTeam("chloe", cup, spikeLee)).json().viewer).toMatchObject({
    request: { id: requestId, status: "DECLINED" },
    canAskToJoin: true,
  });
  expect((await askToJoin("chloe", spikeLee)).statusCode).toBe(201);
});

test("shows a player their waiting and declined requests on the tournament page", async () => {
  const declined = await ask("chloe", spikeLee);
  await answer("lea", spikeLee, declined, "decline");
  const waiting = await ask("chloe", netResults);

  const page = (await call.get("chloe", cup)).json();

  expect(page.myTeam).toBeNull();
  expect(page.myJoinRequests).toEqual([
    { id: waiting, status: "PENDING", teamId: netResults, teamName: "Net Results" },
    { id: declined, status: "DECLINED", teamId: spikeLee, teamName: "Spike Lee" },
  ]);
});

test("lets the captain answer after sign-ups close", async () => {
  const requestId = await ask("chloe", spikeLee);
  await setSignUps(-10, -1);

  expect((await answer("lea", spikeLee, requestId, "accept")).statusCode).toBe(200);
});

test("only lets the captain answer, checked on the server", async () => {
  const requestId = await ask("chloe", spikeLee);
  await answer("lea", spikeLee, await ask("tom", spikeLee), "accept");

  for (const uid of ["tom", "chloe", "max", "Verdun Volley"]) {
    const response = await answer(uid, spikeLee, requestId, "accept");
    expect(response.statusCode).toBe(403);
    expect(response.json().message).toBe("Only the team's captain can answer join requests.");
  }
  expect(
    (await testDb.teamJoinRequest.findUniqueOrThrow({ where: { id: requestId } })).status,
  ).toBe("PENDING");
});

test("refuses to answer a request twice", async () => {
  const requestId = await ask("chloe", spikeLee);
  await answer("lea", spikeLee, requestId, "decline");

  const response = await answer("lea", spikeLee, requestId, "accept");

  expect(response.statusCode).toBe(409);
  expect(response.json().message).toBe("This request was already answered.");
});

test("refuses to accept a request cancelled because the player joined another team", async () => {
  const toNetResults = await ask("chloe", netResults);
  await answer("lea", spikeLee, await ask("chloe", spikeLee), "accept");

  const response = await answer("max", netResults, toNetResults, "accept");

  expect(response.statusCode).toBe(409);
  expect(response.json().message).toBe(
    "This request was cancelled: the player is on another team now.",
  );
});

test("lets only one of two captains accept the same player at the same time", async () => {
  const toSpikeLee = await ask("chloe", spikeLee);
  const toNetResults = await ask("chloe", netResults);

  const responses = await Promise.all([
    answer("lea", spikeLee, toSpikeLee, "accept"),
    answer("max", netResults, toNetResults, "accept"),
  ]);

  expect(responses.map(({ statusCode }) => statusCode).sort()).toEqual([200, 409]);
  expect(await testDb.teamMember.count({ where: { userId: ids.chloe } })).toBe(1);
});

test("answers 404 for a request sent to another team", async () => {
  const toNetResults = await ask("chloe", netResults);

  const response = await answer("lea", spikeLee, toNetResults, "accept");

  expect(response.statusCode).toBe(404);
  expect(response.json().message).toBe("Join request not found.");
});

test("cancels a player's waiting requests when they create their own team", async () => {
  const requestId = await ask("chloe", spikeLee);

  expect((await createTeam("chloe", coed, "Block Party")).statusCode).toBe(201);

  expect(
    (await testDb.teamJoinRequest.findUniqueOrThrow({ where: { id: requestId } })).status,
  ).toBe("CANCELLED");
  expect((await getTeam("lea", cup, spikeLee)).json().requests).toEqual([]);
});

test("deletes a player's requests with their account", async () => {
  await ask("chloe", spikeLee);

  await app.inject({ method: "DELETE", url: "/users/me", headers: authHeader("chloe") });

  expect(await testDb.teamJoinRequest.count()).toBe(0);
});

// ---------- Join a team (the team list) ----------

test("says which teams take requests", async () => {
  await setOpen("max", netResults, { openToJoinRequests: false });

  const list = (await call.get("chloe", `${cup}/teams`)).json();

  const teams = list.divisions.flatMap((division: { teams: object[] }) => division.teams);
  expect(teams).toMatchObject([
    { name: "Spike Lee", openToJoinRequests: true },
    { name: "Net Results", openToJoinRequests: false },
  ]);
});
