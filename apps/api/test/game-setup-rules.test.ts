// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// The shared Game set up rules (apps/shared/game-setup.ts), which the API and
// the app both use.

import { describe, expect, test } from "vitest";
import {
  DEFAULT_POOL_FORMAT,
  DEFAULT_ROUND_FORMATS,
  assignmentProblem,
  bracketOrder,
  bracketPreview,
  changeMatchFormat,
  defaultPlayoffTeamCount,
  defaultPoolName,
  estimatedSetMinutes,
  formatSummary,
  isDefaultPoolName,
  playoffRounds,
  poolLetter,
  poolSpots,
  poolsChangeAssignment,
  roundFromSlug,
  seedLabels,
  snakeDistribute,
  toggleCap,
  validateMatchFormat,
  validatePlayoff,
  validatePools,
} from "../../shared/game-setup.ts";

const teams = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

describe("snakeDistribute", () => {
  test("12 teams into two pools of 6", () => {
    expect(snakeDistribute(teams(12), [6, 6])).toEqual([
      [1, 4, 5, 8, 9, 12],
      [2, 3, 6, 7, 10, 11],
    ]);
  });

  test("pools of different sizes skip the full one", () => {
    expect(snakeDistribute(teams(11), [5, 6])).toEqual([
      [1, 4, 5, 8, 9],
      [2, 3, 6, 7, 10, 11],
    ]);
  });

  test("three pools of 4", () => {
    expect(snakeDistribute(teams(12), [4, 4, 4])).toEqual([
      [1, 6, 7, 12],
      [2, 5, 8, 11],
      [3, 4, 9, 10],
    ]);
  });

  test("one pool keeps registration order", () => {
    expect(snakeDistribute(teams(12), [12])).toEqual([teams(12)]);
  });

  test("stops when the teams run out or the pools are full", () => {
    expect(snakeDistribute(teams(3), [2, 2])).toEqual([[1], [2, 3]]);
    expect(snakeDistribute(teams(5), [2, 2])).toEqual([
      [1, 4],
      [2, 3],
    ]);
  });
});

describe("seedLabels", () => {
  test("one pool", () => {
    expect(seedLabels([6], 4)).toEqual(["A1", "A2", "A3", "A4"]);
  });

  test("two pools, rank by rank", () => {
    expect(seedLabels([6, 6], 8)).toEqual(["A1", "B1", "A2", "B2", "A3", "B3", "A4", "B4"]);
  });

  test("three pools of different sizes skip ranks a pool doesn't have", () => {
    expect(seedLabels([3, 2, 3], 8)).toEqual(["A1", "B1", "C1", "A2", "B2", "C2", "A3", "C3"]);
  });

  test("never more labels than ranks", () => {
    expect(seedLabels([2, 2], 8)).toEqual(["A1", "B1", "A2", "B2"]);
  });
});

describe("bracketOrder", () => {
  test.each([
    [2, [1, 2]],
    [4, [1, 4, 2, 3]],
    [8, [1, 8, 4, 5, 2, 7, 3, 6]],
    [16, [1, 16, 8, 9, 4, 13, 5, 12, 2, 15, 7, 10, 3, 14, 6, 11]],
  ])("%i teams", (n, order) => {
    expect(bracketOrder(n)).toEqual(order);
  });
});

describe("playoffRounds", () => {
  test("8 teams with a third place game", () => {
    expect(playoffRounds(8, true)).toEqual([
      { kind: "QUARTERFINAL", games: 4 },
      { kind: "SEMIFINAL", games: 2 },
      { kind: "FINAL", games: 2 },
    ]);
  });

  test("16 teams without one", () => {
    expect(playoffRounds(16, false)).toEqual([
      { kind: "ROUND_OF_16", games: 8 },
      { kind: "QUARTERFINAL", games: 4 },
      { kind: "SEMIFINAL", games: 2 },
      { kind: "FINAL", games: 1 },
    ]);
  });

  test("2 teams play only the final, even when third place is asked for", () => {
    expect(playoffRounds(2, true)).toEqual([{ kind: "FINAL", games: 1 }]);
  });
});

describe("bracketPreview", () => {
  test("pools [6, 6] and 8 teams match the mock-up", () => {
    expect(bracketPreview([6, 6], 8, true)).toEqual([
      {
        kind: "QUARTERFINAL",
        matches: [
          { top: "A1", bottom: "B4" },
          { top: "B2", bottom: "A3" },
          { top: "B1", bottom: "A4" },
          { top: "A2", bottom: "B3" },
        ],
      },
      {
        kind: "SEMIFINAL",
        matches: [
          { top: "W QF1", bottom: "W QF2" },
          { top: "W QF3", bottom: "W QF4" },
        ],
      },
      {
        kind: "FINAL",
        matches: [{ top: "W SF1", bottom: "W SF2" }],
        thirdPlace: { top: "L SF1", bottom: "L SF2" },
      },
    ]);
  });

  test("2 teams from one pool", () => {
    expect(bracketPreview([6], 2, false)).toEqual([
      { kind: "FINAL", matches: [{ top: "A1", bottom: "A2" }] },
    ]);
  });

  test("seeds the pools can't fill are null", () => {
    const [first] = bracketPreview([2], 4, false);
    expect(first.matches).toEqual([
      { top: "A1", bottom: null },
      { top: "A2", bottom: null },
    ]);
  });
});

describe("match format", () => {
  test("the defaults are valid", () => {
    expect(validateMatchFormat(DEFAULT_POOL_FORMAT)).toEqual([]);
    for (const format of Object.values(DEFAULT_ROUND_FORMATS))
      expect(validateMatchFormat(format)).toEqual([]);
  });

  test("a cap at or below points to win is rejected; no cap is fine", () => {
    expect(validateMatchFormat({ ...DEFAULT_POOL_FORMAT, pointCap: 25 })).toEqual(["pointCap"]);
    expect(validateMatchFormat({ ...DEFAULT_POOL_FORMAT, pointCap: 41 })).toEqual(["pointCap"]);
    expect(validateMatchFormat({ ...DEFAULT_POOL_FORMAT, pointCap: null })).toEqual([]);
  });

  test("checks every range", () => {
    expect(
      validateMatchFormat({
        setsPerMatch: 6,
        pointsToWin: 9,
        pointCap: null,
        timeoutsPerTeam: 4,
        timeoutSeconds: 20,
        changeoverMinutes: 11,
      }),
    ).toEqual([
      "setsPerMatch",
      "pointsToWin",
      "timeoutsPerTeam",
      "changeoverMinutes",
      "timeoutSeconds",
    ]);
    expect(validateMatchFormat({ ...DEFAULT_POOL_FORMAT, timeoutSeconds: 135 })).toEqual([
      "timeoutSeconds",
    ]);
  });

  test("points to win reaching the cap moves the cap up", () => {
    const format = { ...DEFAULT_POOL_FORMAT, pointsToWin: 26, pointCap: 27 };
    expect(changeMatchFormat(format, "pointsToWin", 27).pointCap).toBe(29);
    expect(changeMatchFormat({ ...format, pointCap: 40 }, "pointsToWin", 30).pointCap).toBe(40);
    expect(changeMatchFormat({ ...format, pointCap: null }, "pointsToWin", 30).pointCap).toBeNull();
  });
});

describe("match format helpers", () => {
  test("the Cap switch", () => {
    expect(toggleCap({ ...DEFAULT_POOL_FORMAT, pointsToWin: 21 }, true).pointCap).toBe(23);
    expect(toggleCap(DEFAULT_POOL_FORMAT, false).pointCap).toBeNull();
  });

  test("estimated time per set", () => {
    expect(estimatedSetMinutes(25)).toBe(20);
    expect(estimatedSetMinutes(21)).toBe(17);
  });

  test("summary line", () => {
    expect(formatSummary(DEFAULT_ROUND_FORMATS.QUARTERFINAL)).toBe("Best of 3 · 25 pts · cap 27");
    expect(formatSummary(DEFAULT_POOL_FORMAT)).toBe("2 sets · 25 pts · cap 27");
    expect(formatSummary(DEFAULT_ROUND_FORMATS.FINAL)).toBe("Best of 3 · 25 pts · no cap");
  });
});

describe("pools", () => {
  test("letters and default names", () => {
    expect([0, 1, 25, 26].map(poolLetter)).toEqual(["A", "B", "Z", "AA"]);
    expect(defaultPoolName(2)).toBe("Pool C");
    expect(isDefaultPoolName("Pool C")).toBe(true);
    expect(isDefaultPoolName("Gold pool")).toBe(false);
  });

  test("names must be filled in and unique ignoring case", () => {
    const problems = validatePools(
      "NORMAL",
      [
        { name: "Pool A", teamCount: 6 },
        { name: " pool a ", teamCount: 6 },
        { name: "  ", teamCount: 6 },
        { name: "x".repeat(31), teamCount: 6 },
      ],
      24,
    );
    expect(problems.byPool.map((pool) => pool.name)).toEqual([
      undefined,
      "nameTaken",
      "nameBlank",
      "nameTooLong",
    ]);
  });

  test("team counts and cross-pool", () => {
    expect(validatePools("CROSS_POOL", [{ name: "Pool A", teamCount: 1 }], 12)).toEqual({
      pools: ["crossPoolNeedsTwoPools"],
      byPool: [{ teamCount: "tooFewTeams" }],
    });
    expect(validatePools("NORMAL", [{ name: "Pool A", teamCount: 13 }], 12).byPool).toEqual([
      { teamCount: "tooManyTeams" },
    ]);
    expect(validatePools("NORMAL", [], 12).pools).toEqual(["noPools"]);
  });
});

describe("pool sizes", () => {
  test("spots compared with teams", () => {
    expect(poolSpots([{ teamCount: 6 }, { teamCount: 6 }], 12)).toBe(0);
    expect(poolSpots([{ teamCount: 7 }, { teamCount: 7 }], 12)).toBe(2);
    expect(poolSpots([{ teamCount: 5 }, { teamCount: 5 }], 12)).toBe(-2);
  });

  test("changing sizes, the number of pools or which pools changes the assignment", () => {
    const saved = [
      { id: "a", teamCount: 6 },
      { id: "b", teamCount: 6 },
    ];
    expect(poolsChangeAssignment(saved, saved)).toBe(false);
    expect(
      poolsChangeAssignment(saved, [
        { id: "a", teamCount: 5 },
        { id: "b", teamCount: 7 },
      ]),
    ).toBe(true);
    expect(poolsChangeAssignment(saved, [{ id: "a", teamCount: 12 }])).toBe(true);
    expect(poolsChangeAssignment(saved, [{ id: "a", teamCount: 6 }, { teamCount: 6 }])).toBe(true);
  });
});

describe("assignmentProblem", () => {
  const pools = [
    { id: "p1", teamCount: 2 },
    { id: "p2", teamCount: 2 },
  ];
  const teamIds = ["t1", "t2", "t3", "t4"];
  const entry = (poolId: string, ids: string[]) => ({ poolId, teamIds: ids });

  test("complete", () => {
    expect(
      assignmentProblem(pools, teamIds, [entry("p1", ["t1", "t4"]), entry("p2", ["t2", "t3"])]),
    ).toBeNull();
  });

  test.each([
    ["poolsDontFit", [entry("p1", ["t1", "t2"]), entry("p2", ["t3", "t4"])], ["t1", "t2", "t3"]],
    ["unknownPool", [entry("p1", ["t1", "t2"]), entry("p9", ["t3", "t4"])], teamIds],
    ["poolListedTwice", [entry("p1", ["t1", "t2"]), entry("p1", ["t3", "t4"])], teamIds],
    ["poolMissing", [entry("p1", ["t1", "t2"])], teamIds],
    ["wrongPoolSize", [entry("p1", ["t1"]), entry("p2", ["t2", "t3", "t4"])], teamIds],
    ["unknownTeam", [entry("p1", ["t1", "t2"]), entry("p2", ["t3", "t9"])], teamIds],
    ["teamListedTwice", [entry("p1", ["t1", "t2"]), entry("p2", ["t2", "t3"])], teamIds],
  ] as const)("%s", (problem, assignment, ids) => {
    expect(assignmentProblem(pools, [...ids], [...assignment])).toBe(problem);
  });
});

describe("playoffs", () => {
  test("default team count", () => {
    expect([1, 2, 3, 4, 7, 8, 30].map(defaultPlayoffTeamCount)).toEqual([2, 2, 2, 4, 4, 8, 8]);
  });

  test("validation", () => {
    expect(
      validatePlayoff({ name: "Gold bracket", teamCount: 8, thirdPlaceGame: true }, 12),
    ).toEqual({});
    expect(validatePlayoff({ name: " ", teamCount: 16, thirdPlaceGame: false }, 12)).toEqual({
      name: "nameBlank",
      teamCount: "tooManyTeams",
    });
    expect(validatePlayoff({ name: "Gold", teamCount: 2, thirdPlaceGame: true }, 12)).toEqual({
      thirdPlaceGame: "thirdPlaceNeedsFour",
    });
    expect(validatePlayoff({ name: "Gold", teamCount: 6, thirdPlaceGame: false }, 12)).toEqual({
      teamCount: "teamCountNotAllowed",
    });
  });

  test("round slugs", () => {
    expect(roundFromSlug("round-of-16")).toBe("ROUND_OF_16");
    expect(roundFromSlug("quarterfinal")).toBe("QUARTERFINAL");
    expect(roundFromSlug("QUARTERFINAL")).toBeNull();
  });
});
