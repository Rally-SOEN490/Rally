// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { buildApp } from "../src/app.ts";
import type { ProfilePhotoStorage } from "../src/modules/users/photo-storage.ts";
import { authHeader, buildTestApp, testDb } from "./helpers.ts";

// GET /users/:id: another player's profile, as any logged-in player sees it.

const app = await buildTestApp();
beforeEach(() => testDb.user.deleteMany());
afterAll(async () => {
  await app.close();
  await testDb.$disconnect();
});

const register = async (uid: string, displayName: string): Promise<{ id: string }> =>
  (
    await app.inject({
      method: "POST",
      url: "/users/me",
      headers: authHeader(uid),
      payload: { displayName, ageConfirmed: true },
    })
  ).json();

const update = (uid: string, body: object) =>
  app.inject({ method: "PATCH", url: "/users/me", headers: authHeader(uid), payload: body });

const getProfile = (id: string, uid = "viewer") =>
  app.inject({ method: "GET", url: `/users/${id}`, headers: authHeader(uid) });

const unknownId = "00000000-0000-4000-8000-000000000000";

describe("GET /users/:id", () => {
  test("shows a player's public profile to another player", async () => {
    await register("viewer", "Chau");
    const { id } = await register("lea", "Léa R.");
    await update("lea", {
      lookingForTeam: true,
      thoughtText: "Setter, free on weekends",
      instagramUrl: "https://www.instagram.com/lea.r/",
      facebookUrl: "https://facebook.com/lea.r",
      interests: { formats: ["indoor-6s"], positions: ["setter"], clubs: ["ckvc"] },
    });

    const response = await getProfile(id);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      id,
      displayName: "Léa R.",
      profilePhotoUrl: null,
      lookingForTeam: true,
      thoughtText: "Setter, free on weekends",
      instagramUrl: "https://www.instagram.com/lea.r/",
      facebookUrl: "https://facebook.com/lea.r",
      interests: { formats: ["indoor-6s"], positions: ["setter"], clubs: ["ckvc"], other: [] },
    });
  });

  test("sends only public fields: no settings, role, Firebase ID or full badge list", async () => {
    await register("viewer", "Chau");
    const { id } = await register("firebase-uid-7f3k", "Léa R.");
    await update("firebase-uid-7f3k", { darkMode: true, language: "FR" });

    const response = await getProfile(id);

    expect(Object.keys(response.json()).sort()).toEqual([
      "displayName",
      "facebookUrl",
      "id",
      "instagramUrl",
      "interests",
      "lookingForTeam",
      "profilePhotoUrl",
      "shownBadges",
      "thoughtText",
    ]);
    expect(response.body).not.toContain("firebase-uid-7f3k");
  });

  test("shows the awards the player chose, in badge order", async () => {
    await register("viewer", "Chau");
    const { id } = await register("lea", "Léa R.");
    await update("lea", { shownBadgeKeys: ["streak", "champion"] });

    const keys = (await getProfile(id)).json().shownBadges.map(({ key }: { key: string }) => key);

    expect(keys).toHaveLength(2);
    expect(keys).toEqual(expect.arrayContaining(["streak", "champion"]));
  });

  test("shows the player's top four awards when they haven't chosen any", async () => {
    await register("viewer", "Chau");
    const { id } = await register("lea", "Léa R.");
    const own = (await app.inject({ method: "GET", url: "/users/me", headers: authHeader("lea") }))
      .json()
      .badges.map(({ key }: { key: string }) => key);

    const keys = (await getProfile(id)).json().shownBadges.map(({ key }: { key: string }) => key);

    expect(keys).toEqual(own.slice(0, 4));
  });

  test("ignores chosen awards the player no longer has", async () => {
    await register("viewer", "Chau");
    const { id } = await register("lea", "Léa R.");
    await testDb.user.update({ where: { id }, data: { shownBadgeKeys: ["retired-badge"] } });

    const response = await getProfile(id);

    expect(response.json().shownBadges).toHaveLength(4);
    expect(response.json().shownBadges.map(({ key }: { key: string }) => key)).not.toContain(
      "retired-badge",
    );
  });

  test("lets a player open their own public profile", async () => {
    const { id } = await register("lea", "Léa R.");

    const response = await getProfile(id, "lea");

    expect(response.statusCode).toBe(200);
    expect(response.json().displayName).toBe("Léa R.");
  });

  test("doesn't change the player's account when someone opens it", async () => {
    await register("viewer", "Chau");
    const { id } = await register("lea", "Léa R.");
    await testDb.userBadge.deleteMany({ where: { userId: id } });

    await getProfile(id);

    expect(await testDb.userBadge.count({ where: { userId: id } })).toBe(0);
  });

  test("still returns the caller's own account at /users/me", async () => {
    await register("lea", "Léa R.");

    const response = await app.inject({
      method: "GET",
      url: "/users/me",
      headers: authHeader("lea"),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toHaveProperty("language");
  });

  test("answers 404 for a player who doesn't exist or deleted their account", async () => {
    await register("viewer", "Chau");
    const { id } = await register("lea", "Léa R.");
    await app.inject({ method: "DELETE", url: "/users/me", headers: authHeader("lea") });

    for (const missing of [unknownId, id]) {
      const response = await getProfile(missing);
      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({ message: "Player not found." });
    }
  });

  test("answers 400 for an ID that isn't a UUID", async () => {
    await register("viewer", "Chau");

    const response = await getProfile("not-a-uuid");

    expect(response.statusCode).toBe(400);
  });

  test("rejects a visitor who isn't logged in", async () => {
    const { id } = await register("lea", "Léa R.");

    const response = await app.inject({ method: "GET", url: `/users/${id}` });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ message: "Log in to continue." });
  });

  test("rejects an invalid token", async () => {
    const { id } = await register("lea", "Léa R.");

    const response = await app.inject({
      method: "GET",
      url: `/users/${id}`,
      headers: { authorization: "Bearer invalid" },
    });

    expect(response.statusCode).toBe(401);
  });
});

describe("GET /users/:id with photo storage", () => {
  const photos: ProfilePhotoStorage = {
    put: vi.fn(),
    getUrl: vi.fn().mockResolvedValue("https://signed.example/lea.png"),
    delete: vi.fn(),
  };

  test("includes a signed link to the player's photo", async () => {
    const withPhotos = await buildApp({
      db: testDb,
      verifyIdToken: async (token) => ({ uid: token.slice("token-".length) }),
      corsOrigins: [],
      photos,
    });
    const { id } = await register("lea", "Léa R.");
    await testDb.user.update({ where: { id }, data: { profilePhotoKey: "profile-photos/lea/1" } });

    const response = await withPhotos.inject({
      method: "GET",
      url: `/users/${id}`,
      headers: authHeader("viewer"),
    });
    await withPhotos.close();

    expect(response.json().profilePhotoUrl).toBe("https://signed.example/lea.png");
    expect(photos.getUrl).toHaveBeenCalledWith("profile-photos/lea/1");
  });
});
