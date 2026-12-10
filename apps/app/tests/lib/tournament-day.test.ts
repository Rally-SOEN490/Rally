// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import {
  calculateStandings,
  createMockTournamentDay,
  matchWinner,
  validateScore,
} from "@/lib/tournament-day";

describe("tournament day scoring", () => {
  const day = createMockTournamentDay();

  it("creates an eight-team tournament for pool and bracket simulation", () => {
    expect(day.teams).toHaveLength(8);
    expect(new Set(day.matches.flatMap((match) => match.teamIds)).size).toBe(8);
    expect(new Set(day.matches.map((match) => match.pool))).toEqual(new Set(["Pool A", "Pool B"]));
    expect(day.matches.filter((match) => match.pool === "Pool A")).toHaveLength(4);
    expect(day.matches.filter((match) => match.pool === "Pool B")).toHaveLength(4);
  });

  it("rejects scores that do not reach the configured target", () => {
    expect(
      validateScore(
        [
          [24, 20],
          [25, 20],
        ],
        day.format,
      ),
    ).toEqual({
      valid: false,
      message: "Each set must reach its target and satisfy win-by-two.",
    });
  });

  it("accepts a best-of-three score and computes the winner", () => {
    const sets: [number, number][] = [
      [25, 23],
      [22, 25],
      [15, 11],
    ];
    expect(validateScore(sets, day.format)).toEqual({ valid: true });
    expect(matchWinner({ teamIds: ["home", "away"], sets })).toBe("home");
  });

  it("builds standings from accepted results and ignores disputed scores", () => {
    const standings = calculateStandings({
      ...day,
      matches: day.matches.map((match, index) =>
        index === 0 ? { ...match, status: "disputed" } : match,
      ),
    });
    expect(standings.find((team) => team.name === "Block Party")?.played).toBe(1);
    expect(standings.find((team) => team.name === "Block Party")?.wins).toBe(1);
  });
});
