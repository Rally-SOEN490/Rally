// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import {
  DEFAULT_ROUND_FORMATS,
  ROUND_KINDS,
  type MatchFormat,
  type RoundKind,
} from "../../../../shared/game-setup.ts";
import type { Database } from "../../db.ts";
import { createGameSetupRepository } from "./repository.ts";
import { assignmentComplete, groupAssignment } from "./rules.ts";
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

const toFormat = (row: MatchFormat): MatchFormat => ({
  setsPerMatch: row.setsPerMatch,
  pointsToWin: row.pointsToWin,
  pointCap: row.pointCap,
  timeoutsPerTeam: row.timeoutsPerTeam,
  timeoutSeconds: row.timeoutSeconds,
  changeoverMinutes: row.changeoverMinutes,
});

// What the game-setup module offers the scheduling module (RALLY-83): each
// division's teams, pools (their format and teams by seed) and playoff. A
// division whose pools aren't saved, or whose teams aren't all assigned, has
// no pools here: it isn't ready to schedule. Cross-pool divisions come with
// their format, since their matches aren't built yet (RALLY-213). app.ts
// passes it in.
export const createScheduleSetupLookup = (db: Database, teams: DivisionTeams) => {
  const setup = createGameSetupRepository(db);
  return {
    byDivision: async (divisionIds: string[]) => {
      const pools = await setup.findPools(divisionIds);
      const assignment = await setup.findAssignment(divisionIds);
      const divisionTeams = await teams.listInDivisions(divisionIds);
      return Promise.all(
        divisionIds.map(async (id) => {
          const ownTeams = divisionTeams.filter((team) => team.divisionId === id);
          const ownPools = pools.filter((pool) => pool.divisionId === id);
          const ownAssignment = assignment.filter((slot) => slot.divisionId === id);
          const ready = assignmentComplete(
            ownPools,
            ownTeams.map((team) => team.id),
            ownAssignment,
          );
          const playoff = await setup.findPlayoff(id);
          const poolFormat = await setup.findPoolFormat(id);
          const rounds = new Map(
            (await setup.findRoundFormats(id)).map((row) => [row.round, toFormat(row)]),
          );
          return {
            id,
            poolFormat,
            teams: ownTeams.map(({ id: teamId, name }) => ({ id: teamId, name })),
            pools: ready
              ? groupAssignment(ownPools, ownAssignment).map(({ poolId, teamIds }, index) => ({
                  id: poolId,
                  name: ownPools[index].name,
                  format: toFormat(ownPools[index]),
                  teamIds,
                }))
              : [],
            playoff:
              playoff && playoff.teamCount <= ownTeams.length
                ? {
                    ...playoff,
                    rounds: Object.fromEntries(
                      ROUND_KINDS.map((kind) => [
                        kind,
                        rounds.get(kind) ?? { ...DEFAULT_ROUND_FORMATS[kind] },
                      ]),
                    ) as Record<RoundKind, MatchFormat>,
                  }
                : null,
          };
        }),
      );
    },
  };
};

export type ScheduleSetupLookup = ReturnType<typeof createScheduleSetupLookup>;
