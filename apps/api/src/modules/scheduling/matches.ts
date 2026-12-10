// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// The matches the schedule places (RALLY-83): every pool's round robin, then the
// playoff bracket. Pure code: the same Game set up always gives the same matches,
// with the same ids, so a saved schedule finds its matches again.
//
// Matches aren't stored yet (RALLY-80 will store a pool's matches), so a match's
// id is its key: "pool:<team>:<team>" for a pool match (two teams meet once in a
// pool) and "<division>:QF1" for a playoff match.

import {
  ROUND_CODES,
  bracketPreview,
  matchMinutes,
  roundRobin,
  type MatchFormat,
  type RoundKind,
} from "../../../../shared/game-setup.ts";
import type { ScheduleMatch } from "./generate.ts";

export type DivisionSetup = {
  id: string;
  pools: { id: string; name: string; format: MatchFormat; teamIds: string[] }[];
  playoff: {
    name: string;
    teamCount: number;
    thirdPlaceGame: boolean;
    rounds: Record<RoundKind, MatchFormat>;
  } | null;
};

// A match as the schedule shows it. Pool matches have a pool; playoff matches
// have a code (QF1, SF2, F, 3RD) and the placeholders of their teams, like
// "A1" and "B2" (1st of pool A, 2nd of pool B) or "W QF1" and "L SF2".
export type DivisionMatch = ScheduleMatch & {
  poolId: string | null;
  code: string | null;
  placeholders: [string, string] | null;
};

export const THIRD_PLACE_CODE = "3RD";

// Why a division can't be scheduled yet: its pools aren't saved with every team
// assigned, or they're cross-pools, whose matches aren't built yet (RALLY-213).
export const notReadyReason = (division: { pools: unknown[]; poolFormat?: string }) =>
  division.pools.length === 0
    ? ("POOLS_NOT_SET" as const)
    : division.poolFormat === "CROSS_POOL"
      ? ("CROSS_POOL" as const)
      : null;

export const schedulable = (division: { pools: unknown[]; poolFormat?: string }) =>
  notReadyReason(division) === null;

const poolMatches = (division: DivisionSetup): DivisionMatch[] =>
  division.pools.flatMap((pool) =>
    roundRobin(pool.teamIds).flatMap((pairs, round) =>
      pairs.map(([home, away]) => ({
        id: `pool:${home}:${away}`,
        divisionId: division.id,
        phase: "POOL" as const,
        teamIds: [home, away],
        after: [],
        minutes: matchMinutes(pool.format),
        round,
        poolId: pool.id,
        code: null,
        placeholders: null,
      })),
    ),
  );

const playoffMatches = (division: DivisionSetup): DivisionMatch[] => {
  const { playoff } = division;
  if (!playoff) return [];
  const sizes = division.pools.map((pool) => pool.teamIds.length);
  const id = (code: string) => `${division.id}:${code}`;
  const columns = bracketPreview(sizes, playoff.teamCount, playoff.thirdPlaceGame);
  return columns.flatMap((column, round): DivisionMatch[] => {
    const previous = round > 0 ? ROUND_CODES[columns[round - 1].kind] : null;
    const playoffMatch = (
      code: string,
      teams: { top: string | null; bottom: string | null },
      after: string[],
    ): DivisionMatch => ({
      id: id(code),
      divisionId: division.id,
      phase: "PLAYOFF",
      teamIds: [],
      after: after.map(id),
      minutes: matchMinutes(playoff.rounds[column.kind]),
      round,
      poolId: null,
      code,
      placeholders: [teams.top ?? "?", teams.bottom ?? "?"],
    });
    const single = column.matches.length === 1;
    const matches = column.matches.map((teams, i) =>
      playoffMatch(
        single ? ROUND_CODES[column.kind] : `${ROUND_CODES[column.kind]}${i + 1}`,
        teams,
        previous ? [`${previous}${2 * i + 1}`, `${previous}${2 * i + 2}`] : [],
      ),
    );
    if (column.thirdPlace && previous)
      matches.push(
        playoffMatch(THIRD_PLACE_CODE, column.thirdPlace, [`${previous}1`, `${previous}2`]),
      );
    return matches;
  });
};

// Every match of these divisions: pools first, then each bracket by round.
export const divisionMatches = (divisions: DivisionSetup[]): DivisionMatch[] =>
  divisions.flatMap((division) => [...poolMatches(division), ...playoffMatches(division)]);
