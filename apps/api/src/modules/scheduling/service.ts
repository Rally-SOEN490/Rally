// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { PoolFormat } from "../../../../shared/game-setup.ts";
import type { AccountRole } from "../../permissions.ts";
import { defaultDays, parseDays, toLocalDay, type DaysProblem, type LocalDay } from "./days.ts";
import { generateSchedule, type ScheduleSlot } from "./generate.ts";
import { divisionMatches, schedulable, type DivisionMatch, type DivisionSetup } from "./matches.ts";
import type { ScheduleRepository } from "./repository.ts";
import {
  applyChange,
  newProblems,
  type ChangeRefusal,
  type DraftSlot,
  type ScheduleChange,
} from "./edit.ts";
import {
  draftProblems,
  scheduleInput,
  toMatch,
  toProblemResponse,
  toScheduleResponse,
  toSlotsToSave,
} from "./response.ts";
import { fromMontrealTime } from "../tournaments/montreal-time.ts";

// What this module needs from the others, passed in by app.ts.
export type Accounts = {
  findAccount: (firebaseUid: string) => Promise<{ id: string; role: AccountRole } | null>;
};

export type Tournaments = {
  find: (tournamentId: string) => Promise<{
    organizerId: string;
    published: boolean;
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

// A change as the app sends it: times are Montreal times.
export type ChangeInput = {
  preview: boolean;
  change:
    | { kind: "MOVE"; matchKey: string; court: number; startsAt: string }
    | Exclude<ScheduleChange, { kind: "MOVE" }>;
};

// The change with its time as a moment, or null if the time doesn't exist.
const toChange = (change: ChangeInput["change"]): ScheduleChange | null => {
  if (change.kind !== "MOVE") return change;
  const startsAt = fromMontrealTime(change.startsAt);
  return startsAt && { ...change, startsAt };
};

const refusals: Record<ChangeRefusal, [number, string]> = {
  unknownMatch: [404, "This match isn't in the schedule. Reload and try again."],
  noSuchCourt: [400, "That court doesn't exist."],
  locked: [409, "This match is locked. Unlock it to change it."],
  notPlaced: [409, "This match isn't on the grid. Place it first."],
  sameMatch: [400, "Pick another match to swap with."],
};

const changed = (before: DraftSlot[], after: DraftSlot[]) =>
  after.filter((slot, index) => JSON.stringify(slot) !== JSON.stringify(before[index]));

// Publishing (RALLY-217). Warnings need the organizer's say-so.
export type PublishInput = { acknowledgeWarnings: boolean };

type ScheduleView = Pick<ReturnType<typeof toScheduleResponse>, "schedule">;

// Why the draft can't be published yet, or null. Errors and matches off the
// grid block it; warnings only need acknowledging.
export const publishBlocker = (view: ScheduleView, acknowledgeWarnings: boolean) => {
  const draft = view.schedule;
  if (!draft) return "Generate a schedule first.";
  if (draft.outOfDate) return "The pools or playoffs changed since Generate. Generate again first.";
  const off = draft.matches.filter((match) => match.startsAt === null).length;
  if (off > 0) return `${off} ${off === 1 ? "match isn't" : "matches aren't"} on the grid yet.`;
  if (draft.problems.some((problem) => problem.severity === "ERROR"))
    return "Fix the schedule's errors before publishing.";
  if (!acknowledgeWarnings && draft.problems.length > 0)
    return "Check the warnings, then publish anyway.";
  return null;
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

// The draft's locked matches that are still in the Game set up, for Generate.
const lockedSlots = (slots: DraftSlot[], matches: DivisionMatch[]): ScheduleSlot[] => {
  const known = new Set(matches.map((match) => match.id));
  return slots.flatMap((slot) =>
    slot.locked && slot.court !== null && slot.startsAt && slot.endsAt && known.has(slot.matchKey)
      ? [
          {
            matchId: slot.matchKey,
            court: slot.court,
            startsAt: slot.startsAt,
            endsAt: slot.endsAt,
            refereeTeamId: slot.refereeTeamId,
          },
        ]
      : [],
  );
};

// The caller's own tournament and its ready divisions' matches. Anyone else's
// tournament is "not found", so nobody learns what exists. The route already
// checked the caller may organize tournaments.
const createLoader =
  (accounts: Accounts, tournaments: Tournaments, setups: Setups) =>
  async (firebaseUid: string, tournamentId: string) => {
    const account = await accounts.findAccount(firebaseUid);
    const tournament = await tournaments.find(tournamentId);
    if (!account || !tournament || tournament.organizerId !== account.id)
      throw httpError(404, "Tournament not found.");
    const divisionSetups = await setups.byDivision(tournament.divisions.map(({ id }) => id));
    const matches = divisionMatches(divisionSetups.filter(schedulable));
    return { tournament, divisionSetups, matches };
  };

type Load = ReturnType<typeof createLoader>;

// One change to the draft (RALLY-216): the problems it brings, and, unless
// it's a preview, the saved draft. A change that breaks a rule is saved;
// its errors block publishing.
const createChange =
  (
    schedules: ScheduleRepository,
    load: Load,
    get: (firebaseUid: string, tournamentId: string) => Promise<object>,
  ) =>
  async (firebaseUid: string, tournamentId: string, input: ChangeInput) => {
    const { tournament, matches } = await load(firebaseUid, tournamentId);
    const draft = await schedules.findDraft(tournamentId);
    if (!draft) throw httpError(404, "Generate a schedule first.");
    if (!tournament.courts)
      throw httpError(409, "Set the number of courts in the tournament's details first.");
    const scheduleChange = toChange(input.change);
    if (!scheduleChange) throw httpError(400, "That time doesn't exist.");
    const minutes = new Map(matches.map((match) => [match.id, match.minutes]));
    const slots = applyChange(draft.slots, scheduleChange, {
      courts: tournament.courts,
      minutesOf: (key) => minutes.get(key),
    });
    if (typeof slots === "string") throw httpError(...refusals[slots]);

    const problems = newProblems(
      draftProblems(tournament.courts, draft, draft.slots, matches),
      draftProblems(tournament.courts, draft, slots, matches),
    ).map(toProblemResponse);
    if (input.preview) return { newProblems: problems };
    await schedules.updateDraftSlots(draft.id, changed(draft.slots, slots));
    return { ...(await get(firebaseUid, tournamentId)), newProblems: problems };
  };

// Everything the Schedule tab shows: the inputs, the options (saved or the
// defaults) and the draft with its problems.
const createGet =
  (schedules: ScheduleRepository, load: Load) =>
  async (firebaseUid: string, tournamentId: string) => {
    const { tournament, divisionSetups, matches } = await load(firebaseUid, tournamentId);
    const draft = await schedules.findDraft(tournamentId);
    const options = draft
      ? {
          teamReferees: draft.teamReferees,
          maxMatchesPerDay: draft.maxMatchesPerDay,
          days: draft.days.map(toLocalDay),
        }
      : { ...DEFAULT_OPTIONS, days: defaultDays(tournament.startsAt, tournament.endsAt) };

    const published = await schedules.findPublished(tournamentId);
    return {
      ...toScheduleResponse(tournament, divisionSetups, matches, draft, options),
      // What players see (RALLY-217), and whether the draft has changed since.
      published: published && {
        version: published.version,
        publishedAt: published.publishedAt!.toISOString(),
        upToDate: !!draft && draft.editedAt <= published.editedAt,
      },
    };
  };

// Publish (RALLY-217): players see this copy; publishing again replaces it.
const createPublish =
  (schedules: ScheduleRepository, get: ReturnType<typeof createGet>) =>
  async (firebaseUid: string, tournamentId: string, input: PublishInput) => {
    const view = await get(firebaseUid, tournamentId);
    const blocker = publishBlocker(view, input.acknowledgeWarnings);
    if (blocker) throw httpError(view.schedule ? 409 : 404, blocker);
    await schedules.publishDraft(tournamentId);
    return get(firebaseUid, tournamentId);
  };

// What players see (RALLY-217): the published copy, never the draft. Any
// signed-in user, for a published tournament; the player screens are RALLY-90.
export const createPublishedSchedule =
  ({ schedules, tournaments, setups }: Omit<Deps, "accounts">) =>
  async (tournamentId: string) => {
    const tournament = await tournaments.find(tournamentId);
    const published = tournament?.published && (await schedules.findPublished(tournamentId));
    if (!tournament || !published) throw httpError(404, "This tournament has no schedule yet.");
    const divisionSetups = await setups.byDivision(tournament.divisions.map(({ id }) => id));
    const matches = divisionMatches(divisionSetups.filter(schedulable));
    const byKey = new Map(matches.map((match) => [match.id, match]));
    return {
      version: published.version,
      publishedAt: published.publishedAt!.toISOString(),
      courts: tournament.courts,
      days: published.days.map(toLocalDay),
      divisions: tournament.divisions,
      teams: divisionSetups.flatMap((setup) =>
        setup.teams.map((team) => ({ ...team, divisionId: setup.id })),
      ),
      matches: published.slots.flatMap((slot) => {
        const match = byKey.get(slot.matchKey);
        return match && slot.startsAt ? [toMatch(slot, match)] : [];
      }),
    };
  };

export const createScheduleService = ({ schedules, accounts, tournaments, setups }: Deps) => {
  const load = createLoader(accounts, tournaments, setups);

  const get = createGet(schedules, load);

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
    // Locked matches of the current draft keep their place (RALLY-306).
    const fixed = lockedSlots((await schedules.findDraft(tournamentId))?.slots ?? [], matches);
    const result = generateSchedule({
      ...scheduleInput(tournament.courts, days, options, matches),
      fixed,
    });
    const locked = new Set(fixed.map((slot) => slot.matchId));
    await schedules.replaceDraft(
      tournamentId,
      options,
      days,
      toSlotsToSave(result, matches, locked),
    );
    return get(firebaseUid, tournamentId);
  };

  const change = createChange(schedules, load, get);

  const publish = createPublish(schedules, get);

  return { get, generate, change, publish };
};
