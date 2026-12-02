// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { User } from "firebase/auth";
import { request } from "@/lib/api";
import {
  DEFAULT_POOL_FORMAT,
  defaultPoolName,
  isDefaultPoolName,
  poolSpots,
  ROUND_SLUGS,
  snakeDistribute,
  type AssignmentPool,
  type MatchFormat,
  type PlayoffTeamCount,
  type PoolFormat,
  type RoundKind,
} from "../../../shared/game-setup";

// A division's Game set up (RALLY-79 pools, RALLY-81 playoffs): calling the
// API, and the drafts the Pools and Playoffs tabs edit. The rules themselves
// are shared with the API, in apps/shared/game-setup.ts.

export * from "../../../shared/game-setup";

export type SetupPool = { id?: string; name: string; teamCount: number; matchFormat: MatchFormat };

// What GET …/game-setup sends. When nothing is saved, the pools and playoffs
// are the defaults (one "Pool A" with every team, "Gold bracket").
export type GameSetup = {
  division: { id: string; name: string; registeredTeams: number };
  // In sign-up order.
  teams: { id: string; name: string }[];
  pools: { saved: boolean; format: PoolFormat; pools: SetupPool[] };
  // null when no teams were ever assigned. Not complete once teams changed.
  assignment: { complete: boolean; pools: AssignmentPool[] } | null;
  playoffs: {
    saved: boolean;
    name: string;
    teamCount: PlayoffTeamCount;
    thirdPlaceGame: boolean;
    rounds: Record<RoundKind, MatchFormat>;
  };
};

const setupPath = (id: string, divisionId: string) =>
  `/tournaments/${id}/divisions/${divisionId}/game-setup`;

export const getGameSetup = (user: User, id: string, divisionId: string): Promise<GameSetup> =>
  request(user, "GET", setupPath(id, divisionId));

export const savePools = (
  user: User,
  id: string,
  divisionId: string,
  pools: { format: PoolFormat; pools: SetupPool[] },
): Promise<GameSetup> => request(user, "PUT", `${setupPath(id, divisionId)}/pools`, pools);

export const saveAssignment = (
  user: User,
  id: string,
  divisionId: string,
  pools: AssignmentPool[],
): Promise<GameSetup> =>
  request(user, "PUT", `${setupPath(id, divisionId)}/pools/assignment`, { pools });

export const savePlayoffs = (
  user: User,
  id: string,
  divisionId: string,
  playoff: { name: string; teamCount: number; thirdPlaceGame: boolean },
): Promise<GameSetup> => request(user, "PUT", `${setupPath(id, divisionId)}/playoffs`, playoff);

export const saveRoundFormat = (
  user: User,
  id: string,
  divisionId: string,
  round: RoundKind,
  format: MatchFormat,
): Promise<GameSetup> =>
  request(
    user,
    "PUT",
    `${setupPath(id, divisionId)}/playoffs/rounds/${ROUND_SLUGS[round]}`,
    format,
  );

// ---------- The Pools tab's draft ----------

// A pool being edited. `key` tells React which card is which, even for new pools.
export type DraftPool = SetupPool & { key: string };
export type PoolsDraft = { format: PoolFormat; pools: DraftPool[] };

let nextKey = 0;
const newKey = () => `new-${nextKey++}`;

export const toPoolsDraft = (setup: GameSetup): PoolsDraft => ({
  format: setup.pools.format,
  pools: setup.pools.pools.map((pool) => ({ ...pool, key: pool.id ?? newKey() })),
});

// What PUT …/pools sends: the pools in order, without the draft's keys.
export const toPoolsBody = ({ format, pools }: PoolsDraft) => ({
  format,
  pools: pools.map(({ id, name, teamCount, matchFormat }) => ({
    ...(id && { id }),
    name: name.trim(),
    teamCount,
    matchFormat,
  })),
});

// Whether the draft differs from what's saved (or from the defaults).
export const poolsDraftChanged = (draft: PoolsDraft, setup: GameSetup) =>
  JSON.stringify(toPoolsBody(draft)) !==
  JSON.stringify(toPoolsBody({ ...setup.pools, pools: toPoolsDraft(setup).pools }));

// The next default name not already used: "Pool C" after A and B.
const nextPoolName = (pools: { name: string }[]) => {
  const taken = new Set(pools.map(({ name }) => name.trim().toLocaleLowerCase()));
  let index = pools.length;
  while (taken.has(defaultPoolName(index).toLocaleLowerCase())) index++;
  return defaultPoolName(index);
};

// Adds a pool named with the next letter. It copies the first pool's match
// format and takes the teams not yet placed (at least 2).
export const addPool = (draft: PoolsDraft, registeredTeams: number): PoolsDraft => {
  const unplaced = -poolSpots(draft.pools, registeredTeams);
  const first = draft.pools[0];
  return {
    ...draft,
    pools: [
      ...draft.pools,
      {
        key: newKey(),
        name: nextPoolName(draft.pools),
        teamCount: Math.max(2, unplaced),
        matchFormat: { ...(first?.matchFormat ?? DEFAULT_POOL_FORMAT) },
      },
    ],
  };
};

// Removes a pool. Default-named pools are relettered A, B, C…; custom names
// stay. Down to one pool, the format goes back to Normal.
export const removePool = (draft: PoolsDraft, index: number): PoolsDraft => {
  const pools = draft.pools
    .filter((_, i) => i !== index)
    .map((pool, i) =>
      isDefaultPoolName(pool.name) ? { ...pool, name: defaultPoolName(i) } : pool,
    );
  return { format: pools.length < 2 ? "NORMAL" : draft.format, pools };
};

export const changePool = (draft: PoolsDraft, index: number, changes: Partial<SetupPool>) => ({
  ...draft,
  pools: draft.pools.map((pool, i) => (i === index ? { ...pool, ...changes } : pool)),
});

// ---------- The Playoffs tab's draft ----------

export type PlayoffDraft = { name: string; teamCount: PlayoffTeamCount; thirdPlaceGame: boolean };

export const toPlayoffDraft = ({ playoffs }: GameSetup): PlayoffDraft => ({
  name: playoffs.name,
  teamCount: playoffs.teamCount,
  thirdPlaceGame: playoffs.thirdPlaceGame,
});

export const playoffDraftChanged = (draft: PlayoffDraft, setup: GameSetup) => {
  const saved = toPlayoffDraft(setup);
  return (
    draft.name.trim() !== saved.name ||
    draft.teamCount !== saved.teamCount ||
    draft.thirdPlaceGame !== saved.thirdPlaceGame
  );
};

// ---------- Assign teams ----------

// Each pool's team ids, seed 1 first, in the saved pools' order.
export type SeedLists = string[][];

export type Slot = { pool: number; index: number };

// Where Assign teams starts: the saved assignment when it is complete,
// otherwise a fresh snake distribution of the teams in sign-up order.
export const startingSeeds = (setup: GameSetup): SeedLists => {
  const pools = setup.pools.pools;
  if (setup.assignment?.complete)
    return pools.map(
      (pool) => setup.assignment!.pools.find((entry) => entry.poolId === pool.id)?.teamIds ?? [],
    );
  return snakeDistribute(
    setup.teams.map(({ id }) => id),
    pools.map(({ teamCount }) => teamCount),
  );
};

// Dropping a team on another: in the same pool it moves to that position and
// the seeds renumber; in another pool the two swap, so sizes never change.
export const dropTeam = (lists: SeedLists, from: Slot, to: Slot): SeedLists => {
  const next = lists.map((list) => [...list]);
  if (from.pool === to.pool) {
    const [team] = next[from.pool].splice(from.index, 1);
    next[to.pool].splice(to.index, 0, team);
  } else {
    const team = next[from.pool][from.index];
    next[from.pool][from.index] = next[to.pool][to.index];
    next[to.pool][to.index] = team;
  }
  return next;
};

// "Swap into Pool B": swaps with the team at the same seed there, or its last
// team when that pool is smaller.
export const swapIntoPool = (lists: SeedLists, from: Slot, pool: number): SeedLists =>
  dropTeam(lists, from, { pool, index: Math.min(from.index, lists[pool].length - 1) });

// Where a team ended up after a move, to announce it.
export const findTeam = (lists: SeedLists, teamId: string): Slot => {
  const pool = lists.findIndex((list) => list.includes(teamId));
  return { pool, index: lists[pool].indexOf(teamId) };
};
