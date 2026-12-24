// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { httpError } from "./errors.ts";
import { captainIdsOf, getTeam } from "./join-requests.ts";
import type { Transaction } from "./repository.ts";
import type { Deps } from "./service.ts";

// Leaving a team (RALLY-43) and a captain removing a player (RALLY-41).
// See docs/architecture/teams.md.

const tournamentNotFound = () => httpError(404, "Tournament not found.");
const teamNotFound = () => httpError(404, "Team not found.");
const rostersLocked = () =>
  httpError(409, "This tournament has started, so its rosters are locked.");

const findAccount = async (deps: Deps, firebaseUid: string) => {
  const account = await deps.accounts.findAccount(firebaseUid);
  if (!account) throw httpError(404, "No Rally account found.");
  return account;
};

// Locks the tournament like a sign-up does, so a roster change can't race a
// join request being accepted, and checks the team is in it and the roster
// isn't locked yet. Returns the names notifications need.
const lockRoster = async (
  deps: Deps,
  tournamentId: string,
  teamId: string,
  transaction: Transaction,
) => {
  const tournament = await deps.tournaments.lockForSignUp(tournamentId, deps.now(), transaction);
  if (!tournament) throw tournamentNotFound();
  const team = await deps.joinRequests.findTeamForRequest(tournamentId, teamId, transaction);
  if (!team) throw teamNotFound();
  if (tournament.rostersLocked) throw rostersLocked();
  return { tournamentId, tournamentName: tournament.name, teamId, teamName: team.name };
};

// A player leaves a team they are on, until the tournament starts. A captain
// hands the team to the player who joined it next. The last player can't
// leave: the team would be left with nobody but would keep its spot (and any
// payment), so they withdraw the team instead (issue #78). The captain is
// notified, which is the new captain when the captain leaves.
export const leaveTeam = async (
  deps: Deps,
  firebaseUid: string,
  tournamentId: string,
  teamId: string,
) => {
  const player = await findAccount(deps, firebaseUid);
  await deps.teams.inTransaction(async (transaction) => {
    const team = await lockRoster(deps, tournamentId, teamId, transaction);
    const membership = await deps.joinRequests.findMembership(teamId, player.id, transaction);
    if (!membership) throw httpError(404, "You're not on this team.");
    const playerCount = await deps.joinRequests.countMembers(teamId, transaction);
    if (playerCount === 1)
      throw httpError(
        409,
        "You're the only player on this team, so you can't leave it. Withdraw the team from the tournament instead.",
      );
    await deps.joinRequests.removeMember(teamId, player.id, transaction);
    if (membership.isCaptain) await deps.joinRequests.promoteNextCaptain(teamId, transaction);
    await deps.notify(
      transaction,
      { to: await captainIdsOf(deps, teamId, transaction), from: player.id },
      "teammate-left",
      { ...team, playerName: player.displayName, playerCount: playerCount - 1 },
    );
  });
};

// The captain removes another player from the team, until the tournament
// starts, and the player is notified. Answers with the updated team page.
export const removePlayer = async (
  deps: Deps,
  firebaseUid: string,
  ids: { tournamentId: string; teamId: string; playerId: string },
) => {
  const { tournamentId, teamId, playerId } = ids;
  const captain = await findAccount(deps, firebaseUid);
  await deps.teams.inTransaction(async (transaction) => {
    const team = await lockRoster(deps, tournamentId, teamId, transaction);
    const caller = await deps.joinRequests.findMembership(teamId, captain.id, transaction);
    if (!caller?.isCaptain) throw httpError(403, "Only the team's captain can remove players.");
    if (playerId === captain.id)
      throw httpError(409, "You can't remove yourself. Leave the team instead.");
    if (!(await deps.joinRequests.findMembership(teamId, playerId, transaction)))
      throw httpError(404, "This player isn't on the team.");
    await deps.joinRequests.removeMember(teamId, playerId, transaction);
    await deps.notify(transaction, { to: [playerId], from: captain.id }, "removed-from-team", {
      ...team,
      captainName: captain.displayName,
    });
  });
  return getTeam(deps, firebaseUid, tournamentId, teamId);
};
