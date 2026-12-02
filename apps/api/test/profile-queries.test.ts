// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { buildApp } from "../src/app.ts";
import type { Database } from "../src/db.ts";
import { authHeader, testDb } from "./helpers.ts";

// Counts every database call the API makes, such as user.findUnique (#257).
let calls: string[] = [];
const countedDb = testDb.$extends({
  query: {
    $allOperations: ({ model, operation, args, query }) => {
      calls.push(model ? `${model}.${operation}` : operation);
      return query(args);
    },
  },
}) as unknown as Database;

const app = await buildApp({
  db: countedDb,
  verifyIdToken: async (token) => ({ uid: token.slice("token-".length) }),
  corsOrigins: [],
});

const register = () =>
  app.inject({
    method: "POST",
    url: "/users/me",
    headers: authHeader("alice"),
    payload: { displayName: "Alice", ageConfirmed: true },
  });

beforeEach(async () => {
  await testDb.user.deleteMany();
  calls = [];
});

afterAll(async () => {
  await app.close();
  await testDb.$disconnect();
});

describe("database calls for the profile", () => {
  test("loading the profile reads the user and their badges in one call", async () => {
    await register();
    calls = [];

    const response = await app.inject({
      method: "GET",
      url: "/users/me",
      headers: authHeader("alice"),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().badges).toHaveLength(12);
    expect(calls).toEqual(["User.findUnique"]);
  });

  test("signing up saves the user and their badges in four calls", async () => {
    const response = await register();

    expect(response.statusCode).toBe(200);
    expect(response.json().badges).toHaveLength(12);
    expect(calls).toEqual([
      "User.createManyAndReturn",
      "BadgeType.findMany",
      "UserBadge.createMany",
      "User.findUniqueOrThrow",
    ]);
  });

  test("signing up again finds the existing user instead of creating one", async () => {
    await register();
    calls = [];

    const response = await register();

    expect(response.statusCode).toBe(200);
    expect(response.json().badges).toHaveLength(12);
    expect(calls).toHaveLength(5);
    expect(calls[1]).toBe("User.findUniqueOrThrow");
  });

  test("saves the badge list once, when the API starts", async () => {
    await testDb.badgeType.updateMany({ where: { key: "rally" }, data: { name: "Old name" } });

    const startedApp = await buildApp({
      db: testDb,
      verifyIdToken: async () => ({ uid: "alice" }),
      corsOrigins: [],
    });

    const badge = await testDb.badgeType.findUniqueOrThrow({ where: { key: "rally" } });
    expect(badge.name).toBe("Rally");
    await startedApp.close();
  });
});
