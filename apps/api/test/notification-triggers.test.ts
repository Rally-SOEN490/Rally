// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { afterAll, beforeEach, expect, test } from "vitest";
import { buildApp } from "../src/app.ts";
import { authHeader, testDb } from "./helpers.ts";
import { fakeVerifyIdToken, reviewTokenFrom, sampleApplication } from "./organizer-helpers.ts";
import {
  coedB,
  createAccount,
  hoursFromNow,
  saveTournament,
  womenA,
} from "./tournament-helpers.ts";

// The 9 actions that notify someone (RALLY-311): who gets what, and that
// nothing is saved when the action fails. The endpoints that read them are
// tested in notifications.test.ts.

const app = await buildApp({
  db: testDb,
  verifyIdToken: fakeVerifyIdToken,
  corsOrigins: [],
  organizerApplications: { reviewerEmails: ["reviewer@rally.test"], appUrl: "https://rally.test" },
});

type Sent = { type: string; title: string; body: string; target: object };

const send = (
  method: "GET" | "POST" | "PATCH" | "DELETE",
  url: string,
  uid?: string,
  payload?: object,
) => app.inject({ method, url, headers: uid ? authHeader(uid) : {}, ...(payload && { payload }) });

// What `uid` sees in their Notifications tab, newest first.
const inbox = async (uid: string): Promise<Sent[]> =>
  (await send("GET", "/notifications", uid))
    .json()
    .notifications.map(({ type, title, body, target }: Sent) => ({ type, title, body, target }));
const types = async (uid: string) => (await inbox(uid)).map(({ type }) => type);

// Sign-ups are open: they opened 2 hours ago and close in 10 hours.
const openDates = {
  startsAt: hoursFromNow(48),
  endsAt: hoursFromNow(58),
  registrationOpensAt: hoursFromNow(-2),
  registrationClosesAt: hoursFromNow(10),
};

// "Verdun Volley" organizes `cup`. lea captains "Spike Lee" in Co-ed B and max
// captains "Net Results" in Women A. chloe and tom have no team yet.
const ids: Record<string, string> = {};
let cup: string;
let coed: string;
let women: string;
let spikeLee: string;
let netResults: string;
beforeEach(async () => {
  await testDb.emailOutbox.deleteMany();
  await testDb.user.deleteMany();
  ids.organizer = (await createAccount("Verdun Volley")).id;
  for (const uid of ["lea", "max", "chloe", "tom"])
    ids[uid] = (await createAccount(uid, "PLAYER")).id;
  cup = (await saveTournament(ids.organizer, "Verdun Winter Cup", openDates, [coedB, womenA])).id;
  const divisions = await testDb.division.findMany({ where: { tournamentId: cup } });
  coed = divisions.find(({ name }) => name === coedB.name)!.id;
  women = divisions.find(({ name }) => name === womenA.name)!.id;
  spikeLee = (await signUp("lea", coed, "Spike Lee")).json().id;
  netResults = (await signUp("max", women, "Net Results")).json().id;
  // Start each test with empty inboxes.
  await testDb.notification.deleteMany();
});
afterAll(async () => {
  await app.close();
  await testDb.$disconnect();
});

const signUp = (uid: string, divisionId: string, name: string) =>
  send("POST", `/tournaments/${cup}/teams`, uid, { divisionId, name });
const askToJoin = (uid: string, teamId: string, message?: string) =>
  send(
    "POST",
    `/tournaments/${cup}/teams/${teamId}/join-requests`,
    uid,
    message ? { message } : {},
  );
const answer = (uid: string, teamId: string, requestId: string, choice: "accept" | "decline") =>
  send("POST", `/tournaments/${cup}/teams/${teamId}/join-requests/${requestId}/${choice}`, uid);
const join = async (uid: string, teamId: string, captain: string) => {
  const requestId = (await askToJoin(uid, teamId)).json().id;
  await answer(captain, teamId, requestId, "accept");
};
const leave = (uid: string, teamId: string) =>
  send("POST", `/tournaments/${cup}/teams/${teamId}/leave`, uid);
const remove = (uid: string, teamId: string, playerId: string) =>
  send("DELETE", `/tournaments/${cup}/teams/${teamId}/players/${playerId}`, uid);
const setPaid = (uid: string, teamId: string, paid: boolean) =>
  send("PATCH", `/tournaments/${cup}/teams/${teamId}/payment`, uid, { paid });

// ---------- New team registered ----------
test("tells the organizer a team signed up, with how full the division is", async () => {
  const response = await signUp("chloe", coed, "Block Party");

  expect(await inbox("Verdun Volley")).toEqual([
    {
      type: "team-registered",
      title: `New team in ${coedB.name}`,
      body: "Block Party registered for Verdun Winter Cup. 2 of 15 spots taken.",
      target: { screen: "tournament-teams", tournamentId: cup },
    },
  ]);
  expect(await inbox("chloe")).toEqual([]);
  expect(response.statusCode).toBe(201);
});

test("doesn't tell an organizer about a team they signed up themselves", async () => {
  await signUp("Verdun Volley", coed, "Organizer's Own");

  expect(await inbox("Verdun Volley")).toEqual([]);
});

// ---------- Join requests ----------
test("tells the captain about a join request, without the player's message", async () => {
  await askToJoin("chloe", spikeLee, "Setter, my number is 514-555-0199");

  const [sent, ...rest] = await inbox("lea");

  expect(sent).toEqual({
    type: "join-request-received",
    title: "Join request for Spike Lee",
    body: "chloe wants to join your team for Verdun Winter Cup.",
    target: { screen: "team", tournamentId: cup, teamId: spikeLee },
  });
  expect(rest).toEqual([]);
  expect(JSON.stringify(await testDb.notification.findMany())).not.toContain("514-555-0199");
});

test("tells the player their request was accepted", async () => {
  const requestId = (await askToJoin("chloe", spikeLee)).json().id;

  await answer("lea", spikeLee, requestId, "accept");

  expect(await inbox("chloe")).toEqual([
    {
      type: "join-request-accepted",
      title: "You're on Spike Lee",
      body: "lea accepted your request to join for Verdun Winter Cup.",
      target: { screen: "team", tournamentId: cup, teamId: spikeLee },
    },
  ]);
});

test("tells the player their request was declined, and opens the tournament", async () => {
  const requestId = (await askToJoin("chloe", spikeLee)).json().id;

  await answer("lea", spikeLee, requestId, "decline");

  expect(await inbox("chloe")).toEqual([
    {
      type: "join-request-declined",
      title: "Join request not accepted",
      body: "Spike Lee didn't accept your request to join for Verdun Winter Cup.",
      target: { screen: "tournament", tournamentId: cup },
    },
  ]);
});

test("tells nobody when a request can't be sent or answered", async () => {
  // tom asks both teams; max accepts first, so lea can't accept him any more.
  const toSpikeLee = (await askToJoin("tom", spikeLee)).json().id;
  await join("tom", netResults, "max");
  await send("PATCH", `/tournaments/${cup}/teams/${spikeLee}`, "lea", {
    openToJoinRequests: false,
  });
  await testDb.notification.deleteMany();
  const closed = await askToJoin("chloe", spikeLee);
  const tooLate = await answer("lea", spikeLee, toSpikeLee, "accept");
  const notCaptain = await answer("chloe", spikeLee, toSpikeLee, "decline");

  expect(closed.statusCode).toBe(409);
  expect(tooLate.statusCode).toBe(409);
  expect(notCaptain.statusCode).toBe(403);
  expect(await testDb.notification.count()).toBe(0);
});

// ---------- Roster changes ----------
test("tells a player the captain removed them", async () => {
  await join("chloe", spikeLee, "lea");
  await testDb.notification.deleteMany();

  await remove("lea", spikeLee, ids.chloe);

  expect(await inbox("chloe")).toEqual([
    {
      type: "removed-from-team",
      title: "You were removed from Spike Lee",
      body: "lea removed you from the Verdun Winter Cup roster.",
      target: { screen: "team", tournamentId: cup, teamId: spikeLee },
    },
  ]);
  expect(await inbox("lea")).toEqual([]);
});

test("tells the captain a teammate left, with how many players are left", async () => {
  await join("chloe", spikeLee, "lea");
  await join("tom", spikeLee, "lea");
  await testDb.notification.deleteMany();

  await leave("chloe", spikeLee);

  expect(await inbox("lea")).toEqual([
    {
      type: "teammate-left",
      title: "chloe left Spike Lee",
      body: "Your Verdun Winter Cup roster has 2 players now.",
      target: { screen: "team", tournamentId: cup, teamId: spikeLee },
    },
  ]);
  expect(await inbox("tom")).toEqual([]);
});

test("tells the new captain when the captain leaves", async () => {
  await join("chloe", spikeLee, "lea");
  await testDb.notification.deleteMany();

  await leave("lea", spikeLee);

  expect(await inbox("chloe")).toEqual([
    expect.objectContaining({
      title: "lea left Spike Lee",
      body: "Your Verdun Winter Cup roster has 1 player now.",
    }),
  ]);
  expect(await inbox("lea")).toEqual([]);
});

test("tells nobody when a roster change is refused", async () => {
  await join("chloe", spikeLee, "lea");
  await testDb.notification.deleteMany();

  const notCaptain = await remove("chloe", spikeLee, ids.lea);
  const lastPlayer = await leave("max", netResults);

  expect(notCaptain.statusCode).toBe(403);
  expect(lastPlayer.statusCode).toBe(409);
  expect(await testDb.notification.count()).toBe(0);
});

// ---------- Payment ----------
test("tells the captain once when the organizer marks the team paid", async () => {
  await setPaid("Verdun Volley", spikeLee, true);
  await setPaid("Verdun Volley", spikeLee, true);
  await setPaid("Verdun Volley", spikeLee, false);

  expect(await inbox("lea")).toEqual([
    {
      type: "team-marked-paid",
      title: "Payment received",
      body: "The organizer marked Spike Lee as paid for Verdun Winter Cup.",
      target: { screen: "tournament", tournamentId: cup },
    },
  ]);
});

test("tells nobody when marking paid is refused", async () => {
  const notOrganizer = await setPaid("lea", spikeLee, true);
  const otherTournament = await setPaid(
    "Verdun Volley",
    "11111111-2222-4333-8444-555555555555",
    true,
  );

  expect(notOrganizer.statusCode).toBe(403);
  expect(otherTournament.statusCode).toBe(404);
  expect(await testDb.notification.count()).toBe(0);
});

// ---------- Organizer applications ----------
const applyAndDecide = async (decision: "approve" | "deny") => {
  await send("POST", "/organizer-applications", "chloe", sampleApplication);
  const token = await reviewTokenFrom(testDb);
  const decide = () =>
    send("POST", "/organizer-applications/review/decision", undefined, { token, decision });
  return { first: await decide(), second: await decide() };
};

test("tells the applicant once when their application is approved", async () => {
  const { first, second } = await applyAndDecide("approve");

  expect(first.statusCode).toBe(200);
  expect(second.statusCode).toBe(409);
  expect(await inbox("chloe")).toEqual([
    {
      type: "organizer-application-approved",
      title: "You're now a Rally organizer",
      body: "Your application was approved. You can create tournaments from the Events page.",
      target: { screen: "events" },
    },
  ]);
});

test("tells the applicant once when their application is declined", async () => {
  await applyAndDecide("deny");

  expect(await inbox("chloe")).toEqual([
    {
      type: "organizer-application-declined",
      title: "About your organizer application",
      body: "Your application wasn't approved. Tap for details.",
      target: { screen: "organizer-application" },
    },
  ]);
  expect(await types("Verdun Volley")).toEqual([]);
});

test("saves each notification in the always-on or settings category it belongs to", async () => {
  await applyAndDecide("approve");
  await askToJoin("tom", spikeLee);
  await setPaid("Verdun Volley", spikeLee, true);
  await signUp("tom", women, "Dig Deep");

  // Sorted by type: two saved in the same millisecond have no set order.
  const categories = async (uid: string) =>
    (await send("GET", "/notifications", uid))
      .json()
      .notifications.map(({ type, category }: { type: string; category: string | null }) => [
        type,
        category,
      ])
      .sort();

  expect(await categories("chloe")).toEqual([["organizer-application-approved", null]]);
  expect(await categories("lea")).toEqual([
    ["join-request-received", "teams"],
    ["team-marked-paid", "registration"],
  ]);
  expect(await categories("Verdun Volley")).toEqual([["team-registered", "running"]]);
});
