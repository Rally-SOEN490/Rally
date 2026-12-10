// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// Game set up's messages and responses. The rules themselves are shared with
// the app (apps/shared/game-setup.ts); this file turns their problems into the
// messages the app shows, and saved rows into the API's answer.

import {
  DEFAULT_PLAYOFF_NAME,
  DEFAULT_POOL_FORMAT,
  DEFAULT_ROUND_FORMATS,
  GAME_SETUP_LIMITS,
  ROUND_KINDS,
  assignmentProblem,
  defaultPlayoffTeamCount,
  defaultPoolName,
  thirdPlaceAllowed,
  type AssignmentProblem,
  type MatchFormat,
  type MatchFormatField,
  type PlayoffProblem,
  type PoolDraft,
  type PoolFormat,
  type PoolProblem,
  type PoolsProblems,
  type RoundKind,
} from "../../../../shared/game-setup.ts";

// Errors whose message the app shows; app.ts sends them with this status code.
export const httpError = (statusCode: number, message: string) =>
  Object.assign(new Error(message), { statusCode });

export const tournamentNotFound = () => httpError(404, "Tournament not found.");
export const divisionNotFound = () => httpError(404, "Division not found.");

const poolMessages: Record<PoolProblem, (registeredTeams: number) => string> = {
  nameBlank: () => "Give every pool a name.",
  nameTooLong: () => `A pool name can be up to ${GAME_SETUP_LIMITS.poolNameMaxLength} characters.`,
  nameTaken: () => "Another pool in this division already has that name.",
  tooFewTeams: () => `A pool needs at least ${GAME_SETUP_LIMITS.minTeams} teams.`,
  tooManyTeams: (registeredTeams) =>
    `A pool can't have more teams than the division's ${registeredTeams} registered teams.`,
};

// The first problem with the pools, as one message: "Pool B: Another pool…".
export const poolsMessage = (
  problems: PoolsProblems,
  pools: PoolDraft[],
  registeredTeams: number,
) => {
  if (problems.pools.includes("noPools")) return "Add at least one pool.";
  if (problems.pools.includes("crossPoolNeedsTwoPools"))
    return "Cross-pool needs at least 2 pools.";
  const index = problems.byPool.findIndex((pool) => pool.name || pool.teamCount);
  const problem = problems.byPool[index].name ?? problems.byPool[index].teamCount!;
  const label = pools[index].name.trim() || defaultPoolName(index);
  return `${label}: ${poolMessages[problem](registeredTeams)}`;
};

export const assignmentMessages: Record<AssignmentProblem, string> = {
  poolsDontFit:
    "The pools' spots don't match this division's teams. Change the pools, then assign teams.",
  unknownPool: "One of these pools isn't in this division.",
  poolListedTwice: "Each pool can only be listed once.",
  poolMissing: "Every pool needs its teams.",
  wrongPoolSize: "Each pool needs exactly its number of teams.",
  unknownTeam: "One of these teams isn't in this division.",
  teamListedTwice: "A team can only be in one pool.",
  teamMissing:
    "Every team in this division needs a pool. Its teams may have changed: reload and try again.",
};

const playoffMessages: Record<PlayoffProblem, (registeredTeams: number) => string> = {
  nameBlank: () => "Give the playoff a name.",
  nameTooLong: () =>
    `A playoff name can be up to ${GAME_SETUP_LIMITS.playoffNameMaxLength} characters.`,
  teamCountNotAllowed: () => "Teams to playoffs must be 2, 4, 8 or 16.",
  tooManyTeams: (registeredTeams) =>
    `Only ${registeredTeams} ${registeredTeams === 1 ? "team is" : "teams are"} registered in this division.`,
  thirdPlaceNeedsFour: () => "A third place game needs at least 4 teams in the playoffs.",
};

export const playoffMessage = (
  problems: { name?: PlayoffProblem; teamCount?: PlayoffProblem; thirdPlaceGame?: PlayoffProblem },
  registeredTeams: number,
) => {
  const problem = problems.name ?? problems.teamCount ?? problems.thirdPlaceGame;
  return problem ? playoffMessages[problem](registeredTeams) : null;
};

export const matchFormatMessage = (problems: MatchFormatField[]) =>
  problems.includes("pointCap")
    ? "The point cap must be higher than the points to win, and 40 at most."
    : "Some of the match format is out of range.";

// ---------- The answer to GET …/game-setup ----------

type FormatColumns = MatchFormat;
const toMatchFormat = (row: FormatColumns): MatchFormat => ({
  setsPerMatch: row.setsPerMatch,
  pointsToWin: row.pointsToWin,
  pointCap: row.pointCap,
  timeoutsPerTeam: row.timeoutsPerTeam,
  timeoutSeconds: row.timeoutSeconds,
  changeoverMinutes: row.changeoverMinutes,
});

type SavedPool = { id: string; name: string; teamCount: number } & FormatColumns;

export type SetupRows = {
  division: { id: string; name: string };
  // In sign-up order.
  teams: { id: string; name: string }[];
  poolFormat: PoolFormat;
  pools: SavedPool[];
  // By seed.
  assignment: { poolId: string; teamId: string }[];
  playoff: { name: string; teamCount: number; thirdPlaceGame: boolean } | null;
  rounds: ({ round: RoundKind } & FormatColumns)[];
};

// The saved assignment grouped by pool, in pool order, each pool's teams by seed.
export const groupAssignment = (
  pools: { id: string }[],
  assignment: { poolId: string; teamId: string }[],
) =>
  pools.map(({ id }) => ({
    poolId: id,
    teamIds: assignment.filter((slot) => slot.poolId === id).map((slot) => slot.teamId),
  }));

// Whether the saved pools have a complete assignment of the division's
// current teams. A team added or removed since makes it incomplete.
export const assignmentComplete = (
  pools: { id: string; teamCount: number }[],
  teamIds: string[],
  assignment: { poolId: string; teamId: string }[],
) =>
  pools.length > 0 &&
  assignment.length > 0 &&
  assignmentProblem(pools, teamIds, groupAssignment(pools, assignment)) === null;

const toPoolsResponse = (rows: SetupRows) =>
  rows.pools.length > 0
    ? {
        saved: true,
        format: rows.poolFormat,
        pools: rows.pools.map((pool) => ({
          id: pool.id,
          name: pool.name,
          teamCount: pool.teamCount,
          matchFormat: toMatchFormat(pool),
        })),
      }
    : {
        saved: false,
        format: "NORMAL" as PoolFormat,
        // One pool with every registered team (at least the minimum).
        pools: [
          {
            name: defaultPoolName(0),
            teamCount: Math.max(GAME_SETUP_LIMITS.minTeams, rows.teams.length),
            matchFormat: { ...DEFAULT_POOL_FORMAT },
          },
        ],
      };

// The saved playoff, or the defaults: "Gold bracket", the largest of 8, 4 and
// 2 teams the division can fill, and a third place game when there are 4 or more.
const toPlayoffsResponse = (rows: SetupRows) => {
  const savedRounds = new Map(rows.rounds.map((row) => [row.round, toMatchFormat(row)]));
  const teamCount = defaultPlayoffTeamCount(rows.teams.length);
  return {
    saved: rows.playoff !== null,
    name: rows.playoff?.name ?? DEFAULT_PLAYOFF_NAME,
    teamCount: rows.playoff?.teamCount ?? teamCount,
    thirdPlaceGame: rows.playoff?.thirdPlaceGame ?? thirdPlaceAllowed(teamCount),
    rounds: Object.fromEntries(
      ROUND_KINDS.map((kind) => [
        kind,
        savedRounds.get(kind) ?? { ...DEFAULT_ROUND_FORMATS[kind] },
      ]),
    ) as Record<RoundKind, MatchFormat>,
  };
};

// Everything the Game set up screens need. When nothing is saved, the pools
// and playoffs are the defaults, so the app can start from them.
export const toSetupResponse = (rows: SetupRows) => ({
  division: { id: rows.division.id, name: rows.division.name, registeredTeams: rows.teams.length },
  teams: rows.teams.map(({ id, name }) => ({ id, name })),
  pools: toPoolsResponse(rows),
  assignment:
    rows.assignment.length === 0
      ? null
      : {
          complete: assignmentComplete(
            rows.pools,
            rows.teams.map(({ id }) => id),
            rows.assignment,
          ),
          pools: groupAssignment(rows.pools, rows.assignment),
        },
  playoffs: toPlayoffsResponse(rows),
});
