// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Database } from "../../db.ts";
import type { JoinRequestStatus } from "../../generated/prisma/client.ts";
import type { Transaction } from "./repository.ts";

// Reads and writes for the team page and join requests (RALLY-46, RALLY-38).
// Functions that take a transaction run inside the caller's.

// Only each player's id and display name, so nothing private can leak.
const publicPlayer = { select: { id: true, displayName: true } } as const;

// A team in a tournament with its players, captain first, then by when they
// joined. Null if the team isn't in that tournament.
const findTeam = (db: Database, tournamentId: string, teamId: string) =>
  db.team.findFirst({
    where: { id: teamId, tournamentId },
    select: {
      id: true,
      name: true,
      divisionId: true,
      paidAt: true,
      openToJoinRequests: true,
      members: {
        orderBy: [{ isCaptain: "desc" }, { joinedAt: "asc" }, { userId: "asc" }],
        select: { isCaptain: true, user: publicPlayer },
      },
    },
  });

// The team's waiting requests, oldest first, for its captain.
const listPendingRequests = (db: Database, teamId: string) =>
  db.teamJoinRequest.findMany({
    where: { teamId, status: "PENDING" },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, message: true, createdAt: true, user: publicPlayer },
  });

// A player's latest request to one team, or null.
const findLatestRequest = (db: Database, teamId: string, userId: string) =>
  db.teamJoinRequest.findFirst({
    where: { teamId, userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, status: true },
  });

// A player's requests in a tournament that still matter to them: waiting ones
// and declined ones, newest first. Accepted ones show as their team instead.
const listRequestsOf = (db: Database, tournamentId: string, userId: string) =>
  db.teamJoinRequest.findMany({
    where: { tournamentId, userId, status: { in: ["PENDING", "DECLINED"] } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, status: true, team: { select: { id: true, name: true } } },
  });

// The teams a player is waiting to hear back from in a tournament.
const pendingTeamIdsOf = async (db: Database, tournamentId: string, userId: string) => {
  const requests = await db.teamJoinRequest.findMany({
    where: { tournamentId, userId, status: "PENDING" },
    select: { teamId: true },
  });
  return requests.map(({ teamId }) => teamId);
};

// One request to this team, with who sent it. Null if it isn't this team's.
const findRequest = (teamId: string, requestId: string, transaction: Transaction) =>
  transaction.teamJoinRequest.findFirst({
    where: { id: requestId, teamId },
    select: { id: true, status: true, userId: true, user: publicPlayer },
  });

// Makes whoever joined the team earliest its captain, once its captain is gone
// (they left or deleted their account). Does nothing if nobody is left.
const promoteNextCaptain = async (teamId: string, transaction: Transaction) => {
  const next = await transaction.teamMember.findFirst({
    where: { teamId },
    orderBy: [{ joinedAt: "asc" }, { userId: "asc" }],
    select: { userId: true },
  });
  if (next)
    await transaction.teamMember.update({
      where: { teamId_userId: { teamId, userId: next.userId } },
      data: { isCaptain: true },
    });
  return next?.userId ?? null;
};

// Takes a player off every team they are on, before their account is deleted.
// A captain hands the team to whoever joined next; a team left with nobody is
// deleted, so it no longer takes a spot or a name. Their join requests go with
// the account (the database deletes them).
const leaveAllTeams = async (userId: string, transaction: Transaction) => {
  const memberships = await transaction.teamMember.findMany({
    where: { userId },
    select: { teamId: true, isCaptain: true },
  });
  if (memberships.length === 0) return;
  await transaction.teamMember.deleteMany({ where: { userId } });
  for (const { teamId } of memberships.filter(({ isCaptain }) => isCaptain))
    await promoteNextCaptain(teamId, transaction);
  await transaction.team.deleteMany({
    where: { id: { in: memberships.map(({ teamId }) => teamId) }, members: { none: {} } },
  });
};

export const createJoinRequestRepository = (db: Database) => ({
  findTeam: (tournamentId: string, teamId: string) => findTeam(db, tournamentId, teamId),
  listPendingRequests: (teamId: string) => listPendingRequests(db, teamId),
  findLatestRequest: (teamId: string, userId: string) => findLatestRequest(db, teamId, userId),
  listRequestsOf: (tournamentId: string, userId: string) =>
    listRequestsOf(db, tournamentId, userId),

  // Whether the player is on this team, and as captain. Null if not on it.
  findMembership: (teamId: string, userId: string, transaction: Transaction = db) =>
    transaction.teamMember.findUnique({
      where: { teamId_userId: { teamId, userId } },
      select: { isCaptain: true },
    }),

  // The team in that tournament, or null. For checks inside a transaction.
  findTeamForRequest: (tournamentId: string, teamId: string, transaction: Transaction) =>
    transaction.team.findFirst({
      where: { id: teamId, tournamentId },
      select: { id: true, name: true, openToJoinRequests: true },
    }),

  hasPendingRequest: async (teamId: string, userId: string, transaction: Transaction) =>
    !!(await transaction.teamJoinRequest.findFirst({
      where: { teamId, userId, status: "PENDING" },
      select: { id: true },
    })),

  createRequest: (
    request: { teamId: string; tournamentId: string; userId: string; message: string | null },
    transaction: Transaction,
  ) => transaction.teamJoinRequest.create({ data: request, select: { id: true, status: true } }),

  findRequest,

  setStatus: (requestId: string, status: JoinRequestStatus, at: Date, transaction: Transaction) =>
    transaction.teamJoinRequest.update({
      where: { id: requestId },
      data: { status, decidedAt: at },
      select: { id: true, status: true },
    }),

  // Cancels a player's waiting requests in a tournament: they are on a team now.
  cancelPendingOf: (tournamentId: string, userId: string, at: Date, transaction: Transaction) =>
    transaction.teamJoinRequest.updateMany({
      where: { tournamentId, userId, status: "PENDING" },
      data: { status: "CANCELLED", decidedAt: at },
    }),

  addPlayer: (teamId: string, tournamentId: string, userId: string, transaction: Transaction) =>
    transaction.teamMember.create({ data: { teamId, tournamentId, userId } }),

  setOpen: (teamId: string, openToJoinRequests: boolean) =>
    db.team.update({ where: { id: teamId }, data: { openToJoinRequests } }),

  pendingTeamIdsOf: (tournamentId: string, userId: string) =>
    pendingTeamIdsOf(db, tournamentId, userId),

  leaveAllTeams,

  // Takes one player off a team. Only their membership
  // goes: their answered join requests stay, as a record.
  removeMember: (teamId: string, userId: string, transaction: Transaction) =>
    transaction.teamMember.delete({ where: { teamId_userId: { teamId, userId } } }),

  // How many players are on the team.
  countMembers: (teamId: string, transaction: Transaction) =>
    transaction.teamMember.count({ where: { teamId } }),

  promoteNextCaptain,
});

export type JoinRequestRepository = ReturnType<typeof createJoinRequestRepository>;
