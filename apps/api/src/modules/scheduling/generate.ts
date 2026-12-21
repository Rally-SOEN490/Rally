// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// Suggests a schedule (RALLY-83, from the RALLY-257 spike). Pure code, deterministic:
// the same input always gives the same schedule. Everything else about the
// tournament is already set when this runs: the matches come from the pools and
// playoffs (#361), and their lengths from the organizer. See
// docs/architecture/scheduling.md for why greedy slotting was picked.

export type MatchPhase = "POOL" | "PLAYOFF";

export type ScheduleMatch = {
  id: string;
  divisionId: string;
  phase: MatchPhase;
  // The teams, when known. Playoff matches have none until the pools finish.
  teamIds: string[];
  // Matches that must end first, e.g. a semifinal waits for its quarterfinals.
  after: string[];
  // How long the court is booked, set by the organizer per stage (e.g. pools 55').
  minutes: number;
  // The round inside the pool or the playoffs. Lower rounds go first.
  round: number;
};

// The hours the courts are available on one day of the tournament.
export type TournamentDay = { startsAt: Date; endsAt: Date };

// TEAMS: a team that isn't playing referees. DEDICATED: the organizer has referees,
// so the schedule doesn't assign any.
export type RefereeMode = "TEAMS" | "DEDICATED";

export type ScheduleInput = {
  days: TournamentDay[];
  courts: number;
  // Rest between two matches of the same team. 0 means no rest required.
  minRestMinutes: number;
  // The most matches a team plays in one day, e.g. 3. Undefined means no limit.
  maxMatchesPerDay?: number;
  referees: RefereeMode;
  matches: ScheduleMatch[];
  // Locked matches (RALLY-306): they keep their court, time and referee, and
  // the others are placed around them.
  fixed?: ScheduleSlot[];
};

export type ScheduleSlot = {
  matchId: string;
  court: number;
  startsAt: Date;
  endsAt: Date;
  // Null with dedicated referees, for playoff matches whose teams aren't known yet,
  // or when every other team of the division is busy.
  refereeTeamId: string | null;
};

export type Unscheduled = { matchId: string; reason: string };

export type ScheduleResult = { slots: ScheduleSlot[]; unscheduled: Unscheduled[] };

const MINUTE = 60_000;

const phaseRank = (phase: MatchPhase) => (phase === "POOL" ? 0 : 1);

// Pools before playoffs: a playoff match waits for every pool match of its division.
function prerequisites(input: ScheduleInput): Map<string, string[]> {
  const poolIdsByDivision = new Map<string, string[]>();
  for (const match of input.matches)
    if (match.phase === "POOL")
      poolIdsByDivision.set(match.divisionId, [
        ...(poolIdsByDivision.get(match.divisionId) ?? []),
        match.id,
      ]);
  return new Map(
    input.matches.map((match) => [
      match.id,
      match.phase === "PLAYOFF"
        ? [...match.after, ...(poolIdsByDivision.get(match.divisionId) ?? [])]
        : match.after,
    ]),
  );
}

// Every team of each division, in a stable order, for picking referees.
function teamsByDivision(input: ScheduleInput): Map<string, string[]> {
  const teams = new Map<string, Set<string>>();
  for (const match of input.matches)
    for (const team of match.teamIds)
      teams.set(match.divisionId, (teams.get(match.divisionId) ?? new Set()).add(team));
  return new Map(
    [...teams].map(([division, set]) => [division, [...set].sort((a, b) => a.localeCompare(b))]),
  );
}

// What the scheduler knows so far. Times are minutes from the first day's start.
type State = {
  input: ScheduleInput;
  origin: number;
  days: Array<{ start: number; end: number }>;
  before: Map<string, string[]>;
  courtFree: number[];
  // When each team's last match ends.
  teamFree: Map<string, number>;
  // For the daily limit, keyed by "team@day" and "division@day": each team's
  // matches that day, the most pool matches any team of the division plays that
  // day, and the playoff rounds played that day.
  dayCount: Map<string, number>;
  poolPeak: Map<string, number>;
  playoffRounds: Map<string, Set<number>>;
  ended: Map<string, number>;
  // When locked matches hold each court and each team, as [start, end).
  courtBlocks: Array<Array<[number, number]>>;
  teamBlocks: Map<string, Array<[number, number]>>;
  remaining: ScheduleMatch[];
  result: ScheduleResult;
};

// The first start at or after `start` that keeps clear of every block, with
// `gap` minutes on each side (a team's rest).
function clearOf(blocks: Array<[number, number]>, start: number, minutes: number, gap: number) {
  let at = start;
  for (let moved = true; moved;) {
    moved = false;
    for (const [from, to] of blocks)
      if (at < to + gap && from - gap < at + minutes) {
        at = to + gap;
        moved = true;
      }
  }
  return at;
}

// When a match can start, at `now` or later, without meeting a locked match
// of one of its teams.
const clearOfLocked = (state: State, match: ScheduleMatch, start: number) =>
  start === Infinity
    ? start
    : match.teamIds.reduce(
        (at, team) =>
          clearOf(state.teamBlocks.get(team) ?? [], at, match.minutes, state.input.minRestMinutes),
        start,
      );

// Whether a match would make a team play more than the daily limit on day `day`.
// Playoff teams aren't known yet, so a playoff match assumes the worst: a team that
// played the most pool matches that day also plays every playoff round that day.
function overDailyLimit(state: State, match: ScheduleMatch, day: number): boolean {
  const max = state.input.maxMatchesPerDay;
  if (max === undefined) return false;
  if (match.phase === "POOL")
    return match.teamIds.some((team) => (state.dayCount.get(`${team}@${day}`) ?? 0) >= max);
  const key = `${match.divisionId}@${day}`;
  const rounds = new Set(state.playoffRounds.get(key)).add(match.round);
  return (state.poolPeak.get(key) ?? 0) + rounds.size > max;
}

// The earliest minute a match can start, or null while a match it waits for isn't placed.
// A match over the daily limit waits for the next day (Infinity when there is none).
function readyAt(state: State, match: ScheduleMatch, day: number): number | null {
  const rest = state.input.minRestMinutes;
  let ready = 0;
  for (const id of state.before.get(match.id) ?? []) {
    const end = state.ended.get(id);
    if (end === undefined) return null;
    ready = Math.max(ready, end + rest);
  }
  for (const team of match.teamIds) {
    const free = state.teamFree.get(team);
    if (free !== undefined) ready = Math.max(ready, free + rest);
  }
  if (overDailyLimit(state, match, day))
    return Math.max(ready, state.days[day + 1]?.start ?? Infinity);
  return ready;
}

function countForDay(state: State, match: ScheduleMatch, day: number) {
  const key = `${match.divisionId}@${day}`;
  if (match.phase === "PLAYOFF") {
    state.playoffRounds.set(key, new Set(state.playoffRounds.get(key)).add(match.round));
    return;
  }
  for (const team of match.teamIds) {
    const count = (state.dayCount.get(`${team}@${day}`) ?? 0) + 1;
    state.dayCount.set(`${team}@${day}`, count);
    state.poolPeak.set(key, Math.max(state.poolPeak.get(key) ?? 0, count));
  }
}

// Pools first, then lower rounds, then the teams that have waited longest.
function moreUrgent(state: State, a: ScheduleMatch, b: ScheduleMatch): boolean {
  const urgency = (match: ScheduleMatch) => [
    phaseRank(match.phase),
    match.round,
    Math.max(-1, ...match.teamIds.map((team) => state.teamFree.get(team) ?? -1)),
  ];
  const [x, y] = [urgency(a), urgency(b)];
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i];
  return a.id < b.id;
}

// Referees are picked after every match is placed, so refereeing never delays a
// match: for each match in time order, a team of the same division that isn't
// playing or refereeing then, with the fewest duties so far.
// The teams playing or refereeing while `slot` is played.
function busyDuring(
  slot: ScheduleSlot,
  slots: ScheduleSlot[],
  matches: Map<string, ScheduleMatch>,
) {
  const busy = new Set<string>();
  for (const other of slots)
    if (other.startsAt < slot.endsAt && slot.startsAt < other.endsAt) {
      for (const team of matches.get(other.matchId)?.teamIds ?? []) busy.add(team);
      if (other.refereeTeamId !== null) busy.add(other.refereeTeamId);
    }
  return busy;
}

function assignReferees(input: ScheduleInput, slots: ScheduleSlot[]) {
  if (input.referees === "DEDICATED") {
    for (const slot of slots) slot.refereeTeamId = null;
    return;
  }
  const matches = new Map(input.matches.map((match) => [match.id, match]));
  const divisionTeams = teamsByDivision(input);
  const duties = new Map<string, number>();
  const fixed = new Set((input.fixed ?? []).map((slot) => slot.matchId));
  for (const slot of slots) {
    const match = matches.get(slot.matchId);
    // A locked match keeps its referee, who still counts as busy.
    if (fixed.has(slot.matchId)) {
      if (slot.refereeTeamId !== null)
        duties.set(slot.refereeTeamId, (duties.get(slot.refereeTeamId) ?? 0) + 1);
      continue;
    }
    if (!match || match.teamIds.length === 0) continue;
    const busy = busyDuring(slot, slots, matches);
    const free = (divisionTeams.get(match.divisionId) ?? []).filter((team) => !busy.has(team));
    const count = (team: string) => duties.get(team) ?? 0;
    const referee = free.reduce<string | null>(
      (best, team) => (best === null || count(team) < count(best) ? team : best),
      null,
    );
    slot.refereeTeamId = referee;
    if (referee !== null) duties.set(referee, count(referee) + 1);
  }
}

function place(state: State, match: ScheduleMatch, court: number, start: number, day: number) {
  const end = start + match.minutes;
  const at = (minutes: number) => new Date(state.origin + minutes * MINUTE);
  state.result.slots.push({
    matchId: match.id,
    court: court + 1,
    startsAt: at(start),
    endsAt: at(end),
    refereeTeamId: null,
  });
  state.courtFree[court] = end;
  state.ended.set(match.id, end);
  for (const team of match.teamIds) state.teamFree.set(team, end);
  countForDay(state, match, day);
  state.remaining.splice(state.remaining.indexOf(match), 1);
}

function dropAll(state: State, reason: string) {
  for (const match of state.remaining) state.result.unscheduled.push({ matchId: match.id, reason });
  state.remaining = [];
}

// The most urgent match that can start `now` and still end before the day
// does. A longer, more urgent match that doesn't fit leaves room for it.
function pick(state: State, now: number, dayIndex: number) {
  const day = state.days[dayIndex];
  let next: ScheduleMatch | null = null;
  let soonest = Infinity;
  // The first time a match that isn't ready yet could start and still fit today.
  let soonestFitting = Infinity;
  let waiting = false;
  let limited = false;
  for (const match of state.remaining) {
    const ready = readyAt(state, match, dayIndex);
    if (ready === null) continue;
    if (ready === Infinity) limited = true;
    // A locked match holds its teams: start after it, with their rest.
    const start = clearOfLocked(state, match, Math.max(ready, now));
    const fits = start + match.minutes <= day.end;
    if (start <= now) {
      waiting = true;
      if (fits && (next === null || moreUrgent(state, match, next))) next = match;
    } else if (fits) soonestFitting = Math.min(soonestFitting, start);
    soonest = Math.min(soonest, start);
  }
  return { next, soonest, soonestFitting, waiting, limited };
}

// Fills the court that frees up first: places a match, or moves the court's time
// forward (to the next match that can start, or to the next day). Returns false
// when nothing more can be done.
function step(state: State): boolean {
  const court = state.courtFree.indexOf(Math.min(...state.courtFree));
  const now = state.courtFree[court];
  const dayIndex = state.days.findIndex((d) => now < d.end);
  const day = state.days[dayIndex];
  if (!day) {
    dropAll(state, "It doesn't fit in the tournament's days.");
    return false;
  }
  if (now < day.start) {
    state.courtFree[court] = day.start;
    return true;
  }

  const { next, soonest, soonestFitting, waiting, limited } = pick(state, now, dayIndex);

  if (next !== null) {
    // A locked match holds the court: wait until it ends.
    const clear = clearOf(state.courtBlocks[court], now, next.minutes, 0);
    if (clear > now) state.courtFree[court] = clear;
    else place(state, next, court, now, dayIndex);
    return true;
  }
  // Matches are ready but none fits before the day ends: wait for one that
  // would, or close this court until tomorrow.
  if (waiting) {
    state.courtFree[court] = Math.min(soonestFitting, day.end);
    return true;
  }
  if (soonest !== Infinity) {
    state.courtFree[court] = soonest;
    return true;
  }
  // The daily limit leaves no day for what's left, or the matches wait on each
  // other in a loop (bad input).
  dropAll(
    state,
    limited ? "It doesn't fit in the tournament's days." : "Its matches wait for each other.",
  );
  return false;
}

// Puts the locked matches in first: they hold their court and teams, count for
// the daily limit, and end before the matches that wait for them.
function holdLocked(state: State) {
  const toMinutes = (at: Date) => (at.getTime() - state.origin) / MINUTE;
  for (const slot of state.input.fixed ?? []) {
    const match = state.input.matches.find((m) => m.id === slot.matchId);
    if (!match) continue;
    const block: [number, number] = [toMinutes(slot.startsAt), toMinutes(slot.endsAt)];
    state.courtBlocks[slot.court - 1]?.push(block);
    for (const team of match.teamIds)
      state.teamBlocks.set(team, [...(state.teamBlocks.get(team) ?? []), block]);
    state.ended.set(match.id, block[1]);
    const day = state.days.findIndex((d) => d.start <= block[0] && block[0] < d.end);
    if (day >= 0) countForDay(state, match, day);
    state.result.slots.push({ ...slot });
    state.remaining.splice(state.remaining.indexOf(match), 1);
  }
}

// Greedy slotting: take the court that frees up first, and put on it the most
// urgent match that can start then. A match can start when its teams have rested
// and the matches it waits for have ended. If nothing can start, the court waits
// for the next match that can. Courts close at the end of each day. Referees are
// added at the end.
export function generateSchedule(input: ScheduleInput): ScheduleResult {
  const origin = Math.min(...input.days.map((day) => day.startsAt.getTime()));
  const state: State = {
    input,
    origin,
    days: input.days
      .map((day) => ({
        start: (day.startsAt.getTime() - origin) / MINUTE,
        end: (day.endsAt.getTime() - origin) / MINUTE,
      }))
      .sort((a, b) => a.start - b.start),
    before: prerequisites(input),
    courtFree: Array.from({ length: input.courts }, () => 0),
    teamFree: new Map(),
    dayCount: new Map(),
    poolPeak: new Map(),
    playoffRounds: new Map(),
    ended: new Map(),
    courtBlocks: Array.from({ length: input.courts }, () => []),
    teamBlocks: new Map(),
    remaining: [...input.matches],
    result: { slots: [], unscheduled: [] },
  };
  holdLocked(state);
  while (state.remaining.length > 0 && step(state));
  state.result.slots.sort(
    (a, b) => a.startsAt.getTime() - b.startsAt.getTime() || a.court - b.court,
  );
  assignReferees(input, state.result.slots);
  return state.result;
}
