// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { describe, expect, test } from "vitest";
import {
  change,
  fourPoolsOfThree,
  generate,
  getSchedule,
  options,
  type Match,
} from "./schedule-helpers.ts";

// RALLY-306: swap two matches, remove one, lock one so Generate keeps it.

type Slot = Match & { endsAt: string | null; locked: boolean; code: string | null };

const generated = async () => {
  await fourPoolsOfThree();
  return (await generate(options)).json().schedule.matches as Slot[];
};
const send = (body: object, preview = false) => change({ preview, change: body });
const after = async () => (await getSchedule()).json().schedule.matches as Slot[];
const find = (matches: Slot[], key: string) => matches.find((m) => m.key === key)!;

describe("swap", () => {
  test("the final and the 3rd place game trade courts, as in the mockup", async () => {
    const matches = await generated();
    const final = matches.find((m) => m.code === "F")!;
    const third = matches.find((m) => m.code === "3RD")!;
    const response = await send({ kind: "SWAP", matchKey: final.key, otherKey: third.key });
    expect(response.statusCode).toBe(200);
    expect(response.json().newProblems).toEqual([]);
    const now = await after();
    expect(find(now, final.key)).toMatchObject({ court: third.court, startsAt: third.startsAt });
    expect(find(now, third.key)).toMatchObject({ court: final.court, startsAt: final.startsAt });
  });

  test("each match keeps its own length", async () => {
    const matches = await generated();
    const pool = matches.find((m) => m.phase === "POOL")!;
    const qf = matches.find((m) => m.code === "QF1")!;
    await send({ kind: "SWAP", matchKey: pool.key, otherKey: qf.key });
    const now = await after();
    const minutes = (m: Slot) =>
      (Date.parse(`${m.endsAt}Z`) - Date.parse(`${m.startsAt}Z`)) / 60000;
    expect(minutes(find(now, pool.key))).toBe(minutes(pool));
    expect(minutes(find(now, qf.key))).toBe(minutes(qf));
  });

  test("a swap that puts a quarterfinal in the pools brings a problem", async () => {
    const matches = await generated();
    const pool = matches.find((m) => m.phase === "POOL")!;
    const qf = matches.find((m) => m.code === "QF1")!;
    const response = await send({ kind: "SWAP", matchKey: pool.key, otherKey: qf.key }, true);
    const codes = response.json().newProblems.map((p: { code: string }) => p.code);
    expect(codes).toContain("BEFORE_PREREQUISITE");
  });

  test("not with itself, a locked match, or one that isn't on the grid", async () => {
    const [a, b] = await generated();
    expect((await send({ kind: "SWAP", matchKey: a.key, otherKey: a.key })).statusCode).toBe(400);
    await send({ kind: "LOCK", matchKey: b.key, locked: true });
    expect((await send({ kind: "SWAP", matchKey: a.key, otherKey: b.key })).statusCode).toBe(409);
    await send({ kind: "LOCK", matchKey: b.key, locked: false });
    await send({ kind: "REMOVE", matchKey: b.key });
    const response = await send({ kind: "SWAP", matchKey: a.key, otherKey: b.key });
    expect(response.statusCode).toBe(409);
    expect(response.json().message).toBe("This match isn't on the grid. Place it first.");
  });
});

describe("remove", () => {
  test("takes the match off the grid and its referee off it", async () => {
    const matches = await generated();
    const refereed = matches.find((m) => m.refereeTeamId !== null)!;
    const response = await send({ kind: "REMOVE", matchKey: refereed.key });
    expect(response.statusCode).toBe(200);
    expect(find(await after(), refereed.key)).toMatchObject({
      court: null,
      startsAt: null,
      refereeTeamId: null,
      unscheduledReason: "Removed by the organizer.",
    });
  });

  test("then it can be placed again", async () => {
    const matches = await generated();
    const qf4 = matches.find((m) => m.code === "QF4")!;
    await send({ kind: "REMOVE", matchKey: qf4.key });
    await send({ kind: "MOVE", matchKey: qf4.key, court: qf4.court, startsAt: qf4.startsAt });
    expect(find(await after(), qf4.key)).toMatchObject({
      court: qf4.court,
      startsAt: qf4.startsAt,
      unscheduledReason: null,
    });
  });

  test("not a match that's already off the grid", async () => {
    const [a] = await generated();
    await send({ kind: "REMOVE", matchKey: a.key });
    expect((await send({ kind: "REMOVE", matchKey: a.key })).statusCode).toBe(409);
  });
});

describe("lock", () => {
  test("a locked match can't be moved, swapped or removed until it's unlocked", async () => {
    const [a, b] = await generated();
    await send({ kind: "LOCK", matchKey: a.key, locked: true });
    expect(find(await after(), a.key).locked).toBe(true);
    for (const body of [
      { kind: "MOVE", matchKey: a.key, court: 1, startsAt: "2027-11-15T16:00" },
      { kind: "SWAP", matchKey: b.key, otherKey: a.key },
      { kind: "REMOVE", matchKey: a.key },
    ])
      expect((await send(body)).statusCode).toBe(409);
    await send({ kind: "LOCK", matchKey: a.key, locked: false });
    expect((await send({ kind: "REMOVE", matchKey: a.key })).statusCode).toBe(200);
  });

  test("Generate again keeps a locked match where the organizer put it", async () => {
    const matches = await generated();
    const qf4 = matches.find((m) => m.code === "QF4")!;
    const court = qf4.court === 1 ? 2 : 1;
    await send({ kind: "MOVE", matchKey: qf4.key, court, startsAt: qf4.startsAt });
    await send({ kind: "LOCK", matchKey: qf4.key, locked: true });
    const again = (await generate(options)).json().schedule.matches as Slot[];
    expect(find(again, qf4.key)).toMatchObject({ court, startsAt: qf4.startsAt, locked: true });
    // Nothing else lands on its court at its time.
    expect(again.filter((m) => m.court === court && m.startsAt === qf4.startsAt)).toHaveLength(1);
  });

  test("Generate again moves unlocked matches back", async () => {
    const matches = await generated();
    const qf4 = matches.find((m) => m.code === "QF4")!;
    await send({ kind: "MOVE", matchKey: qf4.key, court: 3, startsAt: "2027-11-15T17:00" });
    const again = (await generate(options)).json().schedule.matches as Slot[];
    expect(find(again, qf4.key)).toMatchObject({ court: qf4.court, startsAt: qf4.startsAt });
  });

  test("not a match that isn't on the grid", async () => {
    const [a] = await generated();
    await send({ kind: "REMOVE", matchKey: a.key });
    expect((await send({ kind: "LOCK", matchKey: a.key, locked: true })).statusCode).toBe(409);
  });
});
