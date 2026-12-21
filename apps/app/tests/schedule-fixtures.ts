// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// Sample schedules for the Schedule tab tests (RALLY-83): CKVC Holiday 4s's
// "4v4 Co-ed C / C+" in 4 pools of 3 and a Gold bracket of 8 with a 3rd place
// game, on 3 courts over the mockups' weekend.

import type { Schedule, ScheduledMatch } from "@/lib/schedule";
import { TEAM_NAMES } from "./game-setup-fixtures";

const team = (n: number) => `team${n}`;

const match = (overrides: Partial<ScheduledMatch>): ScheduledMatch => ({
  key: "k",
  divisionId: "d1",
  phase: "POOL",
  poolId: "pA",
  code: null,
  round: 0,
  teamIds: [],
  placeholders: null,
  court: 1,
  startsAt: "2027-11-15T09:00",
  endsAt: "2027-11-15T09:50",
  refereeTeamId: null,
  locked: false,
  unscheduledReason: null,
  ...overrides,
});

const playoff = (
  code: string,
  court: number,
  startsAt: string,
  endsAt: string,
  teams: [string, string],
) =>
  match({
    key: `d1:${code}`,
    phase: "PLAYOFF",
    poolId: null,
    code,
    court,
    startsAt,
    endsAt,
    placeholders: teams,
  });

export const proposedMatches: ScheduledMatch[] = [
  // Net Profits vs Block Party, refereed by Sunbirds (Pool A).
  match({ key: "pool:team2:team3", teamIds: [team(2), team(3)], refereeTeamId: team(1) }),
  match({
    key: "pool:team8:team9",
    poolId: "pB",
    court: 2,
    teamIds: [team(8), team(9)],
    refereeTeamId: team(7),
  }),
  // Another division's match on court 3.
  match({ key: "pool:x1:x2", divisionId: "d2", poolId: "pW", court: 3 }),
  playoff("QF1", 1, "2027-11-15T12:20", "2027-11-15T13:30", ["A1", "D2"]),
  playoff("SF1", 1, "2027-11-16T09:00", "2027-11-16T10:10", ["W QF1", "W QF2"]),
  playoff("F", 2, "2027-11-16T10:10", "2027-11-16T11:20", ["W SF1", "W SF2"]),
];

export const notGenerated = (): Schedule => ({
  courts: 3,
  options: {
    teamReferees: true,
    maxMatchesPerDay: 3,
    days: [
      { startsAt: "2027-11-15T09:00", endsAt: "2027-11-15T18:00" },
      { startsAt: "2027-11-16T09:00", endsAt: "2027-11-16T14:00" },
    ],
  },
  divisions: [
    {
      id: "d1",
      name: "4v4 Co-ed C / C+",
      ready: true,
      notReadyReason: null,
      pools: ["A", "B", "C", "D"].map((letter) => ({
        id: `p${letter}`,
        name: `Pool ${letter}`,
        teamCount: 3,
        minutes: 50,
      })),
      playoff: {
        name: "Gold bracket",
        teamCount: 8,
        thirdPlaceGame: true,
        rounds: [
          { kind: "QUARTERFINAL", games: 4, minutes: 70 },
          { kind: "SEMIFINAL", games: 2, minutes: 70 },
          { kind: "FINAL", games: 2, minutes: 70 },
        ],
      },
      poolMatches: 12,
      playoffMatches: 8,
    },
    {
      id: "d2",
      name: "4v4 Women's B",
      ready: false,
      notReadyReason: "POOLS_NOT_SET",
      pools: [],
      playoff: null,
      poolMatches: 0,
      playoffMatches: 0,
    },
  ],
  teams: TEAM_NAMES.map((name, index) => ({ id: team(index + 1), name, divisionId: "d1" })),
  schedule: null,
  published: null,
});

export const generated = (
  overrides: Partial<NonNullable<Schedule["schedule"]>> = {},
): Schedule => ({
  ...notGenerated(),
  schedule: {
    status: "DRAFT",
    generatedAt: "2027-11-01T12:00:00.000Z",
    outOfDate: false,
    matches: proposedMatches,
    problems: [],
    ...overrides,
  },
});
