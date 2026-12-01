// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { buildApp } from "../src/app.ts";
import type { VerifyIdToken } from "../src/auth.ts";
import { connectDatabase } from "../src/db.ts";

export const testDb = connectDatabase(process.env.TEST_DATABASE_URL!);

// Stands in for Firebase: the token "token-alice" belongs to the user "alice",
// and any other token is rejected.
const fakeVerifyIdToken: VerifyIdToken = async (token) => {
  if (!token.startsWith("token-")) throw new Error("Invalid token");
  return { uid: token.slice("token-".length) };
};

export const buildTestApp = () =>
  buildApp({ db: testDb, verifyIdToken: fakeVerifyIdToken, corsOrigins: [] });

// Spread into a fake database so buildApp can save the badge list when it
// starts. The fake then fails only where the test wants it to.
export const fakeBadgeSync = {
  $transaction: async () => [],
  badgeType: { upsert: () => undefined },
};

export const authHeader = (uid: string) => ({ authorization: `Bearer token-${uid}` });
