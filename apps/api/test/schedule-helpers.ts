// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { expect } from "vitest";
import {
  call,
  cup,
  pool,
  saveAssignment,
  savePlayoffs,
  savePools,
  teamIds,
} from "./game-setup-helpers.ts";

// What the schedule tests share (RALLY-83, RALLY-216): calls to the schedule
// routes, and Co-ed B's teams set up like the mockups. Importing it also sets
// up Game set up's data before every test (game-setup-helpers.ts).

export type Match = {
  key: string;
  phase: "POOL" | "PLAYOFF";
  code: string | null;
  teamIds: string[];
  placeholders: [string, string] | null;
  court: number | null;
  startsAt: string | null;
  refereeTeamId: string | null;
  unscheduledReason: string | null;
};

export const scheduleUrl = (tournamentId = cup, path = "") =>
  `/tournaments/${tournamentId}/schedule${path}`;
export const getSchedule = (uid: string | null = "Verdun Volley", tournamentId = cup) =>
  call("GET", uid, scheduleUrl(tournamentId));
export const generate = (payload: object, uid = "Verdun Volley", tournamentId = cup) =>
  call("POST", uid, scheduleUrl(tournamentId, "/generate"), payload);

// The mockup's weekend: Sat 9:00–18:00 and Sun 9:00–14:00.
export const weekend = [
  { startsAt: "2027-11-15T09:00", endsAt: "2027-11-15T18:00" },
  { startsAt: "2027-11-16T09:00", endsAt: "2027-11-16T14:00" },
];
export const options = { teamReferees: true, maxMatchesPerDay: 3, days: weekend };

// Co-ed B's 12 teams in 4 pools of 3, the top 8 to a Gold bracket with a 3rd place game.
export const fourPoolsOfThree = async () => {
  const saved = await savePools({
    format: "NORMAL",
    pools: ["A", "B", "C", "D"].map((letter) => pool(`Pool ${letter}`, 3)),
  });
  expect(saved.statusCode).toBe(200);
  const poolIds = saved.json().pools.pools.map((p: { id: string }) => p.id) as string[];
  const assigned = await saveAssignment(
    poolIds.map((poolId, i) => ({ poolId, teamIds: teamIds.slice(3 * i, 3 * i + 3) })),
  );
  expect(assigned.statusCode).toBe(200);
  const playoffs = await savePlayoffs({ name: "Gold bracket", teamCount: 8, thirdPlaceGame: true });
  expect(playoffs.statusCode).toBe(200);
};

export const change = (payload: object, uid = "Verdun Volley", tournamentId = cup) =>
  call("POST", uid, scheduleUrl(tournamentId, "/changes"), payload);
