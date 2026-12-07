// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Database } from "../../db.ts";
import type { Prisma } from "../../generated/prisma/client.ts";
import { createTournamentRepository } from "./repository.ts";

// What the tournaments module offers the game-setup module (RALLY-79, RALLY-81):
// a tournament's organizer and divisions, drafts and published alike. With a
// transaction, the tournament stays locked until it ends, the same lock as
// sign-ups and setup changes. app.ts passes it to the game-setup module.
export const createGameSetupTournamentLookup = (db: Database) => {
  const tournaments = createTournamentRepository(db);
  const find = async (tournamentId: string, transaction?: Prisma.TransactionClient) => {
    if (transaction && !(await tournaments.lock(tournamentId, transaction))) return null;
    const tournament = await tournaments.findById(tournamentId, transaction);
    return (
      tournament && {
        organizerId: tournament.organizerId,
        divisions: tournament.divisions.map(({ id, name }) => ({ id, name })),
      }
    );
  };
  return {
    find: (tournamentId: string) => find(tournamentId),
    lock: (tournamentId: string, transaction: Prisma.TransactionClient) =>
      find(tournamentId, transaction),
  };
};

export type GameSetupTournaments = ReturnType<typeof createGameSetupTournamentLookup>;
