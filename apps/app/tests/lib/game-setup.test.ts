// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import {
  DEFAULT_POOL_FORMAT,
  addPool,
  dropTeam,
  poolsDraftChanged,
  removePool,
  startingSeeds,
  swapIntoPool,
  toPoolsBody,
  toPoolsDraft,
  type PoolsDraft,
} from "@/lib/game-setup";
import { emptySetup, twoPools } from "../game-setup-fixtures";

// The Pools tab's draft and Assign teams' moves (RALLY-79).

const draft = (names: [string, number][], format: PoolsDraft["format"] = "NORMAL"): PoolsDraft => ({
  format,
  pools: names.map(([name, teamCount], index) => ({
    key: `k${index}`,
    name,
    teamCount,
    matchFormat: DEFAULT_POOL_FORMAT,
  })),
});

describe("adding and removing pools", () => {
  it("adds the next letter with the teams not yet placed, copying Pool A's format", () => {
    const format = { ...DEFAULT_POOL_FORMAT, setsPerMatch: 3 };
    const start = {
      ...draft([["Pool A", 7]]),
      pools: [{ ...draft([["Pool A", 7]]).pools[0], matchFormat: format }],
    };

    const { pools } = addPool(start, 12);

    expect(pools[1]).toMatchObject({ name: "Pool B", teamCount: 5, matchFormat: format });
  });

  it("gives a new pool at least 2 teams", () => {
    expect(addPool(draft([["Pool A", 12]]), 12).pools[1].teamCount).toBe(2);
  });

  it("skips a letter already taken", () => {
    expect(
      addPool(
        draft([
          ["Pool A", 6],
          ["pool c", 2],
        ]),
        12,
      ).pools[2].name,
    ).toBe("Pool D");
  });

  it("reletters default names after a delete, keeping custom ones", () => {
    const { pools } = removePool(
      draft([
        ["Pool A", 4],
        ["Gold", 4],
        ["Pool C", 4],
      ]),
      0,
    );

    expect(pools.map(({ name }) => name)).toEqual(["Gold", "Pool B"]);
  });

  it("goes back to Normal with one pool left", () => {
    expect(
      removePool(
        draft(
          [
            ["Pool A", 6],
            ["Pool B", 6],
          ],
          "CROSS_POOL",
        ),
        1,
      ).format,
    ).toBe("NORMAL");
  });
});

describe("the draft against what's saved", () => {
  it("is unchanged when it matches", () => {
    expect(poolsDraftChanged(toPoolsDraft(twoPools()), twoPools())).toBe(false);
    expect(poolsDraftChanged(toPoolsDraft(emptySetup()), emptySetup())).toBe(false);
  });

  it("sends saved pools with their ids and trimmed names", () => {
    const pools = toPoolsDraft(twoPools());
    pools.pools[0].name = " Gold ";

    expect(toPoolsBody(pools).pools[0]).toEqual({
      id: "pA",
      name: "Gold",
      teamCount: 6,
      matchFormat: DEFAULT_POOL_FORMAT,
    });
  });
});

describe("Assign teams", () => {
  const lists = [
    ["a1", "a2", "a3"],
    ["b1", "b2", "b3"],
  ];

  it("moves a team within its pool", () => {
    expect(dropTeam(lists, { pool: 0, index: 0 }, { pool: 0, index: 2 })[0]).toEqual([
      "a2",
      "a3",
      "a1",
    ]);
  });

  it("swaps teams between pools, so sizes never change", () => {
    expect(dropTeam(lists, { pool: 0, index: 2 }, { pool: 1, index: 0 })).toEqual([
      ["a1", "a2", "b1"],
      ["a3", "b2", "b3"],
    ]);
  });

  it("swaps into the same seed, or the last one in a smaller pool", () => {
    expect(swapIntoPool(lists, { pool: 0, index: 1 }, 1)[1]).toEqual(["b1", "a2", "b3"]);
    expect(swapIntoPool([["a1", "a2", "a3"], ["b1"]], { pool: 0, index: 2 }, 1)).toEqual([
      ["a1", "a2", "b1"],
      ["a3"],
    ]);
  });

  it("starts from the saved assignment, or a snake when it isn't complete", () => {
    expect(startingSeeds(twoPools())[1][0]).toBe("team7");
    expect(startingSeeds(twoPools(true, false))[1].slice(0, 2)).toEqual(["team2", "team3"]);
  });
});
