// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Notify } from "../notifications/notify.ts";
import { httpError } from "./errors.ts";
import type { JoinRequestRepository } from "./join-request-repository.ts";
import type { TeamRepository, Transaction } from "./repository.ts";
import { teamNameKey, tidyTeamName } from "./rules.ts";
import {
  answerRequest,
  askToJoin,
  getTeam,
  setOpen,
  type Answer,
  type RequestIds,
} from "./join-requests.ts";
import { leaveTeam, removePlayer } from "./roster.ts";

type PlayerIds = { tournamentId: string; teamId: string; playerId: string };

// What this module needs from the users module, passed in by app.ts. The
// display name goes in notifications ("Maya wants to join your team").
export type Accounts = {
  findAccount: (firebaseUid: string) => Promise<{ id: string; displayName: string } | null>;
};

// What this module needs from the tournaments module, passed in by app.ts.
export type Tournaments = {
  // Locks a published tournament until the transaction ends and says whether
  // sign-ups are open. Null if it doesn't exist or is a draft.
  lockForSignUp: (
    tournamentId: string,
    now: Date,
    transaction: Transaction,
  ) => Promise<{
    // Its name and organizer, for notifications.
    name: string;
    organizerId: string;
    signUps: SignUps;
    // True once it has started
    rostersLocked: boolean;
    divisions: { id: string; name: string; maxTeams: number }[];
  } | null>;
  // A published tournament's name, sign-ups and divisions, for a team page.
  // Null if it doesn't exist or is a draft.
  findForTeam: (
    tournamentId: string,
    now: Date,
  ) => Promise<{
    name: string;
    signUps: SignUps;
    rostersLocked: boolean;
    divisions: { id: string; name: string }[];
  } | null>;
};

export type SignUps = "NOT_OPEN" | "OPEN" | "CLOSED";

export type Deps = {
  teams: TeamRepository;
  joinRequests: JoinRequestRepository;
  accounts: Accounts;
  tournaments: Tournaments;
  // Saves notifications in the caller's transaction (RALLY-311).
  notify: Notify;
  now: () => Date;
};

export type SignUpInput = { divisionId: string; name: string };

type LockedTournament = NonNullable<Awaited<ReturnType<Tournaments["lockForSignUp"]>>>;

const isUniqueViolation = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error && error.code === "P2002";

// Checks the locked tournament can take this team, and returns its division
// and how many teams the division had before.
const checkSignUp = async (
  deps: Deps,
  tournament: LockedTournament,
  team: { tournamentId: string; divisionId: string; nameKey: string; captainId: string },
  transaction: Transaction,
) => {
  if (tournament.signUps === "NOT_OPEN")
    throw httpError(409, "Sign-ups for this tournament haven't opened yet.");
  if (tournament.signUps === "CLOSED")
    throw httpError(409, "Sign-ups for this tournament are closed.");
  const division = tournament.divisions.find(({ id }) => id === team.divisionId);
  if (!division) throw httpError(404, "Division not found.");
  if (await deps.teams.isOnATeam(team.tournamentId, team.captainId, transaction))
    throw httpError(409, "You're already on a team in this tournament.");
  const teamCount = await deps.teams.countInDivision(division.id, transaction);
  if (teamCount >= division.maxTeams) throw httpError(409, "This division is full.");
  if (await deps.teams.isNameTaken(team.tournamentId, team.nameKey, transaction)) throw nameTaken();
  return { division, teamCount };
};

// Tells the organizer a team signed up, unless they signed it up themselves.
// `teamCount` is how many teams the division had before this one.
const notifyOrganizer = (
  deps: Deps,
  context: {
    tournamentId: string;
    tournament: LockedTournament;
    division: { name: string; maxTeams: number };
    teamCount: number;
  },
  team: { id: string; name: string },
  { captainId, transaction }: { captainId: string; transaction: Transaction },
) =>
  deps.notify(
    transaction,
    { to: [context.tournament.organizerId], from: captainId },
    "team-registered",
    {
      tournamentId: context.tournamentId,
      tournamentName: context.tournament.name,
      teamId: team.id,
      teamName: team.name,
      divisionName: context.division.name,
      teamCount: context.teamCount + 1,
      maxTeams: context.division.maxTeams,
    },
  );

// Creates a team in a division and makes the caller its captain (RALLY-36).
// Every sign-up for a tournament locks it first, so they run one at a time:
// two captains can't both take the last spot, and the checks below can't go
// stale before the team is saved. The unique indexes back them up.
const signUp = async (
  deps: Deps,
  firebaseUid: string,
  tournamentId: string,
  input: SignUpInput,
) => {
  const account = await deps.accounts.findAccount(firebaseUid);
  if (!account) throw httpError(404, "No Rally account found.");
  const name = tidyTeamName(input.name);
  const nameKey = teamNameKey(name);
  try {
    return await deps.teams.inTransaction(async (transaction) => {
      const tournament = await deps.tournaments.lockForSignUp(
        tournamentId,
        deps.now(),
        transaction,
      );
      if (!tournament) throw httpError(404, "Tournament not found.");
      const { division, teamCount } = await checkSignUp(
        deps,
        tournament,
        { tournamentId, divisionId: input.divisionId, nameKey, captainId: account.id },
        transaction,
      );
      const team = await deps.teams.createWithCaptain(
        { tournamentId, divisionId: division.id, name, nameKey },
        account.id,
        transaction,
      );
      // They have a team now, so their requests to join others are cancelled.
      await deps.joinRequests.cancelPendingOf(tournamentId, account.id, deps.now(), transaction);
      await notifyOrganizer(deps, { tournamentId, tournament, division, teamCount }, team, {
        captainId: account.id,
        transaction,
      });
      return { ...team, divisionName: division.name, isCaptain: true };
    });
  } catch (error) {
    // Only reachable if the lock above were removed: the indexes still refuse it.
    if (isUniqueViolation(error))
      throw httpError(409, "That team name is taken, or you're already on a team here.");
    throw error;
  }
};

const nameTaken = () =>
  httpError(409, "Another team in this tournament already has that name. Pick another one.");

export const createTeamService = (dependencies: Omit<Deps, "now"> & { now?: () => Date }) => {
  const deps: Deps = { ...dependencies, now: dependencies.now ?? (() => new Date()) };
  return {
    signUp: (firebaseUid: string, tournamentId: string, input: SignUpInput) =>
      signUp(deps, firebaseUid, tournamentId, input),
    getTeam: (firebaseUid: string, tournamentId: string, teamId: string) =>
      getTeam(deps, firebaseUid, tournamentId, teamId),
    setOpen: (firebaseUid: string, tournamentId: string, teamId: string, open: boolean) =>
      setOpen(deps, firebaseUid, tournamentId, teamId, open),
    askToJoin: (firebaseUid: string, tournamentId: string, teamId: string, message?: string) =>
      askToJoin(deps, firebaseUid, tournamentId, teamId, message),
    answer: (firebaseUid: string, ids: RequestIds, answer: Answer) =>
      answerRequest(deps, firebaseUid, ids, answer),
    leave: (firebaseUid: string, tournamentId: string, teamId: string) =>
      leaveTeam(deps, firebaseUid, tournamentId, teamId),
    removePlayer: (firebaseUid: string, ids: PlayerIds) => removePlayer(deps, firebaseUid, ids),
  };
};
