// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// Game set up rules shared by the API (validation) and the app (defaults,
// previews): pools, seeds, match formats and the playoff bracket (RALLY-79,
// RALLY-81). Pure code only: no framework, database or interface text.
// See docs/architecture/tournaments.md, "Game set up".

// ---------- Match format ----------

export type MatchFormat = {
  setsPerMatch: number;
  pointsToWin: number;
  // null means no cap: the set goes on until a team leads by two.
  pointCap: number | null;
  timeoutsPerTeam: number;
  timeoutSeconds: number;
  changeoverMinutes: number;
};

export type MatchFormatField = keyof MatchFormat;

// The ranges the organizer can pick. Point cap goes from pointsToWin + 1 to max.
export const MATCH_FORMAT_LIMITS = {
  setsPerMatch: { min: 1, max: 5, step: 1 },
  pointsToWin: { min: 10, max: 30, step: 1 },
  pointCap: { max: 40, step: 1 },
  timeoutsPerTeam: { min: 0, max: 3, step: 1 },
  timeoutSeconds: { min: 15, max: 120, step: 15 },
  changeoverMinutes: { min: 0, max: 10, step: 1 },
} as const;

// How far above points to win the cap goes when it is turned on, or when
// points to win catches up with it.
const CAP_MARGIN = 2;

export const DEFAULT_POOL_FORMAT: MatchFormat = {
  setsPerMatch: 2,
  pointsToWin: 25,
  pointCap: 27,
  timeoutsPerTeam: 1,
  timeoutSeconds: 30,
  changeoverMinutes: 3,
};

// ---------- Pools ----------

export const POOL_FORMATS = ["NORMAL", "CROSS_POOL"] as const;
export type PoolFormat = (typeof POOL_FORMATS)[number];

export const GAME_SETUP_LIMITS = {
  poolNameMaxLength: 30,
  playoffNameMaxLength: 40,
  // A pool, and a division's pools or playoffs, need at least this many teams.
  minTeams: 2,
} as const;

// ---------- Playoffs ----------

export const ROUND_KINDS = ["ROUND_OF_16", "QUARTERFINAL", "SEMIFINAL", "FINAL"] as const;
export type RoundKind = (typeof ROUND_KINDS)[number];

export const PLAYOFF_TEAM_COUNTS = [2, 4, 8, 16] as const;
export type PlayoffTeamCount = (typeof PLAYOFF_TEAM_COUNTS)[number];

// How each round is written in addresses: /rounds/quarterfinal.
export const ROUND_SLUGS: Record<RoundKind, string> = {
  ROUND_OF_16: "round-of-16",
  QUARTERFINAL: "quarterfinal",
  SEMIFINAL: "semifinal",
  FINAL: "final",
};

export const roundFromSlug = (slug: string): RoundKind | null =>
  ROUND_KINDS.find((kind) => ROUND_SLUGS[kind] === slug) ?? null;

// The short code used in bracket placeholders: "W QF1".
export const ROUND_CODES: Record<RoundKind, string> = {
  ROUND_OF_16: "R16",
  QUARTERFINAL: "QF",
  SEMIFINAL: "SF",
  FINAL: "F",
};

// The round played by this many teams.
const ROUND_BY_TEAMS: Record<number, RoundKind> = {
  16: "ROUND_OF_16",
  8: "QUARTERFINAL",
  4: "SEMIFINAL",
  2: "FINAL",
};

const roundFormat = (changes: Partial<MatchFormat> = {}): MatchFormat => ({
  ...DEFAULT_POOL_FORMAT,
  setsPerMatch: 3,
  ...changes,
});

// Every round kind has its own format, stored even when the round isn't used.
export const DEFAULT_ROUND_FORMATS: Record<RoundKind, MatchFormat> = {
  ROUND_OF_16: roundFormat(),
  QUARTERFINAL: roundFormat(),
  SEMIFINAL: roundFormat(),
  FINAL: roundFormat({ pointCap: null }),
};

export const DEFAULT_PLAYOFF_NAME = "Gold bracket";

// The largest of 8, 4 and 2 that the division's teams can fill.
export const defaultPlayoffTeamCount = (registeredTeams: number): PlayoffTeamCount =>
  ([8, 4, 2] as const).find((count) => count <= registeredTeams) ?? 2;

// A third place game needs two semifinals.
export const thirdPlaceAllowed = (teamCount: number) => teamCount >= 4;

// ---------- Match format rules ----------

const inRange = (value: number, min: number, max: number) =>
  Number.isInteger(value) && value >= min && value <= max;

export const minPointCap = (pointsToWin: number) => pointsToWin + 1;

// Which fields of a match format are out of range. Empty when it is valid.
export const validateMatchFormat = (format: MatchFormat): MatchFormatField[] => {
  const limits = MATCH_FORMAT_LIMITS;
  const problems: MatchFormatField[] = [];
  for (const field of [
    "setsPerMatch",
    "pointsToWin",
    "timeoutsPerTeam",
    "timeoutSeconds",
    "changeoverMinutes",
  ] as const)
    if (!inRange(format[field], limits[field].min, limits[field].max)) problems.push(field);
  if (
    format.timeoutSeconds % limits.timeoutSeconds.step !== 0 &&
    !problems.includes("timeoutSeconds")
  )
    problems.push("timeoutSeconds");
  if (
    format.pointCap !== null &&
    !inRange(format.pointCap, minPointCap(format.pointsToWin), limits.pointCap.max)
  )
    problems.push("pointCap");
  return problems;
};

const capAbove = (pointsToWin: number) =>
  Math.min(pointsToWin + CAP_MARGIN, MATCH_FORMAT_LIMITS.pointCap.max);

// Changes one field, keeping the format valid: when points to win reaches the
// cap, the cap moves up to points to win + 2.
export const changeMatchFormat = (
  format: MatchFormat,
  field: Exclude<MatchFormatField, "pointCap">,
  value: number,
): MatchFormat => {
  const next = { ...format, [field]: value };
  if (next.pointCap !== null && next.pointCap <= next.pointsToWin)
    next.pointCap = capAbove(next.pointsToWin);
  return next;
};

// The Cap switch: off clears the cap, on sets it back to points to win + 2.
export const toggleCap = (format: MatchFormat, on: boolean): MatchFormat => ({
  ...format,
  pointCap: on ? capAbove(format.pointsToWin) : null,
});

// Not stored: about 0.8 minutes per point. The schedule will use it too.
export const estimatedSetMinutes = (pointsToWin: number) => Math.round(pointsToWin * 0.8);

// The time between two matches on a court: teams leave, the next ones warm up.
export const MINUTES_BETWEEN_MATCHES = 5;

// How long the schedule books a court for one match of this format, rounded up
// to 5 minutes: the sets, the changeovers between them, every timeout, and the
// time between matches. The default pool format books 50 minutes.
export const matchMinutes = (format: MatchFormat) => {
  const sets = format.setsPerMatch * estimatedSetMinutes(format.pointsToWin);
  const changeovers = (format.setsPerMatch - 1) * format.changeoverMinutes;
  const timeouts = (2 * format.timeoutsPerTeam * format.setsPerMatch * format.timeoutSeconds) / 60;
  return Math.ceil((sets + changeovers + timeouts + MINUTES_BETWEEN_MATCHES) / 5) * 5;
};

// "Best of 3 · 25 pts · cap 27" or "2 sets · 21 pts · no cap".
export const formatSummary = (format: MatchFormat) => {
  const sets =
    format.setsPerMatch % 2 === 1
      ? `Best of ${format.setsPerMatch}`
      : `${format.setsPerMatch} sets`;
  const cap = format.pointCap === null ? "no cap" : `cap ${format.pointCap}`;
  return `${sets} · ${format.pointsToWin} pts · ${cap}`;
};

// ---------- Pool names ----------

// 0 → "A", 25 → "Z", 26 → "AA".
export const poolLetter = (index: number): string =>
  (index >= 26 ? poolLetter(Math.floor(index / 26) - 1) : "") +
  String.fromCharCode(65 + (index % 26));

export const defaultPoolName = (index: number) => `Pool ${poolLetter(index)}`;

// "Pool A", "Pool B"… are renamed when a pool before them is deleted.
export const isDefaultPoolName = (name: string) => /^Pool [A-Z]+$/.test(name.trim());

export const poolNameKey = (name: string) => name.trim().toLocaleLowerCase();

// ---------- Validating pools ----------

export type PoolDraft = { name: string; teamCount: number };

export type PoolProblem =
  "nameBlank" | "nameTooLong" | "nameTaken" | "tooFewTeams" | "tooManyTeams";

export type PoolsProblems = {
  // No pools at all, or cross-pool with one pool.
  pools: ("noPools" | "crossPoolNeedsTwoPools")[];
  // One entry per pool, in order: its name and team count problems.
  byPool: { name?: PoolProblem; teamCount?: PoolProblem }[];
};

// What's wrong with a division's pools. Pools can be saved before their sizes
// add up to the registered teams, so that isn't checked here (see poolSpots).
export const validatePools = (
  format: PoolFormat,
  pools: PoolDraft[],
  registeredTeams: number,
): PoolsProblems => {
  const keys = pools.map((pool) => poolNameKey(pool.name));
  const byPool = pools.map((pool, index) => {
    const problems: PoolsProblems["byPool"][number] = {};
    const name = pool.name.trim();
    if (!name) problems.name = "nameBlank";
    else if (name.length > GAME_SETUP_LIMITS.poolNameMaxLength) problems.name = "nameTooLong";
    else if (keys.indexOf(keys[index]) !== index) problems.name = "nameTaken";
    if (!Number.isInteger(pool.teamCount) || pool.teamCount < GAME_SETUP_LIMITS.minTeams)
      problems.teamCount = "tooFewTeams";
    else if (pool.teamCount > registeredTeams) problems.teamCount = "tooManyTeams";
    return problems;
  });
  const problems: PoolsProblems["pools"] = [];
  if (pools.length === 0) problems.push("noPools");
  if (format === "CROSS_POOL" && pools.length < 2) problems.push("crossPoolNeedsTwoPools");
  return { pools: problems, byPool };
};

export const hasPoolProblems = ({ pools, byPool }: PoolsProblems) =>
  pools.length > 0 || byPool.some((problems) => problems.name || problems.teamCount);

// How the pools' spots compare with the teams: 0 means every team has a spot,
// more than 0 means spots to remove, less than 0 means spots to add.
export const poolSpots = (pools: { teamCount: number }[], registeredTeams: number) =>
  pools.reduce((sum, pool) => sum + pool.teamCount, 0) - registeredTeams;

// Saving these pools clears the team assignment when the number of pools or
// any pool's size changes, or a saved pool is deleted. Renaming, or changing a
// format, keeps it. Draft pools without an id are new.
export const poolsChangeAssignment = (
  saved: { id: string; teamCount: number }[],
  draft: { id?: string; teamCount: number }[],
) => {
  const draftById = new Map(draft.flatMap((pool) => (pool.id ? [[pool.id, pool] as const] : [])));
  return (
    saved.length !== draft.length ||
    saved.some((pool) => draftById.get(pool.id)?.teamCount !== pool.teamCount)
  );
};

// ---------- Assigning teams ----------

// Puts teams (in registration order) in pools, going A→Z, then Z→A, and so
// on, skipping full pools. 12 teams into [6, 6]: A gets 1, 4, 5, 8, 9, 12.
export const snakeDistribute = <T>(teams: T[], sizes: number[]): T[][] => {
  const pools: T[][] = sizes.map(() => []);
  const forward = sizes.map((_, index) => index);
  const backward = [...forward].reverse();
  let next = 0;
  for (
    let round = 0;
    next < teams.length && pools.some((pool, i) => pool.length < sizes[i]);
    round++
  )
    for (const index of round % 2 === 0 ? forward : backward)
      if (next < teams.length && pools[index].length < sizes[index])
        pools[index].push(teams[next++]);
  return pools;
};

export type AssignmentPool = { poolId: string; teamIds: string[] };

// Whether an assignment puts every team in exactly one pool, each pool with
// exactly its size. Pools are the saved ones, in order.
export const isAssignmentComplete = (
  pools: { id: string; teamCount: number }[],
  teamIds: string[],
  assignment: AssignmentPool[],
) => assignmentProblem(pools, teamIds, assignment) === null;

export type AssignmentProblem =
  | "poolsDontFit"
  | "unknownPool"
  | "poolListedTwice"
  | "poolMissing"
  | "wrongPoolSize"
  | "unknownTeam"
  | "teamListedTwice"
  | "teamMissing";

// The first thing wrong with an assignment, or null when it is complete.
export const assignmentProblem = (
  pools: { id: string; teamCount: number }[],
  teamIds: string[],
  assignment: AssignmentPool[],
): AssignmentProblem | null => {
  if (poolSpots(pools, teamIds.length) !== 0) return "poolsDontFit";
  const poolsById = new Map(pools.map((pool) => [pool.id, pool]));
  const seenPools = new Set<string>();
  for (const entry of assignment) {
    const pool = poolsById.get(entry.poolId);
    if (!pool) return "unknownPool";
    if (seenPools.has(entry.poolId)) return "poolListedTwice";
    seenPools.add(entry.poolId);
    if (entry.teamIds.length !== pool.teamCount) return "wrongPoolSize";
  }
  if (seenPools.size !== pools.length) return "poolMissing";
  const known = new Set(teamIds);
  const seenTeams = new Set<string>();
  for (const teamId of assignment.flatMap((entry) => entry.teamIds)) {
    if (!known.has(teamId)) return "unknownTeam";
    if (seenTeams.has(teamId)) return "teamListedTwice";
    seenTeams.add(teamId);
  }
  return seenTeams.size === known.size ? null : "teamMissing";
};

// ---------- A normal pool's matches ----------

// Circle method: every team plays every other team once, at most once a round.
// With an odd number of teams, one team sits out each round. Teams are given by
// seed, and the same teams always give the same rounds.
export const roundRobin = <T>(teams: T[]): [T, T][][] => {
  const circle: (T | null)[] = [...teams];
  if (circle.length % 2 === 1) circle.push(null);
  const rounds: [T, T][][] = [];
  for (let round = 0; round < circle.length - 1; round++) {
    const pairs: [T, T][] = [];
    for (let i = 0; i < circle.length / 2; i++) {
      const [home, away] = [circle[i], circle[circle.length - 1 - i]];
      if (home !== null && away !== null) pairs.push([home, away]);
    }
    rounds.push(pairs);
    circle.splice(1, 0, circle.pop() as T | null);
  }
  return rounds;
};

// ---------- Seeds and the bracket ----------

// Pool ranks as playoff seeds, rank by rank across pools: every #1 (A1, B1,
// C1…), then every #2, skipping ranks a pool doesn't have. The first n.
export const seedLabels = (poolSizes: number[], n: number): string[] => {
  const labels: string[] = [];
  const deepest = Math.max(0, ...poolSizes);
  for (let rank = 0; rank < deepest && labels.length < n; rank++)
    poolSizes.forEach((size, index) => {
      if (rank < size && labels.length < n) labels.push(`${poolLetter(index)}${rank + 1}`);
    });
  return labels;
};

// Standard seeding: 8 → 1, 8, 4, 5, 2, 7, 3, 6, which pairs up as 1v8, 4v5,
// 2v7 and 3v6, so the top seeds can only meet late.
export const bracketOrder = (n: number): number[] => {
  let order = [1];
  while (order.length < n) {
    const sum = order.length * 2 + 1;
    order = order.flatMap((seed) => [seed, sum - seed]);
  }
  return order;
};

// The rounds played by this many teams, first to last, with their games. The
// third place game is played with the final, in the Finals round.
export const playoffRounds = (teamCount: number, thirdPlace: boolean) => {
  const rounds: { kind: RoundKind; games: number }[] = [];
  for (let teams = teamCount; teams >= 2; teams /= 2) {
    const kind = ROUND_BY_TEAMS[teams];
    if (!kind) break;
    const extra = kind === "FINAL" && thirdPlace && thirdPlaceAllowed(teamCount) ? 1 : 0;
    rounds.push({ kind, games: teams / 2 + extra });
  }
  return rounds;
};

// One match of the preview: two placeholders, like "A1" and "B4", or "W QF1"
// and "W QF2". null when the pools have fewer ranks than the seed needs.
export type PreviewMatch = { top: string | null; bottom: string | null };

export type PreviewColumn = {
  kind: RoundKind;
  matches: PreviewMatch[];
  // Only in the Finals column, when the third place game is on.
  thirdPlace?: PreviewMatch;
};

// The bracket as placeholders built from pool ranks. Not stored: it is a
// preview until standings exist.
export const bracketPreview = (
  poolSizes: number[],
  teamCount: number,
  thirdPlace: boolean,
): PreviewColumn[] => {
  const labels = seedLabels(poolSizes, teamCount);
  const order = bracketOrder(teamCount);
  const label = (seed: number) => labels[seed - 1] ?? null;
  const columns: PreviewColumn[] = [];
  let previous: RoundKind | null = null;
  for (const { kind } of playoffRounds(teamCount, thirdPlace)) {
    const matches: PreviewMatch[] = [];
    if (previous === null)
      for (let i = 0; i < order.length; i += 2)
        matches.push({ top: label(order[i]), bottom: label(order[i + 1]) });
    else {
      const code = ROUND_CODES[previous];
      const count = columns[columns.length - 1].matches.length / 2;
      for (let i = 0; i < count; i++)
        matches.push({ top: `W ${code}${2 * i + 1}`, bottom: `W ${code}${2 * i + 2}` });
    }
    const column: PreviewColumn = { kind, matches };
    if (kind === "FINAL" && thirdPlace && thirdPlaceAllowed(teamCount))
      column.thirdPlace = { top: "L SF1", bottom: "L SF2" };
    columns.push(column);
    previous = kind;
  }
  return columns;
};

// ---------- Validating playoffs ----------

export type PlayoffDraft = { name: string; teamCount: number; thirdPlaceGame: boolean };
export type PlayoffProblem =
  "nameBlank" | "nameTooLong" | "teamCountNotAllowed" | "tooManyTeams" | "thirdPlaceNeedsFour";

export const validatePlayoff = (
  playoff: PlayoffDraft,
  registeredTeams: number,
): { name?: PlayoffProblem; teamCount?: PlayoffProblem; thirdPlaceGame?: PlayoffProblem } => {
  const problems: ReturnType<typeof validatePlayoff> = {};
  const name = playoff.name.trim();
  if (!name) problems.name = "nameBlank";
  else if (name.length > GAME_SETUP_LIMITS.playoffNameMaxLength) problems.name = "nameTooLong";
  if (!(PLAYOFF_TEAM_COUNTS as readonly number[]).includes(playoff.teamCount))
    problems.teamCount = "teamCountNotAllowed";
  else if (playoff.teamCount > registeredTeams) problems.teamCount = "tooManyTeams";
  if (playoff.thirdPlaceGame && !thirdPlaceAllowed(playoff.teamCount))
    problems.thirdPlaceGame = "thirdPlaceNeedsFour";
  return problems;
};
