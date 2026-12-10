// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Database } from "../../db.ts";
import { createGameSetupRepository } from "./repository.ts";
import { assignmentComplete } from "./rules.ts";
import type { DivisionTeams } from "./service.ts";

export type SetupProgress = { pools: boolean; playoffs: boolean };

// What the game-setup module offers the tournaments module: how far each
// division's Game set up is, for the organizer's list of divisions (V1).
// Pools count once they are saved and every current team is assigned; the
// playoffs once they are saved and the division still has enough teams to fill
// them. app.ts passes it in.
export const createGameSetupProgress = (db: Database, teams: DivisionTeams) => {
  const setup = createGameSetupRepository(db);
  return {
    progressByDivision: async (divisionIds: string[]) => {
      const progress = new Map<string, SetupProgress>();
      if (divisionIds.length === 0) return progress;
      const pools = await setup.findPools(divisionIds);
      const assignment = await setup.findAssignment(divisionIds);
      const divisionTeams = await teams.listInDivisions(divisionIds);
      const playoffTeamCounts = await setup.findPlayoffTeamCounts(divisionIds);
      for (const id of divisionIds) {
        const teamIds = divisionTeams
          .filter((team) => team.divisionId === id)
          .map((team) => team.id);
        const playoffTeamCount = playoffTeamCounts.get(id);
        progress.set(id, {
          pools: assignmentComplete(
            pools.filter((pool) => pool.divisionId === id),
            teamIds,
            assignment.filter((slot) => slot.divisionId === id),
          ),
          playoffs: playoffTeamCount !== undefined && playoffTeamCount <= teamIds.length,
        });
      }
      return progress;
    },
  };
};

export type GameSetupProgress = ReturnType<typeof createGameSetupProgress>;
