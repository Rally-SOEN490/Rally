// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { PoolFormat } from "../../../../shared/game-setup.ts";
import type { AccountRole } from "../../permissions.ts";
import { defaultDays, parseDays, toLocalDay, type DaysProblem, type LocalDay } from "./days.ts";
import { generateSchedule } from "./generate.ts";
import { divisionMatches, schedulable, type DivisionSetup } from "./matches.ts";
import type { ScheduleRepository } from "./repository.ts";
import { scheduleInput, toScheduleResponse, toSlotsToSave } from "./response.ts";

// What this module needs from the others, passed in by app.ts.
export type Accounts = {
  findAccount: (firebaseUid: string) => Promise<{ id: string; role: AccountRole } | null>;
};

export type Tournaments = {
  find: (tournamentId: string) => Promise<{
    organizerId: string;
    courts: number | null;
    startsAt: Date | null;
    endsAt: Date | null;
    divisions: { id: string; name: string }[];
  } | null>;
};

export type Setups = {
  byDivision: (
    divisionIds: string[],
  ) => Promise<
    (DivisionSetup & { teams: { id: string; name: string }[]; poolFormat: PoolFormat })[]
  >;
};

type Deps = {
  schedules: ScheduleRepository;
  accounts: Accounts;
  tournaments: Tournaments;
  setups: Setups;
};

export type GenerateInput = {
  teamReferees: boolean;
  maxMatchesPerDay: number | null;
  days: LocalDay[];
};

const httpError = (statusCode: number, message: string) =>
  Object.assign(new Error(message), { statusCode });

const daysMessages: Record<DaysProblem, string> = {
  noDays: "Add at least one day.",
  tooManyDays: "A schedule can have up to 7 days.",
  invalidTime: "One of the days has a time that doesn't exist.",
  endBeforeStart: "Each day must end after it starts.",
  overlap: "Two days overlap.",
};

const DEFAULT_OPTIONS = { teamReferees: true, maxMatchesPerDay: 3 };

export const createScheduleService = ({ schedules, accounts, tournaments, setups }: Deps) => {
  // The caller's own tournament. Anyone else's is "not found", so nobody learns
  // what exists. The route already checked the caller may organize tournaments.
  const ownTournament = async (firebaseUid: string, tournamentId: string) => {
    const account = await accounts.findAccount(firebaseUid);
    const tournament = await tournaments.find(tournamentId);
    if (!account || !tournament || tournament.organizerId !== account.id)
      throw httpError(404, "Tournament not found.");
    return tournament;
  };

  // The ready divisions' matches. Divisions without pools are left out.
  const load = async (firebaseUid: string, tournamentId: string) => {
    const tournament = await ownTournament(firebaseUid, tournamentId);
    const divisionSetups = await setups.byDivision(tournament.divisions.map(({ id }) => id));
    const matches = divisionMatches(divisionSetups.filter(schedulable));
    return { tournament, divisionSetups, matches };
  };

  // Everything the Schedule tab shows: the inputs, the options (saved or the
  // defaults) and the draft with its problems.
  const get = async (firebaseUid: string, tournamentId: string) => {
    const { tournament, divisionSetups, matches } = await load(firebaseUid, tournamentId);
    const draft = await schedules.findDraft(tournamentId);
    const options = draft
      ? {
          teamReferees: draft.teamReferees,
          maxMatchesPerDay: draft.maxMatchesPerDay,
          days: draft.days.map(toLocalDay),
        }
      : { ...DEFAULT_OPTIONS, days: defaultDays(tournament.startsAt, tournament.endsAt) };

    return toScheduleResponse(tournament, divisionSetups, matches, draft, options);
  };

  // Generate: places every match of the ready divisions and saves the result as
  // the draft, replacing the previous draft. Players never see a draft.
  const generate = async (firebaseUid: string, tournamentId: string, input: GenerateInput) => {
    const { tournament, matches } = await load(firebaseUid, tournamentId);
    if (!tournament.courts)
      throw httpError(409, "Set the number of courts in the tournament's details first.");
    if (matches.length === 0)
      throw httpError(409, "Save the pools of a division and assign its teams first.");
    const days = parseDays(input.days);
    if (typeof days === "string") throw httpError(400, daysMessages[days]);

    const options = {
      teamReferees: input.teamReferees,
      maxMatchesPerDay: input.maxMatchesPerDay,
    };
    const result = generateSchedule(scheduleInput(tournament.courts, days, options, matches));
    await schedules.replaceDraft(tournamentId, options, days, toSlotsToSave(result, matches));
    return get(firebaseUid, tournamentId);
  };

  return { get, generate };
};
