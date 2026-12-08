// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// Sample data for the Game set up tests: CKVC Holiday 4s, whose "4v4 Co-ed C /
// C+" division has 12 teams.

import { DEFAULT_POOL_FORMAT, DEFAULT_ROUND_FORMATS, type GameSetup } from "@/lib/game-setup";
import type { BrowseDivision, OrganizerPage } from "@/lib/tournaments";

export const division = (overrides: Partial<BrowseDivision>): BrowseDivision => ({
  id: "d1",
  name: "4v4 Co-ed C / C+",
  format: "4v4",
  type: "coed",
  levels: ["C", "C+"],
  maxTeams: 12,
  priceCents: 10000,
  registeredTeams: 12,
  ...overrides,
});

export const tournament: OrganizerPage = {
  id: "t1",
  status: "PUBLISHED",
  name: "CKVC Holiday 4s",
  location: "Collège de Maisonneuve",
  courts: 3,
  description: null,
  startsAt: "2027-11-29T12:00",
  endsAt: "2027-11-29T18:00",
  registrationOpensAt: "2027-11-01T12:00",
  registrationClosesAt: "2027-11-15T23:59",
  publishedAt: "2027-10-01T12:00:00.000Z",
  registeredTeams: 13,
  organizerName: "Hoang",
  divisions: [
    division({}),
    division({ id: "d2", name: "4v4 Women's B", levels: ["B"], maxTeams: 8, registeredTeams: 1 }),
  ],
  isOrganizer: true,
  signUps: "CLOSED",
  myTeam: null,
  myJoinRequests: [],
};

export const oneDivision: OrganizerPage = { ...tournament, divisions: [division({})] };

export const TEAM_NAMES = [
  "Sunbirds",
  "Net Profits",
  "Block Party",
  "Dig Deep",
  "Ace Ventura",
  "Side Out",
  "Spike Lee",
  "Set to Kill",
  "Free Ballers",
  "Kill Bill",
  "Bump Set Spike",
  "Dinkers",
];

const teams = (count: number) =>
  TEAM_NAMES.slice(0, count).map((name, index) => ({ id: `team${index + 1}`, name }));

// Nothing saved yet: the API's defaults.
export const emptySetup = (registeredTeams = 12, name = "4v4 Co-ed C / C+"): GameSetup => ({
  division: { id: "d1", name, registeredTeams },
  teams: teams(registeredTeams),
  pools: {
    saved: false,
    format: "NORMAL",
    pools: [
      { name: "Pool A", teamCount: Math.max(2, registeredTeams), matchFormat: DEFAULT_POOL_FORMAT },
    ],
  },
  assignment: null,
  playoffs: {
    saved: false,
    name: "Gold bracket",
    teamCount: registeredTeams >= 8 ? 8 : registeredTeams >= 4 ? 4 : 2,
    thirdPlaceGame: registeredTeams >= 4,
    rounds: DEFAULT_ROUND_FORMATS,
  },
});

// Two saved pools of 6, with teams 1–6 in Pool A and 7–12 in Pool B.
export const twoPools = (assigned = true, complete = true): GameSetup => ({
  ...emptySetup(),
  pools: {
    saved: true,
    format: "NORMAL",
    pools: [
      { id: "pA", name: "Pool A", teamCount: 6, matchFormat: DEFAULT_POOL_FORMAT },
      { id: "pB", name: "Pool B", teamCount: 6, matchFormat: DEFAULT_POOL_FORMAT },
    ],
  },
  assignment: assigned
    ? {
        complete,
        pools: [
          { poolId: "pA", teamIds: teams(6).map(({ id }) => id) },
          {
            poolId: "pB",
            teamIds: teams(12)
              .slice(6)
              .map(({ id }) => id),
          },
        ],
      }
    : null,
});
