// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import {
  assignmentProblem,
  hasPoolProblems,
  poolNameKey,
  poolsChangeAssignment,
  roundFromSlug,
  validateMatchFormat,
  validatePlayoff,
  validatePools,
  type AssignmentPool,
  type MatchFormat,
  type PoolFormat,
} from "../../../../shared/game-setup.ts";
import type { Prisma } from "../../generated/prisma/client.ts";
import type { AccountRole } from "../../permissions.ts";
import type { GameSetupRepository } from "./repository.ts";
import {
  assignmentMessages,
  divisionNotFound,
  httpError,
  matchFormatMessage,
  playoffMessage,
  poolsMessage,
  toSetupResponse,
  tournamentNotFound,
} from "./rules.ts";

type Transaction = Prisma.TransactionClient;

// What this module needs from the others, passed in by app.ts.
export type Accounts = {
  findAccount: (firebaseUid: string) => Promise<{ id: string; role: AccountRole } | null>;
};

type SetupTournament = { organizerId: string; divisions: { id: string; name: string }[] };
export type Tournaments = {
  // A tournament's organizer and divisions, or null.
  find: (tournamentId: string) => Promise<SetupTournament | null>;
  // The same, locking the tournament until the transaction ends.
  lock: (tournamentId: string, transaction: Transaction) => Promise<SetupTournament | null>;
};

export type DivisionTeams = {
  // The teams of some divisions, in sign-up order.
  listInDivisions: (
    divisionIds: string[],
    transaction?: Transaction,
  ) => Promise<{ id: string; name: string; divisionId: string }[]>;
};

type Deps = {
  setup: GameSetupRepository;
  accounts: Accounts;
  tournaments: Tournaments;
  teams: DivisionTeams;
};

export type PoolsInput = {
  format: PoolFormat;
  pools: { id?: string; name: string; teamCount: number; matchFormat: MatchFormat }[];
};
export type AssignmentInput = { pools: AssignmentPool[] };
export type PlayoffInput = { name: string; teamCount: number; thirdPlaceGame: boolean };

// The caller's own division. Anyone else's tournament is "not found", drafts
// and published alike, so nobody learns what exists. The route already checked
// the caller may organize tournaments.
const ownDivision = (
  tournament: SetupTournament | null,
  organizerId: string,
  divisionId: string,
) => {
  if (!tournament || tournament.organizerId !== organizerId) throw tournamentNotFound();
  const division = tournament.divisions.find(({ id }) => id === divisionId);
  if (!division) throw divisionNotFound();
  return division;
};

const findAccountId = async (deps: Deps, firebaseUid: string) => {
  const account = await deps.accounts.findAccount(firebaseUid);
  if (!account) throw httpError(404, "No Rally account found.");
  return account.id;
};

const isUniqueViolation = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error && error.code === "P2002";

// Everything the screens need about one of the caller's divisions.
const get = async (deps: Deps, firebaseUid: string, tournamentId: string, divisionId: string) => {
  const organizerId = await findAccountId(deps, firebaseUid);
  const division = ownDivision(await deps.tournaments.find(tournamentId), organizerId, divisionId);
  const ids = [divisionId];
  return toSetupResponse({
    division,
    teams: await deps.teams.listInDivisions(ids),
    poolFormat: await deps.setup.findPoolFormat(divisionId),
    pools: await deps.setup.findPools(ids),
    assignment: await deps.setup.findAssignment(ids),
    playoff: await deps.setup.findPlayoff(divisionId),
    rounds: await deps.setup.findRoundFormats(divisionId),
  });
};

// Runs `change` on one of the caller's divisions in one transaction that
// first locks the tournament, the same lock as sign-ups. A pool save, an
// assignment save and a team signing up therefore never interleave. Returns
// the division's Game set up once saved.
const changeOwnDivision = async (
  deps: Deps,
  firebaseUid: string,
  tournamentId: string,
  divisionId: string,
  change: (transaction: Transaction, teamIds: string[]) => Promise<void>,
) => {
  const organizerId = await findAccountId(deps, firebaseUid);
  try {
    await deps.setup.inTransaction(async (transaction) => {
      ownDivision(await deps.tournaments.lock(tournamentId, transaction), organizerId, divisionId);
      const teams = await deps.teams.listInDivisions([divisionId], transaction);
      await change(
        transaction,
        teams.map(({ id }) => id),
      );
    });
  } catch (error) {
    // The checks run under the lock, so this only happens if they missed something.
    if (isUniqueViolation(error))
      throw httpError(400, "Another pool in this division already has that name.");
    throw error;
  }
  return get(deps, firebaseUid, tournamentId, divisionId);
};

// Replaces the pool format and pools (RALLY-79). Clears the team assignment
// when the number of pools, which pools, or any pool's size changes.
const savePools = (
  deps: Deps,
  firebaseUid: string,
  tournamentId: string,
  divisionId: string,
  input: PoolsInput,
) =>
  changeOwnDivision(deps, firebaseUid, tournamentId, divisionId, async (transaction, teamIds) => {
    const problems = validatePools(input.format, input.pools, teamIds.length);
    if (hasPoolProblems(problems))
      throw httpError(400, poolsMessage(problems, input.pools, teamIds.length));
    for (const pool of input.pools) {
      const formatProblems = validateMatchFormat(pool.matchFormat);
      if (formatProblems.length > 0)
        throw httpError(400, `${pool.name.trim()}: ${matchFormatMessage(formatProblems)}`);
    }
    const saved = await deps.setup.findPools([divisionId], transaction);
    const savedIds = new Set(saved.map(({ id }) => id));
    const ids = input.pools.flatMap(({ id }) => (id ? [id] : []));
    if (ids.some((id) => !savedIds.has(id)) || new Set(ids).size !== ids.length)
      throw httpError(400, "One of these pools isn't in this division.");
    await deps.setup.replacePools(
      divisionId,
      input.format,
      input.pools.map((pool) => ({
        ...pool,
        name: pool.name.trim(),
        nameKey: poolNameKey(pool.name),
      })),
      poolsChangeAssignment(saved, input.pools),
      transaction,
    );
  });

// Replaces the team assignment and seeds (RALLY-79). It must put every team of
// the division in exactly one saved pool, each pool with exactly its size.
const saveAssignment = (
  deps: Deps,
  firebaseUid: string,
  tournamentId: string,
  divisionId: string,
  input: AssignmentInput,
) =>
  changeOwnDivision(deps, firebaseUid, tournamentId, divisionId, async (transaction, teamIds) => {
    const pools = await deps.setup.findPools([divisionId], transaction);
    if (pools.length === 0) throw httpError(400, "Save this division's pools first.");
    const problem = assignmentProblem(pools, teamIds, input.pools);
    if (problem) throw httpError(400, assignmentMessages[problem]);
    await deps.setup.replaceAssignment(divisionId, input.pools, transaction);
  });

// Creates or replaces the playoff's name, team count and third place game (RALLY-81).
const savePlayoffs = (
  deps: Deps,
  firebaseUid: string,
  tournamentId: string,
  divisionId: string,
  input: PlayoffInput,
) =>
  changeOwnDivision(deps, firebaseUid, tournamentId, divisionId, async (transaction, teamIds) => {
    const message = playoffMessage(validatePlayoff(input, teamIds.length), teamIds.length);
    if (message) throw httpError(400, message);
    await deps.setup.savePlayoff(divisionId, { ...input, name: input.name.trim() }, transaction);
  });

// Creates or replaces one playoff round's match format (RALLY-81). Works
// before the playoff itself is saved.
const saveRound = (
  deps: Deps,
  firebaseUid: string,
  tournamentId: string,
  divisionId: string,
  slug: string,
  format: MatchFormat,
) => {
  const round = roundFromSlug(slug);
  if (!round) throw httpError(404, "Round not found.");
  const problems = validateMatchFormat(format);
  if (problems.length > 0) throw httpError(400, matchFormatMessage(problems));
  return changeOwnDivision(deps, firebaseUid, tournamentId, divisionId, async (transaction) => {
    await deps.setup.saveRoundFormat(divisionId, round, format, transaction);
  });
};

export const createGameSetupService = (deps: Deps) => ({
  get: (firebaseUid: string, tournamentId: string, divisionId: string) =>
    get(deps, firebaseUid, tournamentId, divisionId),
  savePools: (firebaseUid: string, tournamentId: string, divisionId: string, input: PoolsInput) =>
    savePools(deps, firebaseUid, tournamentId, divisionId, input),
  saveAssignment: (
    firebaseUid: string,
    tournamentId: string,
    divisionId: string,
    input: AssignmentInput,
  ) => saveAssignment(deps, firebaseUid, tournamentId, divisionId, input),
  savePlayoffs: (
    firebaseUid: string,
    tournamentId: string,
    divisionId: string,
    input: PlayoffInput,
  ) => savePlayoffs(deps, firebaseUid, tournamentId, divisionId, input),
  saveRound: (
    firebaseUid: string,
    tournamentId: string,
    divisionId: string,
    round: string,
    format: MatchFormat,
  ) => saveRound(deps, firebaseUid, tournamentId, divisionId, round, format),
});
