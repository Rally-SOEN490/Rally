// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import {
  BRACKET_COLOUR,
  MAX_DAYS,
  addDay,
  daysProblem,
  removeDay,
  setDayTime,
  POOL_COLOURS,
  clock,
  dayGrid,
  mostMatchesInADay,
  placeholderLabel,
  poolColour,
  span,
} from "@/lib/schedule";
import { proposedMatches } from "../schedule-fixtures";

// What the Schedule tab shows of a schedule (RALLY-83).

it.each([
  ["A1", "1st A"],
  ["D2", "2nd D"],
  ["B3", "3rd B"],
  ["C4", "4th C"],
  ["A11", "11th A"],
  ["B12", "12th B"],
  ["D21", "21st D"],
  ["A22", "22nd A"],
  ["W QF1", "W QF1"],
  ["L SF2", "L SF2"],
])("writes the placeholder %s as %s", (placeholder, label) => {
  expect(placeholderLabel(placeholder)).toBe(label);
});

it("reads clock times without a leading zero", () => {
  expect(clock("2027-11-15T09:00")).toBe("9:00");
  expect(clock("2027-11-15T12:20")).toBe("12:20");
});

it("lays a day out as start times down and courts across", () => {
  const rows = dayGrid(proposedMatches, "2027-11-15", 3);
  expect(rows.map((row) => row.startsAt)).toEqual(["2027-11-15T09:00", "2027-11-15T12:20"]);
  expect(rows[0].courts.map((m) => m?.key)).toEqual([
    "pool:team2:team3",
    "pool:team8:team9",
    "pool:x1:x2",
  ]);
  // Courts 2 and 3 are free at 12:20.
  expect(rows[1].courts.map((m) => m?.key ?? null)).toEqual(["d1:QF1", null, null]);
});

it("finds when matches start and end", () => {
  expect(span(proposedMatches.filter((m) => m.phase === "PLAYOFF"))).toEqual({
    startsAt: "2027-11-15T12:20",
    endsAt: "2027-11-16T11:20",
  });
  expect(span([])).toBeNull();
});

it("counts the most matches a team plays in a day", () => {
  expect(mostMatchesInADay(proposedMatches)).toBe(1);
  expect(mostMatchesInADay([])).toBe(0);
});

it("gives each pool its colour, and the bracket green", () => {
  expect(poolColour(["pA", "pB"], "pB")).toBe(POOL_COLOURS[1]);
  expect(poolColour(["pA", "pB"], null)).toBe(BRACKET_COLOUR);
});

describe("editing the days", () => {
  const saturday = { startsAt: "2027-11-13T09:00", endsAt: "2027-11-13T18:00" };

  it("adds the next day with the same hours", () => {
    expect(addDay([saturday])).toEqual([
      saturday,
      { startsAt: "2027-11-14T09:00", endsAt: "2027-11-14T18:00" },
    ]);
  });

  it("adds a day across a month end", () => {
    const last = { startsAt: "2027-11-30T09:00", endsAt: "2027-11-30T14:00" };
    expect(addDay([last])[1].startsAt).toBe("2027-12-01T09:00");
  });

  it("stops at the most days a schedule can have", () => {
    let days = [saturday];
    for (let i = 0; i < 10; i++) days = addDay(days);
    expect(days).toHaveLength(MAX_DAYS);
  });

  it("changes a day's hours and removes a day", () => {
    const days = setDayTime(addDay([saturday]), 1, "endsAt", "14:00");
    expect(days[1]).toEqual({ startsAt: "2027-11-14T09:00", endsAt: "2027-11-14T14:00" });
    expect(removeDay(days, 0)).toEqual([days[1]]);
  });

  it("finds days that can't be scheduled", () => {
    expect(daysProblem([])).toBe("noDays");
    expect(daysProblem(setDayTime([saturday], 0, "endsAt", "08:00"))).toBe("endBeforeStart");
    expect(daysProblem([saturday])).toBeNull();
  });
});
