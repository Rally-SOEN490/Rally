// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// The schedule's answers, and the rows Generate saves (RALLY-83). Pure code.

import { matchMinutes, playoffRounds } from "../../../../shared/game-setup.ts";
import { toMontrealTime } from "../tournaments/montreal-time.ts";
import { scheduleProblems } from "./check.ts";
import type { LocalDay } from "./days.ts";
import type { ScheduleInput, ScheduleResult, ScheduleSlot } from "./generate.ts";
import { notReadyReason, schedulable, type DivisionMatch, type DivisionSetup } from "./matches.ts";
import type { SlotToSave } from "./repository.ts";
import type { Tournaments } from "./service.ts";

type Tournament = NonNullable<Awaited<ReturnType<Tournaments["find"]>>>;
type Setup = DivisionSetup & { teams: { id: string; name: string }[]; poolFormat?: string };
type Draft = {
  status: string;
  teamReferees: boolean;
  maxMatchesPerDay: number | null;
  generatedAt: Date;
  days: { startsAt: Date; endsAt: Date }[];
  slots: {
    matchKey: string;
    court: number | null;
    startsAt: Date | null;
    endsAt: Date | null;
    refereeTeamId: string | null;
    locked: boolean;
    unscheduledReason: string | null;
  }[];
};
type Options = { teamReferees: boolean; maxMatchesPerDay: number | null; days: LocalDay[] };

const local = (moment: Date | null) => (moment ? toMontrealTime(moment) : null);

// Each division as the Schedule tab lists it under "What will be scheduled".
const toDivisionSummary = (
  division: { id: string; name: string },
  setup: DivisionSetup,
  matches: DivisionMatch[],
) => ({
  id: division.id,
  name: division.name,
  ready: schedulable(setup),
  notReadyReason: notReadyReason(setup),
  pools: setup.pools.map((pool) => ({
    id: pool.id,
    name: pool.name,
    teamCount: pool.teamIds.length,
    minutes: matchMinutes(pool.format),
  })),
  playoff: setup.playoff && {
    name: setup.playoff.name,
    teamCount: setup.playoff.teamCount,
    thirdPlaceGame: setup.playoff.thirdPlaceGame,
    rounds: playoffRounds(setup.playoff.teamCount, setup.playoff.thirdPlaceGame).map(
      ({ kind, games }) => ({ kind, games, minutes: matchMinutes(setup.playoff!.rounds[kind]) }),
    ),
  },
  poolMatches: matches.filter((m) => m.divisionId === division.id && m.phase === "POOL").length,
  playoffMatches: matches.filter((m) => m.divisionId === division.id && m.phase === "PLAYOFF")
    .length,
});

// The generator's input. Minimum rest is RALLY-84 (Release 3): none for now.
export const scheduleInput = (
  courts: number,
  days: ScheduleInput["days"],
  options: { teamReferees: boolean; maxMatchesPerDay: number | null },
  matches: DivisionMatch[],
): ScheduleInput => ({
  days,
  courts,
  minRestMinutes: 0,
  maxMatchesPerDay: options.maxMatchesPerDay ?? undefined,
  referees: options.teamReferees ? "TEAMS" : "DEDICATED",
  matches,
});

type Slot = Draft["slots"][number];

// The rule checker's problems with the placed matches.
const problemsOf = (
  courts: number | null,
  draft: Draft,
  matches: DivisionMatch[],
  byKey: Map<string, DivisionMatch>,
) => {
  if (!courts) return [];
  const placed: ScheduleSlot[] = draft.slots.flatMap((slot) =>
    slot.court !== null && slot.startsAt && slot.endsAt && byKey.has(slot.matchKey)
      ? [
          {
            ...slot,
            matchId: slot.matchKey,
            court: slot.court,
            startsAt: slot.startsAt,
            endsAt: slot.endsAt,
          },
        ]
      : [],
  );
  return scheduleProblems(scheduleInput(courts, draft.days, draft, matches), placed).map(
    ({ severity, matchIds, message }) => ({ severity, matchKeys: matchIds, message }),
  );
};

const toMatch = (slot: Slot, match: DivisionMatch) => ({
  key: slot.matchKey,
  divisionId: match.divisionId,
  phase: match.phase,
  poolId: match.poolId,
  code: match.code,
  round: match.round,
  teamIds: match.teamIds,
  placeholders: match.placeholders,
  court: slot.court,
  startsAt: local(slot.startsAt),
  endsAt: local(slot.endsAt),
  refereeTeamId: slot.refereeTeamId,
  locked: slot.locked,
  unscheduledReason: slot.unscheduledReason,
});

const toDraftResponse = (courts: number | null, draft: Draft, matches: DivisionMatch[]) => {
  const byKey = new Map(matches.map((match) => [match.id, match]));
  return {
    status: draft.status,
    generatedAt: draft.generatedAt.toISOString(),
    // The Game set up changed since Generate: matches were added or removed.
    outOfDate:
      draft.slots.length !== matches.length ||
      draft.slots.some((slot) => !byKey.has(slot.matchKey)),
    matches: draft.slots.flatMap((slot) => {
      const match = byKey.get(slot.matchKey);
      return match ? [toMatch(slot, match)] : [];
    }),
    problems: problemsOf(courts, draft, matches, byKey),
  };
};

// Everything the Schedule tab shows: the inputs, the options (saved or the
// defaults) and the draft with its problems.
export const toScheduleResponse = (
  tournament: Tournament,
  divisionSetups: Setup[],
  matches: DivisionMatch[],
  draft: Draft | null,
  options: Options,
) => ({
  courts: tournament.courts,
  options,
  divisions: tournament.divisions.map((division) =>
    toDivisionSummary(
      division,
      divisionSetups.find((setup) => setup.id === division.id)!,
      matches,
    ),
  ),
  teams: divisionSetups.flatMap((setup) =>
    setup.teams.map((team) => ({ ...team, divisionId: setup.id })),
  ),
  schedule: draft && toDraftResponse(tournament.courts, draft, matches),
});

// Generate's result as rows: placed matches, then the ones that didn't fit.
export const toSlotsToSave = (result: ScheduleResult, matches: DivisionMatch[]): SlotToSave[] => {
  const divisionOf = new Map(matches.map((match) => [match.id, match.divisionId]));
  return [
    ...result.slots.map((slot) => ({
      matchKey: slot.matchId,
      divisionId: divisionOf.get(slot.matchId)!,
      court: slot.court,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      refereeTeamId: slot.refereeTeamId,
      unscheduledReason: null,
    })),
    ...result.unscheduled.map(({ matchId, reason }) => ({
      matchKey: matchId,
      divisionId: divisionOf.get(matchId)!,
      court: null,
      startsAt: null,
      endsAt: null,
      refereeTeamId: null,
      unscheduledReason: reason,
    })),
  ];
};
