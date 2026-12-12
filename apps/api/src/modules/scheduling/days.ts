// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { fromMontrealTime, toMontrealTime } from "../tournaments/montreal-time.ts";
import type { TournamentDay } from "./generate.ts";

// Days the schedule can use. Each is "YYYY-MM-DDTHH:mm" in Montreal, like the
// tournament's own times.
export type LocalDay = { startsAt: string; endsAt: string };

export const SCHEDULE_LIMITS = { maxDays: 7, maxMatchesPerDay: { min: 1, max: 10 } } as const;

// When the courts close on a day that isn't the last one, if the tournament's
// end time can't tell: its end is before its start time of day.
const DEFAULT_CLOSE = "21:00";

const nextDate = (date: string) => {
  const next = new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
};

// One day for each date from the tournament's start to its end, each from the
// start's time of day. The last day ends at the tournament's end; the others at
// the same time of day, or 21:00. Sat 9:00 to Sun 14:00 gives Sat 9:00–14:00
// and Sun 9:00–14:00; the organizer changes them in the Schedule tab.
export const defaultDays = (startsAt: Date | null, endsAt: Date | null): LocalDay[] => {
  if (!startsAt || !endsAt || endsAt <= startsAt) return [];
  const [firstDate, open] = toMontrealTime(startsAt).split("T");
  const [lastDate, close] = toMontrealTime(endsAt).split("T");
  const days: LocalDay[] = [];
  for (let date = firstDate; date <= lastDate && days.length < SCHEDULE_LIMITS.maxDays;) {
    const end = date === lastDate ? close : close > open ? close : DEFAULT_CLOSE;
    days.push({ startsAt: `${date}T${open}`, endsAt: `${date}T${end}` });
    date = nextDate(date);
  }
  return days.filter((day) => day.endsAt > day.startsAt);
};

export type DaysProblem = "noDays" | "tooManyDays" | "invalidTime" | "endBeforeStart" | "overlap";

// The days as moments, in order, or the first problem with them.
export const parseDays = (days: LocalDay[]): TournamentDay[] | DaysProblem => {
  if (days.length === 0) return "noDays";
  if (days.length > SCHEDULE_LIMITS.maxDays) return "tooManyDays";
  const parsed: TournamentDay[] = [];
  for (const day of days) {
    const startsAt = fromMontrealTime(day.startsAt);
    const endsAt = fromMontrealTime(day.endsAt);
    if (!startsAt || !endsAt) return "invalidTime";
    if (endsAt <= startsAt) return "endBeforeStart";
    parsed.push({ startsAt, endsAt });
  }
  parsed.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  for (let i = 1; i < parsed.length; i++)
    if (parsed[i].startsAt < parsed[i - 1].endsAt) return "overlap";
  return parsed;
};

export const toLocalDay = (day: TournamentDay): LocalDay => ({
  startsAt: toMontrealTime(day.startsAt),
  endsAt: toMontrealTime(day.endsAt),
});
