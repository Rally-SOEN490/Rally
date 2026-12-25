// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { afterAll, beforeEach, expect, test } from "vitest";
import type { Database } from "../src/db.ts";
import type { Prisma } from "../src/generated/prisma/client.ts";
import { notificationTypes, type NotificationData } from "../src/modules/notifications/catalog.ts";
import { createNotify } from "../src/modules/notifications/notify.ts";
import { createNotificationRepository } from "../src/modules/notifications/repository.ts";
import { authHeader, buildTestApp, testDb } from "./helpers.ts";
import { createAccount } from "./tournament-helpers.ts";

// The notification endpoints and notify().

const app = await buildTestApp();
const repository = createNotificationRepository(testDb);

const ids: Record<string, string> = {};
beforeEach(async () => {
  await testDb.user.deleteMany();
  for (const uid of ["alice", "bob"]) ids[uid] = (await createAccount(uid, "PLAYER")).id;
});
afterAll(async () => {
  await app.close();
  await testDb.$disconnect();
});

const tournamentId = "6a1b6f1e-1d3b-4b8e-9d3f-2a4b5c6d7e8f";
const teamId = "0f0e0d0c-0b0a-4909-8807-060504030201";
const joinRequest = (playerName: string): NotificationData["join-request-received"] => ({
  tournamentId,
  tournamentName: "Verdun Winter Cup",
  teamId,
  teamName: "Spike Lee",
  playerName,
});

// Saves join requests for `uid`, one millisecond apart from `start`, oldest first.
const saveJoinRequests = async (uid: string, names: string[], start = Date.UTC(2026, 11, 1)) => {
  for (const [index, name] of names.entries()) {
    const notify = createNotify(repository, () => new Date(start + index));
    await testDb.$transaction((transaction) =>
      notify(transaction, { to: [ids[uid]] }, "join-request-received", joinRequest(name)),
    );
  }
};

const send = (method: "GET" | "POST" | "DELETE", url: string, uid?: string) =>
  app.inject({ method, url, headers: uid ? authHeader(uid) : {} });
const list = (uid: string, query = "") => send("GET", `/notifications${query}`, uid);
const unreadCount = async (uid: string) =>
  (await send("GET", "/notifications/unread-count", uid)).json().unreadCount;
const titles = (body: { notifications: { title: string }[] }) =>
  body.notifications.map(({ title }) => title);

// ---------- GET /notifications ----------
test("lists my notifications newest first, with their text and screen, and nothing private", async () => {
  await saveJoinRequests("alice", ["chloe", "tom"]);

  const response = await list("alice");

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({
    notifications: [
      {
        id: expect.any(String),
        type: "join-request-received",
        category: "teams",
        title: "Join request for Spike Lee",
        body: "tom wants to join your team for Verdun Winter Cup.",
        target: { screen: "team", tournamentId, teamId },
        createdAt: new Date(Date.UTC(2026, 11, 1) + 1).toISOString(),
        readAt: null,
      },
      expect.objectContaining({ body: "chloe wants to join your team for Verdun Winter Cup." }),
    ],
    nextCursor: null,
    unreadCount: 2,
  });
});

test("pages through every notification once, even ones saved in the same millisecond", async () => {
  const names = Array.from({ length: 23 }, (_, index) => `player${index}`);
  await saveJoinRequests("alice", names);
  // Three more at the exact time of the newest one: only their ids order them.
  const sameTime = createNotify(repository, () => new Date(Date.UTC(2026, 11, 1) + 22));
  await testDb.$transaction((transaction) =>
    sameTime(transaction, { to: [ids.alice] }, "join-request-received", joinRequest("same")),
  );
  await testDb.$transaction((transaction) =>
    sameTime(transaction, { to: [ids.alice] }, "join-request-received", joinRequest("same")),
  );

  const seen: string[] = [];
  let cursor: string | null = null;
  let pages = 0;
  do {
    const query: string = `?limit=10${cursor ? `&cursor=${cursor}` : ""}`;
    const body = (await list("alice", query)).json();
    seen.push(...body.notifications.map(({ id }: { id: string }) => id));
    cursor = body.nextCursor;
    pages += 1;
  } while (cursor);

  expect(pages).toBe(3);
  expect(seen).toHaveLength(25);
  expect(new Set(seen).size).toBe(25);
});

test("returns 20 at a time unless asked for another page size", async () => {
  await saveJoinRequests(
    "alice",
    Array.from({ length: 21 }, (_, index) => `player${index}`),
  );

  const body = (await list("alice")).json();

  expect(body.notifications).toHaveLength(20);
  expect(body.nextCursor).toEqual(expect.any(String));
  expect(titles((await list("alice", `?cursor=${body.nextCursor}`)).json())).toHaveLength(1);
});

test("rejects a page size or cursor that isn't valid", async () => {
  const notACursor = Buffer.from("yesterday_not-an-id").toString("base64url");

  for (const query of ["?limit=0", "?limit=51", "?cursor=%25%25", `?cursor=${notACursor}`])
    expect((await list("alice", query)).statusCode).toBe(400);
});

test("leaves out notifications whose type is no longer in the list, and doesn't count them", async () => {
  await saveJoinRequests("alice", ["chloe"]);
  await testDb.notification.create({ data: { userId: ids.alice, type: "retired-type", data: {} } });

  const body = (await list("alice")).json();

  expect(titles(body)).toEqual(["Join request for Spike Lee"]);
  expect(body.unreadCount).toBe(1);
});

test("reads the page and the unread count from one snapshot", async () => {
  await saveJoinRequests("alice", ["chloe", "tom"]);
  // Another connection marks everything read after the page is read and before
  // the unread count is.
  const markedReadInBetween = {
    $transaction: (
      run: (transaction: unknown) => Promise<unknown>,
      options: { isolationLevel?: Prisma.TransactionIsolationLevel },
    ) =>
      testDb.$transaction(
        (transaction) =>
          run({
            notification: {
              findMany: async (query: Prisma.NotificationFindManyArgs) => {
                const rows = await transaction.notification.findMany(query);
                await testDb.notification.updateMany({ data: { readAt: new Date() } });
                return rows;
              },
              count: (query: Prisma.NotificationCountArgs) => transaction.notification.count(query),
            },
          }),
        options,
      ),
  } as unknown as Database;

  const { rows, unreadCount } = await createNotificationRepository(markedReadInBetween).listPage(
    ids.alice,
    [...notificationTypes],
    { after: null, take: 20 },
  );

  expect(await repository.countUnread(ids.alice, [...notificationTypes])).toBe(0);
  expect(rows.filter(({ readAt }) => readAt === null)).toHaveLength(2);
  expect(unreadCount).toBe(2);
});

// ---------- Reading and removing ----------
test("marks one read, keeps its first read time, and answers with the unread count", async () => {
  await saveJoinRequests("alice", ["chloe", "tom"]);
  const [newest] = (await list("alice")).json().notifications;

  const first = await send("POST", `/notifications/${newest.id}/read`, "alice");
  const readAt = (await list("alice")).json().notifications[0].readAt;
  const again = await send("POST", `/notifications/${newest.id}/read`, "alice");

  expect(first.statusCode).toBe(200);
  expect(first.json()).toEqual({ unreadCount: 1 });
  expect(readAt).toEqual(expect.any(String));
  expect(again.json()).toEqual({ unreadCount: 1 });
  expect((await list("alice")).json().notifications[0].readAt).toBe(readAt);
  expect(await unreadCount("alice")).toBe(1);
});

test("marks all of mine read, and nobody else's", async () => {
  await saveJoinRequests("alice", ["chloe", "tom"]);
  await saveJoinRequests("bob", ["sam"]);

  const response = await send("POST", "/notifications/read-all", "alice");

  expect(response.json()).toEqual({ unreadCount: 0 });
  expect(await unreadCount("alice")).toBe(0);
  expect(await unreadCount("bob")).toBe(1);
});

test("removes a notification from my list for good", async () => {
  await saveJoinRequests("alice", ["chloe", "tom"]);
  const [newest] = (await list("alice")).json().notifications;

  const response = await send("DELETE", `/notifications/${newest.id}`, "alice");
  const again = await send("DELETE", `/notifications/${newest.id}`, "alice");

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({ unreadCount: 1 });
  expect(titles((await list("alice")).json())).toHaveLength(1);
  expect(await testDb.notification.count({ where: { id: newest.id } })).toBe(0);
  expect(again.statusCode).toBe(404);
});

// ---------- Only my own ----------
test("never shows, marks or removes someone else's notifications", async () => {
  await saveJoinRequests("alice", ["chloe"]);
  const [alices] = (await list("alice")).json().notifications;

  const bobSees = (await list("bob")).json();
  const markOne = await send("POST", `/notifications/${alices.id}/read`, "bob");
  const remove = await send("DELETE", `/notifications/${alices.id}`, "bob");
  await send("POST", "/notifications/read-all", "bob");

  expect(bobSees).toEqual({ notifications: [], nextCursor: null, unreadCount: 0 });
  expect(markOne.statusCode).toBe(404);
  expect(remove.statusCode).toBe(404);
  expect((await list("alice")).json().notifications).toEqual([alices]);
});

test("answers 404 for a notification that doesn't exist, and 400 for an id that isn't one", async () => {
  const missing = "11111111-2222-4333-8444-555555555555";

  expect((await send("POST", `/notifications/${missing}/read`, "alice")).statusCode).toBe(404);
  expect((await send("DELETE", `/notifications/${missing}`, "alice")).statusCode).toBe(404);
  expect((await send("POST", "/notifications/not-an-id/read", "alice")).statusCode).toBe(400);
});

test("needs a login and a Rally account", async () => {
  const missing = "11111111-2222-4333-8444-555555555555";
  const requests: ["GET" | "POST" | "DELETE", string][] = [
    ["GET", "/notifications"],
    ["GET", "/notifications/unread-count"],
    ["POST", "/notifications/read-all"],
    ["POST", `/notifications/${missing}/read`],
    ["DELETE", `/notifications/${missing}`],
  ];

  for (const [method, url] of requests) {
    expect((await send(method, url)).statusCode).toBe(401);
    expect((await send(method, url, "nobody")).statusCode).toBe(404);
  }
});

test("deleting an account deletes its notifications", async () => {
  await saveJoinRequests("alice", ["chloe", "tom"]);
  await saveJoinRequests("bob", ["sam"]);

  await send("DELETE", "/users/me", "alice");

  expect(await testDb.notification.count({ where: { userId: ids.alice } })).toBe(0);
  expect(await testDb.notification.count({ where: { userId: ids.bob } })).toBe(1);
});

// ---------- notify() ----------
test("notify saves one per person and skips whoever did the action", async () => {
  const notify = createNotify(repository);

  await testDb.$transaction((transaction) =>
    notify(
      transaction,
      { to: [ids.alice, ids.alice, ids.bob], from: ids.bob },
      "join-request-received",
      joinRequest("bob"),
    ),
  );

  expect(await testDb.notification.count({ where: { userId: ids.alice } })).toBe(1);
  expect(await testDb.notification.count({ where: { userId: ids.bob } })).toBe(0);
});

test("notify saves nothing when the transaction it runs in fails", async () => {
  const notify = createNotify(repository);

  const failed = testDb.$transaction(async (transaction) => {
    await notify(transaction, { to: [ids.alice] }, "join-request-received", joinRequest("bob"));
    throw new Error("The action failed after notifying.");
  });

  await expect(failed).rejects.toThrow("The action failed after notifying.");
  expect(await testDb.notification.count()).toBe(0);
});
