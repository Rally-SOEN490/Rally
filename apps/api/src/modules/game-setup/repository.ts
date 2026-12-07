// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { MatchFormat } from "../../../../shared/game-setup.ts";
import type { Database } from "../../db.ts";
import type { PlayoffRound, PoolFormat, Prisma } from "../../generated/prisma/client.ts";

type Transaction = Prisma.TransactionClient;

const matchFormatFields = {
  setsPerMatch: true,
  pointsToWin: true,
  pointCap: true,
  timeoutsPerTeam: true,
  timeoutSeconds: true,
  changeoverMinutes: true,
} as const;

// A pool as the service saves it. Without an id, it is a new pool.
export type PoolToSave = {
  id?: string;
  name: string;
  nameKey: string;
  teamCount: number;
  matchFormat: MatchFormat;
};

export type PlayoffFields = { name: string; teamCount: number; thirdPlaceGame: boolean };

// Saved pools are moved here first, out of the way of the final positions
// (0, 1, 2…), so the unique indexes never see two pools in one place halfway.
const PARKED_POSITION = 1000;

const findPoolFormat = async (divisionId: string, transaction: Transaction) =>
  (
    await transaction.division.findUnique({
      where: { id: divisionId },
      select: { poolFormat: true },
    })
  )?.poolFormat ?? "NORMAL";

const findPlayoffTeamCounts = async (db: Database, divisionIds: string[]) =>
  new Map(
    (
      await db.playoff.findMany({
        where: { divisionId: { in: divisionIds } },
        select: { divisionId: true, teamCount: true },
      })
    ).map(({ divisionId, teamCount }) => [divisionId, teamCount]),
  );

// Replaces the division's pools with `pools`, in order. Pools with an id are
// updated in place, so their teams stay; pools left out are deleted, and
// their teams with them.
const replacePools = async (
  divisionId: string,
  format: PoolFormat,
  pools: PoolToSave[],
  clearAssignment: boolean,
  transaction: Transaction,
) => {
  await transaction.division.update({ where: { id: divisionId }, data: { poolFormat: format } });
  if (clearAssignment) await transaction.poolTeam.deleteMany({ where: { divisionId } });
  const keptIds = pools.flatMap((pool) => (pool.id ? [pool.id] : []));
  await transaction.pool.deleteMany({ where: { divisionId, id: { notIn: keptIds } } });
  // Park the kept pools first, so swapping two names or positions can't
  // collide with a pool that hasn't moved yet.
  for (const [index, id] of keptIds.entries())
    await transaction.pool.update({
      where: { id },
      data: { position: PARKED_POSITION + index, nameKey: `~${id}` },
    });
  for (const [position, { id, name, nameKey, teamCount, matchFormat }] of pools.entries()) {
    const data = { name, nameKey, position, teamCount, ...matchFormat };
    if (id) await transaction.pool.update({ where: { id }, data });
    else await transaction.pool.create({ data: { ...data, divisionId } });
  }
};

// Replaces the whole assignment. Seeds follow each list's order, from 1.
const replaceAssignment = async (
  divisionId: string,
  pools: { poolId: string; teamIds: string[] }[],
  transaction: Transaction,
) => {
  await transaction.poolTeam.deleteMany({ where: { divisionId } });
  await transaction.poolTeam.createMany({
    data: pools.flatMap(({ poolId, teamIds }) =>
      teamIds.map((teamId, index) => ({ poolId, teamId, divisionId, seed: index + 1 })),
    ),
  });
};

// The only place that reads and writes the pools, pool_teams, playoffs and
// playoff_round_formats tables, and a division's pool format. Functions that
// take a transaction run inside the caller's: one query at a time.
export const createGameSetupRepository = (db: Database) => ({
  inTransaction: <T>(work: (transaction: Transaction) => Promise<T>) => db.$transaction(work),

  findPoolFormat: (divisionId: string, transaction: Transaction = db) =>
    findPoolFormat(divisionId, transaction),

  // Pools in display order.
  findPools: (divisionIds: string[], transaction: Transaction = db) =>
    transaction.pool.findMany({
      where: { divisionId: { in: divisionIds } },
      orderBy: [{ position: "asc" }],
      select: { id: true, divisionId: true, name: true, teamCount: true, ...matchFormatFields },
    }),

  // Every placed team, by seed.
  findAssignment: (divisionIds: string[], transaction: Transaction = db) =>
    transaction.poolTeam.findMany({
      where: { divisionId: { in: divisionIds } },
      orderBy: [{ seed: "asc" }],
      select: { poolId: true, teamId: true, divisionId: true },
    }),

  findPlayoff: (divisionId: string) =>
    db.playoff.findUnique({
      where: { divisionId },
      select: { name: true, teamCount: true, thirdPlaceGame: true },
    }),

  // The teams-to-playoffs of each of these divisions that has a saved playoff.
  findPlayoffTeamCounts: (divisionIds: string[]) => findPlayoffTeamCounts(db, divisionIds),

  findRoundFormats: (divisionId: string) =>
    db.playoffRoundFormat.findMany({
      where: { divisionId },
      select: { round: true, ...matchFormatFields },
    }),

  replacePools,
  replaceAssignment,

  savePlayoff: (divisionId: string, fields: PlayoffFields, transaction: Transaction) =>
    transaction.playoff.upsert({
      where: { divisionId },
      create: { divisionId, ...fields },
      update: fields,
    }),

  saveRoundFormat: (
    divisionId: string,
    round: PlayoffRound,
    format: MatchFormat,
    transaction: Transaction,
  ) =>
    transaction.playoffRoundFormat.upsert({
      where: { divisionId_round: { divisionId, round } },
      create: { divisionId, round, ...format },
      update: format,
    }),
});

export type GameSetupRepository = ReturnType<typeof createGameSetupRepository>;
