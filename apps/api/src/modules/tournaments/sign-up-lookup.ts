// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Database } from "../../db.ts";
import type { Prisma } from "../../generated/prisma/client.ts";
import { createTournamentRepository } from "./repository.ts";
import { rostersLockedAt, signUpsAt } from "./rules.ts";

// What the tournaments module offers the teams module: for a sign-up, a join
// request or a roster change, locks a published tournament until the
// transaction ends and says whether sign-ups are open, whether rosters are
// locked (it has started) and which divisions it has, with its name and
// organizer for notifications; for a team page, the same without the lock.
// app.ts passes it to the teams module.
export const createSignUpLookup = (db: Database) => {
  const tournaments = createTournamentRepository(db);
  return {
    lockForSignUp: async (
      tournamentId: string,
      now: Date,
      transaction: Prisma.TransactionClient,
    ) => {
      const tournament = await tournaments.lockForSignUp(tournamentId, transaction);
      return (
        tournament && {
          name: tournament.name,
          organizerId: tournament.organizerId,
          signUps: signUpsAt(tournament, now),
          rostersLocked: rostersLockedAt(tournament, now),
          divisions: tournament.divisions,
        }
      );
    },
    // A published tournament's name, whether sign-ups are open, and its
    // divisions. Null for a draft: drafts have no teams.
    findForTeam: async (tournamentId: string, now: Date) => {
      const tournament = await tournaments.findWithOrganizer(tournamentId);
      if (tournament?.status !== "PUBLISHED") return null;
      return {
        name: tournament.name,
        signUps: signUpsAt(tournament, now),
        rostersLocked: rostersLockedAt(tournament, now),
        divisions: tournament.divisions.map(({ id, name }) => ({ id, name })),
      };
    },
  };
};
