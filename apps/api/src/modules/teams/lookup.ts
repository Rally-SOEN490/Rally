// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Database } from "../../db.ts";
import { createJoinRequestRepository } from "./join-request-repository.ts";
import { createTeamRepository } from "./repository.ts";

// What the teams module offers other modules: how many teams each division has,
// which team a player is on, every team with its players, a team's paid status
// and captains, and a player's join requests. app.ts passes it to the
// tournaments module.
export const createTeamLookup = (db: Database) => {
  const teams = createTeamRepository(db);
  const joinRequests = createJoinRequestRepository(db);
  return {
    countByDivision: teams.countByDivision,
    findTeamOf: teams.findTeamOf,
    listByTournament: teams.listByTournament,
    setPaidAt: teams.setPaidAt,
    findCaptains: teams.findCaptains,
    listRequestsOf: joinRequests.listRequestsOf,
    pendingTeamIdsOf: joinRequests.pendingTeamIdsOf,
  };
};

export type TeamLookup = ReturnType<typeof createTeamLookup>;

// What the game-setup module needs: the teams of some divisions, in sign-up
// order, inside its transaction or not. app.ts passes it in.
export const createDivisionTeamLookup = (db: Database) => ({
  listInDivisions: createTeamRepository(db).listInDivisions,
});

// What the users module needs when an account is deleted: taking the player
// off their teams, handing a captain's team to the next player, and deleting
// any team left with no players.
export const createTeamLeaver = (db: Database) => ({
  leaveAllTeams: createJoinRequestRepository(db).leaveAllTeams,
});
