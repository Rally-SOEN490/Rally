// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { afterAll, beforeEach, expect, test } from "vitest";
import { authHeader, testDb } from "./helpers.ts";
import {
  buildTournamentTestApp,
  createAccount,
  hoursFromNow,
  saveTournament,
  tournamentCalls,
} from "./tournament-helpers.ts";

const app = await buildTournamentTestApp();
const call = tournamentCalls(app);

const leave = (uid: string, teamId: string, tournamentId = cup) =>
  app.inject({
    method: "POST",
    url: `/tournaments/${tournamentId}/teams/${teamId}/leave`,
    headers: authHeader(uid),
  });

const remove = (uid: string, teamId: string, playerId: string, tournamentId = cup) =>
  app.inject({
    method: "DELETE",
    url: `/tournaments/${tournamentId}/teams/${teamId}/players/${playerId}`,
    headers: authHeader(uid),
  });

const getTeam = (uid: string, teamId: string) =>
  app.inject({
    method: "GET",
    url: `/tournaments/${cup}/teams/${teamId}`,
    headers: authHeader(uid),
  });

const roster = async (teamId: string) =>
  (
    await testDb.teamMember.findMany({
      where: { teamId },
      orderBy: { joinedAt: "asc" },
      select: { userId: true, isCaptain: true },
    })
  ).map(({ userId, isCaptain }) => ({ userId, isCaptain }));

// Sign-ups opened 2 hours ago and close in 10; the tournament starts in 48.
const openDates = {
  startsAt: hoursFromNow(48),
  endsAt: hoursFromNow(58),
  registrationOpensAt: hoursFromNow(-2),
  registrationClosesAt: hoursFromNow(10),
};

// Moves the tournament's dates, keeping them in a valid order.
const setDates = (dates: { opens: number; closes: number; starts: number; ends: number }) =>
  testDb.tournament.update({
    where: { id: cup },
    data: {
      registrationOpensAt: hoursFromNow(dates.opens),
      registrationClosesAt: hoursFromNow(dates.closes),
      startsAt: hoursFromNow(dates.starts),
      endsAt: hoursFromNow(dates.ends),
    },
  });

// "Spike Lee" in `cup`: lea is captain, then sam joined, then max.
// "Net Results" has only its captain, zoe. `other` is a second tournament.
const ids: Record<string, string> = {};
let cup: string;
let other: string;
let spikeLee: string;
let netResults: string;
beforeEach(async () => {
  await testDb.user.deleteMany();
  const organizerId = (await createAccount("Verdun Volley")).id;
  for (const uid of ["lea", "sam", "max", "zoe", "outsider"])
    ids[uid] = (await createAccount(uid, "PLAYER")).id;
  cup = (await saveTournament(organizerId, "Verdun Winter Cup", openDates)).id;
  other = (await saveTournament(organizerId, "Laval Open", openDates)).id;
  const coed = (await testDb.division.findFirstOrThrow({ where: { tournamentId: cup } })).id;
  const team = (name: string, players: string[]) =>
    testDb.team.create({
      data: {
        tournamentId: cup,
        divisionId: coed,
        name,
        nameKey: name.toLowerCase(),
        members: {
          create: players.map((uid, index) => ({
            userId: ids[uid],
            isCaptain: index === 0,
            joinedAt: hoursFromNow(-10 + index),
          })),
        },
      },
    });
  spikeLee = (await team("Spike Lee", ["lea", "sam", "max"])).id;
  netResults = (await team("Net Results", ["zoe"])).id;
});
afterAll(async () => {
  await app.close();
  await testDb.$disconnect();
});

// Leaving a team (RALLY-43)

test("lets a player leave their team", async () => {
  const response = await leave("sam", spikeLee);

  expect(response.statusCode).toBe(204);
  expect(await roster(spikeLee)).toEqual([
    { userId: ids.lea, isCaptain: true },
    { userId: ids.max, isCaptain: false },
  ]);
});

test("frees the player to sign up or ask to join another team", async () => {
  await leave("sam", spikeLee);

  expect((await call.get("sam", cup)).json().myTeam).toBeNull();
  const page = (await getTeam("sam", netResults)).json();
  expect(page.viewer).toMatchObject({ onATeamHere: false, canAskToJoin: true });
});

test("hands the team to the player who joined next when its captain leaves", async () => {
  expect((await leave("lea", spikeLee)).statusCode).toBe(204);

  expect(await roster(spikeLee)).toEqual([
    { userId: ids.sam, isCaptain: true },
    { userId: ids.max, isCaptain: false },
  ]);
});

test("doesn't let the only player leave: they withdraw the team instead", async () => {
  const response = await leave("zoe", netResults);

  expect(response.statusCode).toBe(409);
  expect(response.json().message).toBe(
    "You're the only player on this team, so you can't leave it. Withdraw the team from the tournament instead.",
  );
  expect(await roster(netResults)).toEqual([{ userId: ids.zoe, isCaptain: true }]);
});

test("refuses someone who isn't on the team", async () => {
  const response = await leave("outsider", spikeLee);

  expect(response.statusCode).toBe(404);
  expect(response.json().message).toBe("You're not on this team.");
});

test("still lets a player leave after sign-ups close, before the tournament starts", async () => {
  await setDates({ opens: -10, closes: -1, starts: 5, ends: 15 });

  expect((await leave("sam", spikeLee)).statusCode).toBe(204);
});

test("locks the roster once the tournament has started", async () => {
  await setDates({ opens: -30, closes: -20, starts: -1, ends: 9 });

  const response = await leave("sam", spikeLee);

  expect(response.statusCode).toBe(409);
  expect(response.json().message).toBe("This tournament has started, so its rosters are locked.");
  expect(await roster(spikeLee)).toHaveLength(3);
});

test.each([
  ["a team from another tournament", () => leave("sam", spikeLee, other), "Team not found."],
  [
    "a tournament that doesn't exist",
    () => leave("sam", spikeLee, "00000000-0000-4000-8000-000000000000"),
    "Tournament not found.",
  ],
])("answers 404 for %s", async (_, request, message) => {
  const response = await request();

  expect(response.statusCode).toBe(404);
  expect(response.json().message).toBe(message);
});

test("needs a logged-in account", async () => {
  const response = await app.inject({
    method: "POST",
    url: `/tournaments/${cup}/teams/${spikeLee}/leave`,
  });

  expect(response.statusCode).toBe(401);
});

// Removing a player (RALLY-41)

test("lets the captain remove a player, answering with the updated team", async () => {
  const response = await remove("lea", spikeLee, ids.sam);

  expect(response.statusCode).toBe(200);
  expect(response.json().players.map(({ id }: { id: string }) => id)).toEqual([ids.lea, ids.max]);
  expect(await roster(spikeLee)).toHaveLength(2);
});

test("only lets the captain remove players, checked on the server", async () => {
  for (const uid of ["max", "zoe", "outsider", "Verdun Volley"]) {
    const response = await remove(uid, spikeLee, ids.sam);
    expect(response.statusCode).toBe(403);
    expect(response.json().message).toBe("Only the team's captain can remove players.");
  }
  expect(await roster(spikeLee)).toHaveLength(3);
});

test("doesn't let the captain remove themselves", async () => {
  const response = await remove("lea", spikeLee, ids.lea);

  expect(response.statusCode).toBe(409);
  expect(response.json().message).toBe("You can't remove yourself. Leave the team instead.");
});

test("answers 404 for a player who isn't on the team", async () => {
  const response = await remove("lea", spikeLee, ids.zoe);

  expect(response.statusCode).toBe(404);
  expect(response.json().message).toBe("This player isn't on the team.");
  expect(await roster(netResults)).toHaveLength(1);
});

test("doesn't let the captain remove players once the tournament has started", async () => {
  await setDates({ opens: -30, closes: -20, starts: -1, ends: 9 });

  const response = await remove("lea", spikeLee, ids.sam);

  expect(response.statusCode).toBe(409);
  expect(response.json().message).toBe("This tournament has started, so its rosters are locked.");
  expect(await roster(spikeLee)).toHaveLength(3);
});

test("keeps a removed player's join request as a record, and lets them ask again", async () => {
  const request = await testDb.teamJoinRequest.create({
    data: { teamId: spikeLee, tournamentId: cup, userId: ids.sam, status: "ACCEPTED" },
  });

  await remove("lea", spikeLee, ids.sam);

  expect(
    (await testDb.teamJoinRequest.findUniqueOrThrow({ where: { id: request.id } })).status,
  ).toBe("ACCEPTED");
  expect((await getTeam("sam", spikeLee)).json().viewer).toMatchObject({
    isMember: false,
    canAskToJoin: true,
  });
});

test("answers 400 for a player id that isn't a UUID", async () => {
  expect((await remove("lea", spikeLee, "not-a-uuid")).statusCode).toBe(400);
});

// team page

test("tells the team page whether rosters are locked", async () => {
  expect((await getTeam("lea", spikeLee)).json().rostersLocked).toBe(false);

  await setDates({ opens: -30, closes: -20, starts: -1, ends: 9 });

  expect((await getTeam("lea", spikeLee)).json().rostersLocked).toBe(true);
});
