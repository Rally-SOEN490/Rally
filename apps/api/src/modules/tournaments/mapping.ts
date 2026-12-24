// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// Helpers for the tournament service: turning API input into stored fields and
// back, the shared checks, and the errors the app shows.

import type { Prisma } from "../../generated/prisma/client.ts";
import type { AccountRole } from "../../permissions.ts";
import type { Notify } from "../notifications/notify.ts";
import {
  formatName,
  formats,
  levelName,
  levelOrder,
  levels,
  typeName,
  types,
  type FormatName,
  type LevelName,
  type TypeName,
} from "./catalog.ts";
import { fromMontrealTime, toMontrealTime } from "./montreal-time.ts";
import type { DivisionFields, TournamentFields, TournamentRepository } from "./repository.ts";
import { dateProblems, signUpsAt } from "./rules.ts";

// What this module needs from the users module, passed in by app.ts.
export type Accounts = {
  findAccount: (firebaseUid: string) => Promise<{ id: string; role: AccountRole } | null>;
};

// What this module needs from the teams module, passed in by app.ts.
export type Teams = {
  // How many teams each division has. Divisions without teams can be left out.
  countByDivision: (divisionIds: string[]) => Promise<Map<string, number>>;
  // The team a player is on in a tournament, or null.
  findTeamOf: (tournamentId: string, userId: string) => Promise<MyTeam | null>;
  // Every team in a tournament with its players, in sign-up order.
  listByTournament: (tournamentId: string) => Promise<ListedTeam[]>;
  // Set or clear a team's manual payment status within a tournament, inside
  // the caller's transaction. `newlyPaid` is true only when it was unpaid until now.
  setPaidAt: (
    tournamentId: string,
    teamId: string,
    paidAt: Date | null,
    transaction: Prisma.TransactionClient,
  ) => Promise<{ count: number; paidAt: Date | null; newlyPaid: boolean }>;
  // A team's name and its captains' user ids, to notify them. Null if it doesn't exist.
  findCaptains: (
    teamId: string,
    transaction: Prisma.TransactionClient,
  ) => Promise<{ name: string; captainIds: string[] } | null>;
  // A player's waiting and declined join requests in a tournament, newest first.
  listRequestsOf: (tournamentId: string, userId: string) => Promise<MyJoinRequest[]>;
  // The teams a player is waiting to hear back from in a tournament.
  pendingTeamIdsOf: (tournamentId: string, userId: string) => Promise<string[]>;
};

// What this module needs from the game-setup module, passed in by app.ts: how
// far each division's Game set up is, for its organizer (RALLY-79, RALLY-81).
export type GameSetup = {
  progressByDivision: (
    divisionIds: string[],
  ) => Promise<Map<string, { pools: boolean; playoffs: boolean }>>;
};

type MyJoinRequest = {
  id: string;
  status: "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED";
  team: { id: string; name: string };
};

type MyTeam = { id: string; name: string; divisionId: string; isCaptain: boolean };
type ListedTeam = {
  id: string;
  name: string;
  divisionId: string;
  paidAt: Date | null;
  openToJoinRequests: boolean;
  players: { id: string; displayName: string; isCaptain: boolean }[];
};

// How many teams each division has, by division id.
export type TeamCounts = Map<string, number>;
const noTeams: TeamCounts = new Map();

// The fields the API accepts. Times are Montreal times, "YYYY-MM-DDTHH:mm".
export type TournamentInput = {
  name?: string;
  location?: string | null;
  courts?: number | null;
  description?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  registrationOpensAt?: string | null;
  registrationClosesAt?: string | null;
};

export type DivisionInput = {
  name: string;
  format: FormatName;
  type: TypeName;
  levels: LevelName[];
  maxTeams: number;
  priceCents: number;
};

type Stored = NonNullable<Awaited<ReturnType<TournamentRepository["findById"]>>>;
export type Deps = {
  tournaments: TournamentRepository;
  accounts: Accounts;
  teams: Teams;
  gameSetup: GameSetup;
  // Saves notifications in the caller's transaction (RALLY-311).
  notify: Notify;
  now: () => Date;
};

// Errors whose message the app shows; app.ts sends them with this status code.
const httpError = (statusCode: number, message: string) =>
  Object.assign(new Error(message), { statusCode });

const notFound = () => httpError(404, "Tournament not found.");

const montreal = (moment: Date | null) => (moment ? toMontrealTime(moment) : null);

const toDivisionResponse = (division: Stored["divisions"][number]) => ({
  id: division.id,
  name: division.name,
  format: formatName[division.format],
  type: typeName[division.type],
  levels: division.levels
    .map((level) => levelName[level])
    .sort((a, b) => levelOrder.indexOf(a) - levelOrder.indexOf(b)),
  maxTeams: division.maxTeams,
  priceCents: division.priceCents,
});

// Drafts have no teams, so the routes that change a draft leave out `counts`.
const toResponse = (tournament: Stored, counts: TeamCounts = noTeams) => ({
  id: tournament.id,
  status: tournament.status,
  name: tournament.name,
  location: tournament.location,
  courts: tournament.courts,
  description: tournament.description,
  startsAt: montreal(tournament.startsAt),
  endsAt: montreal(tournament.endsAt),
  registrationOpensAt: montreal(tournament.registrationOpensAt),
  registrationClosesAt: montreal(tournament.registrationClosesAt),
  publishedAt: tournament.publishedAt?.toISOString() ?? null,
  divisions: tournament.divisions.map(toDivisionResponse),
  registeredTeams: tournament.divisions.reduce(
    (sum, division) => sum + (counts.get(division.id) ?? 0),
    0,
  ),
});

export type TournamentResponse = ReturnType<typeof toResponse>;

type Published = Stored & { organizer: { displayName: string } };

// What any signed-in player sees of a published tournament in Search. Leaves out
// the organizer's account and the draft-only fields (status, courts, description).
const toPublishedResponse = (tournament: Published, counts: TeamCounts) => ({
  id: tournament.id,
  name: tournament.name,
  location: tournament.location,
  startsAt: montreal(tournament.startsAt),
  endsAt: montreal(tournament.endsAt),
  registrationOpensAt: montreal(tournament.registrationOpensAt),
  registrationClosesAt: montreal(tournament.registrationClosesAt),
  organizerName: tournament.organizer.displayName,
  divisions: tournament.divisions.map((division) => ({
    ...toDivisionResponse(division),
    registeredTeams: counts.get(division.id) ?? 0,
  })),
});

const timeFields = ["startsAt", "endsAt", "registrationOpensAt", "registrationClosesAt"] as const;

// Turns API input into stored fields: trims text, converts Montreal times.
const toFields = (input: TournamentInput): TournamentFields => {
  const fields: TournamentFields = {};
  if (input.name !== undefined) fields.name = input.name.trim();
  if (input.location !== undefined) fields.location = input.location?.trim() || null;
  if (input.courts !== undefined) fields.courts = input.courts;
  // Kept exactly as typed, so indentation and blank lines survive; only an all-blank text is cleared.
  if (input.description !== undefined)
    fields.description = input.description?.trim() ? input.description : null;
  for (const field of timeFields) {
    const value = input[field];
    if (value === undefined) continue;
    const moment = value === null ? null : fromMontrealTime(value);
    if (value !== null && !moment)
      throw httpError(400, `${value.replace("T", " ")} isn't a valid date and time in Montreal.`);
    fields[field] = moment;
  }
  return fields;
};

const checkDates = (current: TournamentFields, changes: TournamentFields) => {
  const pick = (field: (typeof timeFields)[number]) =>
    changes[field] !== undefined ? changes[field]! : (current[field] ?? null);
  const problems = dateProblems({
    startsAt: pick("startsAt"),
    endsAt: pick("endsAt"),
    registrationOpensAt: pick("registrationOpensAt"),
    registrationClosesAt: pick("registrationClosesAt"),
  });
  if (problems.length > 0) throw httpError(400, problems.join(" "));
};

const toDivisionFields = (input: Partial<DivisionInput>): Partial<DivisionFields> => ({
  ...(input.name !== undefined && { name: input.name.trim() }),
  ...(input.format !== undefined && { format: formats[input.format] }),
  ...(input.type !== undefined && { type: types[input.type] }),
  ...(input.levels !== undefined && { levels: input.levels.map((level) => levels[level]) }),
  ...(input.maxTeams !== undefined && { maxTeams: input.maxTeams }),
  ...(input.priceCents !== undefined && { priceCents: input.priceCents }),
});

const findAccountId = async (deps: Deps, firebaseUid: string) => {
  const account = await deps.accounts.findAccount(firebaseUid);
  if (!account) throw httpError(404, "No Rally account found.");
  return account.id;
};

// Inside a transaction: locks the tournament and checks the caller organizes it
// and it is still a draft. Someone else's tournament answers "not found", so
// nobody learns that a draft exists.
const lockOwnDraft = async (
  deps: Deps,
  organizerId: string,
  tournamentId: string,
  transaction: Prisma.TransactionClient,
) => {
  const locked = await deps.tournaments.lock(tournamentId, transaction);
  if (!locked || locked.organizerId !== organizerId) throw notFound();
  if (locked.status !== "DRAFT")
    throw httpError(409, "This tournament is published. Editing it isn't available yet.");
};

const isUniqueViolation = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error && error.code === "P2002";

const duplicateDivisionName = () =>
  httpError(409, "This tournament already has a division with that name.");

export { httpError, lockOwnDraft, findAccountId, toFields, checkDates, toResponse };
// A tournament's page. Its organizer gets everything they set up (status,
// courts, publishing date), like their other routes; anyone else gets what
// Search sends, plus the description. Everyone also gets the team they are on
// in it, or null.
type SetupProgress = Map<string, { pools: boolean; playoffs: boolean }>;
const noProgress = { pools: false, playoffs: false };

// `progress` is each division's Game set up, sent only to the organizer.
const toPageResponse = (
  tournament: Published,
  viewer: { isOrganizer: boolean; myTeam: MyTeam | null; myJoinRequests: MyJoinRequest[] },
  counts: TeamCounts,
  now: Date,
  progress: SetupProgress = new Map(),
) => {
  const { isOrganizer, myTeam, myJoinRequests } = viewer;
  const published = toPublishedResponse(tournament, counts);
  const division = tournament.divisions.find(({ id }) => id === myTeam?.divisionId);
  const shared = {
    isOrganizer,
    signUps: signUpsAt(tournament, now),
    description: tournament.description,
    myTeam: myTeam && division ? { ...myTeam, divisionName: division.name } : null,
    // The viewer's join requests (RALLY-38): waiting, or declined.
    myJoinRequests: myJoinRequests.map(({ id, status, team }) => ({
      id,
      status,
      teamId: team.id,
      teamName: team.name,
    })),
  };
  return isOrganizer
    ? {
        ...toResponse(tournament, counts),
        organizerName: published.organizerName,
        // How far each division's Game set up is (its pools and playoffs).
        divisions: published.divisions.map((division) => ({
          ...division,
          setup: progress.get(division.id) ?? noProgress,
        })),
        ...shared,
      }
    : { ...published, ...shared };
};

export { toPublishedResponse, toPageResponse };
export { toDivisionFields, isUniqueViolation, duplicateDivisionName, notFound };
export type { Stored };

// The registered teams of a tournament (RALLY-53), grouped by its divisions in
// their usual order. Each division keeps its maximum, so the app can show the
// open spots. Only the organizer learns which teams have paid: players pay the
// organizer outside Rally, so it is nobody else's business.
const toTeamListResponse = (
  tournament: Pick<Stored, "name" | "divisions">,
  teams: ListedTeam[],
  viewer: { isOrganizer: boolean; myTeamId: string | null; pendingTeamIds: string[] },
) => ({
  tournamentName: tournament.name,
  isOrganizer: viewer.isOrganizer,
  // For "Join a team" (RALLY-38): the viewer's team, and the teams they asked to join.
  myTeamId: viewer.myTeamId,
  pendingTeamIds: viewer.pendingTeamIds,
  divisions: tournament.divisions.map((division) => ({
    id: division.id,
    name: division.name,
    maxTeams: division.maxTeams,
    teams: teams
      .filter((team) => team.divisionId === division.id)
      .map((team) => ({
        id: team.id,
        name: team.name,
        openToJoinRequests: team.openToJoinRequests,
        players: team.players,
        ...(viewer.isOrganizer
          ? { paid: team.paidAt !== null, paidAt: team.paidAt?.toISOString() ?? null }
          : {}),
      })),
  })),
});

export { toTeamListResponse };
