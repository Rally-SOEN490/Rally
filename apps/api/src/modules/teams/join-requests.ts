// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { httpError } from "./errors.ts";
import type { Transaction } from "./repository.ts";
import type { Deps, SignUps } from "./service.ts";

// The team page (RALLY-46) and join requests (RALLY-38).
// See docs/architecture/teams.md.

export type RequestIds = { tournamentId: string; teamId: string; requestId: string };
export type Answer = "accept" | "decline";

// The longest message a player can add to a request.
export const joinMessageMaxLength = 140;

const noAccount = () => httpError(404, "No Rally account found.");
const tournamentNotFound = () => httpError(404, "Tournament not found.");
const teamNotFound = () => httpError(404, "Team not found.");

const findAccount = async (deps: Deps, firebaseUid: string) => {
  const account = await deps.accounts.findAccount(firebaseUid);
  if (!account) throw noAccount();
  return account;
};

const findAccountId = async (deps: Deps, firebaseUid: string) =>
  (await findAccount(deps, firebaseUid)).id;

// The user ids of a team's captain (and co-captains, once #66 adds them), to
// notify them.
export const captainIdsOf = async (deps: Deps, teamId: string, transaction: Transaction) =>
  (await deps.teams.findCaptains(teamId, transaction))?.captainIds ?? [];

// Spaces around the message are removed; an empty message is no message.
const tidyMessage = (message: string | undefined) => message?.trim() || null;

const signUpsProblem = (signUps: SignUps) => {
  if (signUps === "NOT_OPEN")
    return httpError(409, "Sign-ups for this tournament haven't opened yet.");
  if (signUps === "CLOSED") return httpError(409, "Sign-ups for this tournament are closed.");
  return null;
};

// What the viewer can do on a team page. A player can ask to join while sign-ups
// are open, the team takes requests, they aren't on a team in this tournament,
// and they aren't already waiting for this team.
const viewerOf = async (
  deps: Deps,
  context: { tournamentId: string; teamId: string; userId: string; signUps: SignUps },
  team: { openToJoinRequests: boolean; players: { id: string; isCaptain: boolean }[] },
) => {
  const { tournamentId, teamId, userId, signUps } = context;
  const me = team.players.find(({ id }) => id === userId);
  const onATeamHere = !!me || !!(await deps.teams.findTeamOf(tournamentId, userId));
  const latest = me ? null : await deps.joinRequests.findLatestRequest(teamId, userId);
  // An accepted request shows as being on the team; a cancelled one doesn't matter.
  const request = latest && ["PENDING", "DECLINED"].includes(latest.status) ? latest : null;
  return {
    isCaptain: me?.isCaptain ?? false,
    isMember: !!me,
    onATeamHere,
    request,
    canAskToJoin:
      !onATeamHere &&
      team.openToJoinRequests &&
      signUps === "OPEN" &&
      request?.status !== "PENDING",
  };
};

// A team's page: its tournament, division and players. Any logged-in account
// sees a published tournament's teams. Only its captain also gets the waiting
// join requests, with their messages.
export const getTeam = async (
  deps: Deps,
  firebaseUid: string,
  tournamentId: string,
  teamId: string,
) => {
  const userId = await findAccountId(deps, firebaseUid);
  const tournament = await deps.tournaments.findForTeam(tournamentId, deps.now());
  if (!tournament) throw tournamentNotFound();
  const team = await deps.joinRequests.findTeam(tournamentId, teamId);
  if (!team) throw teamNotFound();
  const division = tournament.divisions.find(({ id }) => id === team.divisionId)!;
  const players = team.members.map(({ isCaptain, user }) => ({ ...user, isCaptain }));
  const viewer = await viewerOf(
    deps,
    { tournamentId, teamId, userId, signUps: tournament.signUps },
    { openToJoinRequests: team.openToJoinRequests, players },
  );
  const requests = viewer.isCaptain
    ? (await deps.joinRequests.listPendingRequests(teamId)).map((request) => ({
        id: request.id,
        player: request.user,
        message: request.message,
        createdAt: request.createdAt.toISOString(),
      }))
    : undefined;
  return {
    id: team.id,
    name: team.name,
    openToJoinRequests: team.openToJoinRequests,
    tournament: { id: tournamentId, name: tournament.name },
    division: { id: division.id, name: division.name },
    signUps: tournament.signUps,
    // Once the tournament starts, nobody can leave or be removed
    rostersLocked: tournament.rostersLocked,
    players,
    viewer,
    ...(viewer.isMember ? { paid: team.paidAt !== null } : {}),
    ...(requests ? { requests } : {}),
  };
};

// Checks the caller captains this team in this published tournament.
const checkCaptain = async (
  deps: Deps,
  userId: string,
  tournamentId: string,
  teamId: string,
  message: string,
) => {
  const tournament = await deps.tournaments.findForTeam(tournamentId, deps.now());
  if (!tournament) throw tournamentNotFound();
  if (!(await deps.joinRequests.findTeam(tournamentId, teamId))) throw teamNotFound();
  const membership = await deps.joinRequests.findMembership(teamId, userId);
  if (!membership?.isCaptain) throw httpError(403, message);
};

// Turns "Open to join requests" on or off. Only the captain may. Turning it off
// keeps the waiting requests, so the captain can still answer them.
export const setOpen = async (
  deps: Deps,
  firebaseUid: string,
  tournamentId: string,
  teamId: string,
  open: boolean,
) => {
  const userId = await findAccountId(deps, firebaseUid);
  await checkCaptain(
    deps,
    userId,
    tournamentId,
    teamId,
    "Only the team's captain can change this.",
  );
  await deps.joinRequests.setOpen(teamId, open);
  return getTeam(deps, firebaseUid, tournamentId, teamId);
};

// Asks to join a team (RALLY-38). Locks the tournament like a sign-up does, so
// the checks can't go stale before the request is saved, and a double tap
// can't create two waiting requests. The captain is notified without the
// message, which can be private and would show on a locked phone.
export const askToJoin = async (
  deps: Deps,
  firebaseUid: string,
  tournamentId: string,
  teamId: string,
  rawMessage: string | undefined,
) => {
  const player = await findAccount(deps, firebaseUid);
  const userId = player.id;
  const message = tidyMessage(rawMessage);
  return deps.teams.inTransaction(async (transaction) => {
    const tournament = await deps.tournaments.lockForSignUp(tournamentId, deps.now(), transaction);
    if (!tournament) throw tournamentNotFound();
    const closed = signUpsProblem(tournament.signUps);
    if (closed) throw closed;
    const team = await deps.joinRequests.findTeamForRequest(tournamentId, teamId, transaction);
    if (!team) throw teamNotFound();
    if (await deps.teams.isOnATeam(tournamentId, userId, transaction))
      throw httpError(409, "You're already on a team in this tournament.");
    if (!team.openToJoinRequests) throw httpError(409, "This team isn't taking join requests.");
    if (await deps.joinRequests.hasPendingRequest(teamId, userId, transaction))
      throw httpError(409, "You already asked to join this team.");
    const request = await deps.joinRequests.createRequest(
      { teamId, tournamentId, userId, message },
      transaction,
    );
    await deps.notify(
      transaction,
      { to: await captainIdsOf(deps, teamId, transaction), from: userId },
      "join-request-received",
      {
        tournamentId,
        tournamentName: tournament.name,
        teamId,
        teamName: team.name,
        playerName: player.displayName,
      },
    );
    return request;
  });
};

const alreadyAnswered = (status: string) =>
  status === "CANCELLED"
    ? httpError(409, "This request was cancelled: the player is on another team now.")
    : httpError(409, "This request was already answered.");

type WaitingRequest = { id: string; userId: string; user: { displayName: string } };

// Adds the player to the team (teams have no player limit) and cancels their
// other waiting requests in the tournament.
const accept = async (
  deps: Deps,
  {
    tournamentId,
    teamId,
    request,
  }: { tournamentId: string; teamId: string; request: WaitingRequest },
  transaction: Transaction,
) => {
  if (await deps.teams.isOnATeam(tournamentId, request.userId, transaction))
    throw httpError(409, `${request.user.displayName} is already on a team in this tournament.`);
  const now = deps.now();
  await deps.joinRequests.addPlayer(teamId, tournamentId, request.userId, transaction);
  const accepted = await deps.joinRequests.setStatus(request.id, "ACCEPTED", now, transaction);
  await deps.joinRequests.cancelPendingOf(tournamentId, request.userId, now, transaction);
  return accepted;
};

// The captain accepts or declines a waiting request. Still allowed after
// sign-ups close, so requests sent in time get an answer. Locks the
// tournament, so two captains can't both accept the same player. The player
// is told the answer in the same transaction.
export const answerRequest = async (
  deps: Deps,
  firebaseUid: string,
  { tournamentId, teamId, requestId }: RequestIds,
  answer: Answer,
) => {
  const captain = await findAccount(deps, firebaseUid);
  return deps.teams.inTransaction(async (transaction) => {
    const tournament = await deps.tournaments.lockForSignUp(tournamentId, deps.now(), transaction);
    if (!tournament) throw tournamentNotFound();
    const team = await deps.joinRequests.findTeamForRequest(tournamentId, teamId, transaction);
    if (!team) throw teamNotFound();
    const membership = await deps.joinRequests.findMembership(teamId, captain.id, transaction);
    if (!membership?.isCaptain)
      throw httpError(403, "Only the team's captain can answer join requests.");
    const request = await deps.joinRequests.findRequest(teamId, requestId, transaction);
    if (!request) throw httpError(404, "Join request not found.");
    if (request.status !== "PENDING") throw alreadyAnswered(request.status);
    const people = { to: [request.userId], from: captain.id };
    const about = { tournamentId, tournamentName: tournament.name, teamId, teamName: team.name };
    if (answer === "decline") {
      const declined = await deps.joinRequests.setStatus(
        request.id,
        "DECLINED",
        deps.now(),
        transaction,
      );
      await deps.notify(transaction, people, "join-request-declined", about);
      return declined;
    }
    const accepted = await accept(deps, { tournamentId, teamId, request }, transaction);
    const captainName = captain.displayName;
    await deps.notify(transaction, people, "join-request-accepted", { ...about, captainName });
    return accepted;
  });
};
