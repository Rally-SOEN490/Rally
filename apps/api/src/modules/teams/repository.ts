// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Database } from "../../db.ts";
import type { Prisma } from "../../generated/prisma/client.ts";

export type Transaction = Prisma.TransactionClient;

export type NewTeam = { tournamentId: string; divisionId: string; name: string; nameKey: string };

// Every team in a tournament with its players (RALLY-53): teams in the order
// they signed up, the captain first in each, then the others by when they joined.
// Only each player's id and display name are read, so nothing private can leak.
const listByTournament = async (db: Database, tournamentId: string) => {
  const teams = await db.team.findMany({
    where: { tournamentId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      divisionId: true,
      paidAt: true,
      openToJoinRequests: true,
      members: {
        orderBy: [{ isCaptain: "desc" }, { joinedAt: "asc" }, { userId: "asc" }],
        select: { isCaptain: true, user: { select: { id: true, displayName: true } } },
      },
    },
  });
  return teams.map(({ members, ...team }) => ({
    ...team,
    players: members.map(({ isCaptain, user }) => ({ ...user, isCaptain })),
  }));
};

// Sets or clears a team's paid time, inside the caller's transaction. Marking
// an already-paid team again keeps its first time. `count` is 0 when the team
// isn't in the tournament, and `newlyPaid` is true only when it was unpaid
// until now, so two organizers marking it at once don't both count as the change.
const setPaidAt = async (
  tournamentId: string,
  teamId: string,
  paidAt: Date | null,
  transaction: Transaction,
) => {
  const updated = await transaction.team.updateMany({
    where: { id: teamId, tournamentId, ...(paidAt ? { paidAt: null } : {}) },
    data: { paidAt },
  });
  if (paidAt === null) return { count: updated.count, paidAt, newlyPaid: false };
  if (updated.count > 0) return { count: updated.count, paidAt, newlyPaid: true };

  const team = await transaction.team.findFirst({
    where: { id: teamId, tournamentId },
    select: { paidAt: true },
  });
  return team
    ? { count: 1, paidAt: team.paidAt, newlyPaid: false }
    : { count: 0, paidAt: null, newlyPaid: false };
};

// A team's name and the user ids of its captain (and co-captains, once #66
// adds them), to notify them. Null if the team doesn't exist.
const findCaptains = async (teamId: string, transaction: Transaction) => {
  const team = await transaction.team.findUnique({
    where: { id: teamId },
    select: { name: true, members: { where: { isCaptain: true }, select: { userId: true } } },
  });
  return team && { name: team.name, captainIds: team.members.map(({ userId }) => userId) };
};

// The only place that reads and writes the teams and team_members tables.
// Functions that take a transaction run inside the caller's.
export const createTeamRepository = (db: Database) => ({
  // Runs `work` in one transaction. Inside it, run one query at a time.
  inTransaction: <T>(work: (transaction: Transaction) => Promise<T>) => db.$transaction(work),

  countInDivision: (divisionId: string, transaction: Transaction) =>
    transaction.team.count({ where: { divisionId } }),

  isOnATeam: async (tournamentId: string, userId: string, transaction: Transaction) =>
    !!(await transaction.teamMember.findUnique({
      where: { tournamentId_userId: { tournamentId, userId } },
      select: { teamId: true },
    })),

  isNameTaken: async (tournamentId: string, nameKey: string, transaction: Transaction) =>
    !!(await transaction.team.findUnique({
      where: { tournamentId_nameKey: { tournamentId, nameKey } },
      select: { id: true },
    })),

  // The team, with its creator as captain and first player.
  createWithCaptain: (team: NewTeam, captainId: string, transaction: Transaction) =>
    transaction.team.create({
      data: { ...team, members: { create: { userId: captainId, isCaptain: true } } },
      select: { id: true, name: true, divisionId: true },
    }),

  // How many teams each division has. Divisions without teams are left out.
  countByDivision: async (divisionIds: string[]) => {
    if (divisionIds.length === 0) return new Map<string, number>();
    const rows = await db.team.groupBy({
      by: ["divisionId"],
      where: { divisionId: { in: divisionIds } },
      _count: { _all: true },
    });
    return new Map(rows.map((row) => [row.divisionId, row._count._all]));
  },

  // The team a player is on in a tournament, or null.
  findTeamOf: async (tournamentId: string, userId: string) => {
    const membership = await db.teamMember.findUnique({
      where: { tournamentId_userId: { tournamentId, userId } },
      select: { isCaptain: true, team: { select: { id: true, name: true, divisionId: true } } },
    });
    return membership && { ...membership.team, isCaptain: membership.isCaptain };
  },

  listByTournament: (tournamentId: string) => listByTournament(db, tournamentId),

  setPaidAt,
  findCaptains,

  // The teams of some divisions, in the order they signed up: only their id,
  // name and division (Game set up, RALLY-79).
  listInDivisions: (divisionIds: string[], transaction: Transaction = db) =>
    transaction.team.findMany({
      where: { divisionId: { in: divisionIds } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, name: true, divisionId: true },
    }),
});

export type TeamRepository = ReturnType<typeof createTeamRepository>;
