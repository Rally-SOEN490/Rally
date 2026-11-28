// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// Puts one published tournament in the local database for the Maestro browsing
// test (RALLY-284), without signing up or approving an organizer in the app.
// Running it again replaces the tournament, so every run starts the same way.
//   node --env-file=.env scripts/seed-e2e-tournament.ts            add it
//   node --env-file=.env scripts/seed-e2e-tournament.ts --remove   remove it

import { connectDatabase } from "../src/db.ts";

// The Maestro flow looks for these exact values.
const E2E_TOURNAMENT = {
  organizerUid: "maestro-e2e-organizer",
  organizerName: "Maestro E2E Organizer",
  name: "Maestro E2E Cup",
  location: "Maestro Test Gym, 100 Rue Test",
};

const DAY = 24 * 60 * 60 * 1000;

// Two weeks from today, 9:00 to 18:00 in Montreal (14:00 to 23:00 UTC in winter).
function tournamentDates(now = new Date()) {
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 14));
  return {
    startsAt: new Date(day.getTime() + 14 * 60 * 60 * 1000),
    endsAt: new Date(day.getTime() + 23 * 60 * 60 * 1000),
    registrationOpensAt: new Date(now.getTime() - DAY),
    registrationClosesAt: new Date(day.getTime() - DAY),
  };
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is missing. Run it with --env-file=.env.");
  if (process.env.NODE_ENV === "production") throw new Error("Only for a local database.");

  const db = connectDatabase(url);
  try {
    // Deleting the organizer deletes their tournaments and divisions too.
    await db.user.deleteMany({ where: { firebaseUid: E2E_TOURNAMENT.organizerUid } });
    if (process.argv.includes("--remove")) {
      console.log(`Removed ${E2E_TOURNAMENT.name}.`);
      return;
    }
    const organizer = await db.user.create({
      data: {
        firebaseUid: E2E_TOURNAMENT.organizerUid,
        displayName: E2E_TOURNAMENT.organizerName,
        ageConfirmedAt: new Date(),
        role: "ORGANIZER",
      },
    });
    const tournament = await db.tournament.create({
      data: {
        organizerId: organizer.id,
        status: "PUBLISHED",
        publishedAt: new Date(),
        name: E2E_TOURNAMENT.name,
        location: E2E_TOURNAMENT.location,
        courts: 3,
        description: "A tournament for the end-to-end tests.",
        ...tournamentDates(),
        divisions: {
          create: {
            name: "4v4 Co-ed B",
            format: "FOUR_V_FOUR",
            type: "COED",
            levels: ["B"],
            maxTeams: 8,
            priceCents: 12000,
          },
        },
      },
    });
    console.log(`Added ${tournament.name} (${tournament.id}).`);
  } finally {
    await db.$disconnect();
  }
}

await main();
