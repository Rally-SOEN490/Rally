// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// Puts published tournaments in the local database for the Maestro browsing
// test (RALLY-284), without signing up or approving an organizer in the app.
// Running it again replaces them, so every run starts the same way.
//   node --env-file=.env scripts/seed-e2e-tournament.ts            add them
//   node --env-file=.env scripts/seed-e2e-tournament.ts --remove   remove them

import { connectDatabase } from "../src/db.ts";
import type { Prisma } from "../src/generated/prisma/client.ts";

const ORGANIZER = { firebaseUid: "maestro-e2e-organizer", displayName: "Maestro E2E Organizer" };

type Division = Prisma.DivisionCreateWithoutTournamentInput;
type SeedTournament = { name: string; inDays: number; divisions: Division[] };

// The Maestro flow looks for these exact values. They differ in format, type,
// level, price and date, so each filter keeps some and hides others.
const TOURNAMENTS: SeedTournament[] = [
  {
    name: "Maestro E2E 6s Classic",
    inDays: 5,
    divisions: [division("6v6 Men A", "SIX_V_SIX", "MEN", ["A"], 12, 24000)],
  },
  {
    name: "Maestro E2E Cup",
    inDays: 14,
    divisions: [division("4v4 Co-ed B", "FOUR_V_FOUR", "COED", ["B"], 8, 12000)],
  },
  {
    name: "Maestro E2E Beach Doubles",
    inDays: 40,
    divisions: [division("2v2 Women C", "TWO_V_TWO", "WOMEN", ["C"], 16, 4000)],
  },
  {
    name: "Maestro E2E Spring Open",
    inDays: 60,
    divisions: [
      division("6v6 Co-ed B / B+", "SIX_V_SIX", "COED", ["B", "B_PLUS"], 10, 20000),
      division("4v4 Women A", "FOUR_V_FOUR", "WOMEN", ["A"], 8, 9000),
    ],
  },
];

function division(
  name: string,
  format: Division["format"],
  type: Division["type"],
  levels: Division["levels"],
  maxTeams: number,
  priceCents: number,
): Division {
  return { name, format, type, levels, maxTeams, priceCents };
}

const DAY = 24 * 60 * 60 * 1000;

// `inDays` from today, 9:00 to 18:00 in Montreal (14:00 to 23:00 UTC in winter).
// Sign-ups opened yesterday and close the day before.
function tournamentDates(inDays: number, now = new Date()) {
  const day = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + inDays);
  return {
    startsAt: new Date(day + 14 * 60 * 60 * 1000),
    endsAt: new Date(day + 23 * 60 * 60 * 1000),
    registrationOpensAt: new Date(now.getTime() - DAY),
    registrationClosesAt: new Date(day - DAY),
  };
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is missing. Run it with --env-file=.env.");
  if (process.env.NODE_ENV === "production") throw new Error("Only for a local database.");

  const db = connectDatabase(url);
  try {
    // Deleting the organizer deletes their tournaments and divisions too.
    await db.user.deleteMany({ where: { firebaseUid: ORGANIZER.firebaseUid } });
    if (process.argv.includes("--remove")) {
      console.log("Removed the E2E tournaments.");
      return;
    }
    const organizer = await db.user.create({
      data: { ...ORGANIZER, ageConfirmedAt: new Date(), role: "ORGANIZER" },
    });
    for (const { name, inDays, divisions } of TOURNAMENTS) {
      await db.tournament.create({
        data: {
          organizerId: organizer.id,
          status: "PUBLISHED",
          publishedAt: new Date(),
          name,
          location: "Maestro Test Gym, 100 Rue Test",
          courts: 3,
          description: "A tournament for the end-to-end tests.",
          ...tournamentDates(inDays),
          divisions: { create: divisions },
        },
      });
      console.log(`Added ${name}.`);
    }
  } finally {
    await db.$disconnect();
  }
}

await main();
