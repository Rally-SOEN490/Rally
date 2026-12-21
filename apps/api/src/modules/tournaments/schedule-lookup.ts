// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Database } from "../../db.ts";
import { createTournamentRepository } from "./repository.ts";

// What the tournaments module offers the scheduling module (RALLY-83): a
// tournament's organizer, courts, start and end, and its divisions. app.ts
// passes it to the scheduling module.
export const createScheduleTournamentLookup = (db: Database) => {
  const tournaments = createTournamentRepository(db);
  return {
    find: async (tournamentId: string) => {
      const tournament = await tournaments.findById(tournamentId);
      return (
        tournament && {
          organizerId: tournament.organizerId,
          // Players only see a published tournament's schedule (RALLY-217).
          published: tournament.status === "PUBLISHED",
          courts: tournament.courts,
          startsAt: tournament.startsAt,
          endsAt: tournament.endsAt,
          divisions: tournament.divisions.map(({ id, name }) => ({ id, name })),
        }
      );
    },
  };
};

export type ScheduleTournaments = ReturnType<typeof createScheduleTournamentLookup>;
