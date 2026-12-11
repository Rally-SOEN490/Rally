// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

export type EntryMode = "staff" | "teams" | "captains" | "captains_confirm" | "referee";
export type ScoreStatus = "accepted" | "pending" | "disputed" | "forfeit";
export type TieBreakRule =
  | "matches_won"
  | "set_ratio"
  | "point_ratio"
  | "head_to_head"
  | "initial_seed"
  | "fewest_sets"
  | "random_draw";

export type MatchFormat = {
  bestOf: 3;
  regularTarget: 25;
  decidingTarget: 15;
  winByTwo: boolean;
  pointCap: number | null;
};

export type MockTeam = { id: string; name: string; seed: number };
export type MatchRevision = {
  sets: [number, number][];
  changedBy: string;
  changedAt: string;
  reason: string;
};
export type MockMatch = {
  id: string;
  pool: string;
  round: string;
  court: number;
  teamIds: [string, string];
  sets: [number, number][];
  status: ScoreStatus;
  enteredBy: string;
  edited: boolean;
  history: MatchRevision[];
};

export type Standing = MockTeam & {
  played: number;
  wins: number;
  losses: number;
  setsWon: number;
  setsLost: number;
  pointsFor: number;
  pointsAgainst: number;
  setRatio: number;
  pointRatio: number;
  tieBreakReason: string;
};

export type TournamentDay = {
  id: string;
  name: string;
  location: string;
  division: string;
  organizer: string;
  format: MatchFormat;
  entryMode: EntryMode[];
  closed: boolean;
  teams: MockTeam[];
  matches: MockMatch[];
  tieBreakOrder: TieBreakRule[];
};

export const ENTRY_MODE_LABELS: Record<EntryMode, string> = {
  staff: "Organizer and staff only",
  teams: "Any member of the two playing teams",
  captains: "Captains",
  captains_confirm: "Captains + confirmation",
  referee: "Refereeing team",
};

export const TIE_BREAK_LABELS: Record<TieBreakRule, string> = {
  matches_won: "Matches won",
  set_ratio: "Set ratio",
  point_ratio: "Point ratio",
  head_to_head: "Head-to-head",
  initial_seed: "Initial seed",
  fewest_sets: "Fewest sets played",
  random_draw: "Random draw",
};

export const formatScore = (sets: [number, number][]) =>
  sets.map(([home, away]) => `${home}-${away}`).join(" · ");

export function matchWinner(match: Pick<MockMatch, "teamIds" | "sets">): string | null {
  const wins = [0, 0];
  for (const [home, away] of match.sets) {
    if (home > away) wins[0]++;
    if (away > home) wins[1]++;
  }
  if (wins[0] === wins[1]) return null;
  return match.teamIds[wins[0] > wins[1] ? 0 : 1];
}

function isValidSet(home: number, away: number, index: number, format: MatchFormat) {
  if (!Number.isInteger(home) || !Number.isInteger(away) || home < 0 || away < 0 || home === away)
    return false;
  const target = index === 2 ? format.decidingTarget : format.regularTarget;
  const winner = Math.max(home, away);
  const loser = Math.min(home, away);
  if (winner < target) return false;
  if (format.pointCap !== null && winner > format.pointCap) return false;
  return !format.winByTwo || winner === format.pointCap || winner - loser >= 2;
}

export function validateSetScore(
  set: [number, number],
  index: number,
  format: MatchFormat,
): { valid: true } | { valid: false; message: string } {
  return isValidSet(set[0], set[1], index, format)
    ? { valid: true }
    : { valid: false, message: "Each set must reach its target and satisfy win-by-two." };
}

export function isMatchComplete(sets: [number, number][]) {
  const wins = [0, 0];
  for (const [home, away] of sets) {
    if (home > away) wins[0]++;
    if (away > home) wins[1]++;
  }
  return wins.some((winsForTeam) => winsForTeam >= 2);
}

export function validateScore(
  sets: [number, number][],
  format: MatchFormat,
): { valid: true } | { valid: false; message: string } {
  if (sets.length < 2 || sets.length > format.bestOf)
    return { valid: false, message: `Enter 2 or ${format.bestOf} completed sets.` };
  if (sets.some(([home, away], index) => !isValidSet(home, away, index, format)))
    return { valid: false, message: "Each set must reach its target and satisfy win-by-two." };
  const winner = matchWinner({ teamIds: ["home", "away"], sets });
  if (!winner) return { valid: false, message: "The score must produce a winner." };
  return { valid: true };
}

export function calculateStandings(
  day: Pick<TournamentDay, "teams" | "matches" | "tieBreakOrder">,
) {
  const rows = new Map<string, Standing>(
    day.teams.map((team) => [
      team.id,
      {
        ...team,
        played: 0,
        wins: 0,
        losses: 0,
        setsWon: 0,
        setsLost: 0,
        pointsFor: 0,
        pointsAgainst: 0,
        setRatio: 0,
        pointRatio: 0,
        tieBreakReason: "Initial seed",
      },
    ]),
  );
  const headToHead = new Map<string, number>();
  for (const match of day.matches) {
    if (match.status !== "accepted" && match.status !== "forfeit") continue;
    const [home, away] = match.teamIds;
    const homeRow = rows.get(home)!;
    const awayRow = rows.get(away)!;
    homeRow.played++;
    awayRow.played++;
    const winner = matchWinner(match) ?? (match.status === "forfeit" ? home : null);
    if (!winner) continue;
    const loser = winner === home ? away : home;
    rows.get(winner)!.wins++;
    rows.get(loser)!.losses++;
    headToHead.set(`${winner}:${loser}`, (headToHead.get(`${winner}:${loser}`) ?? 0) + 1);
    for (const [homePoints, awayPoints] of match.sets) {
      homeRow.pointsFor += homePoints;
      homeRow.pointsAgainst += awayPoints;
      awayRow.pointsFor += awayPoints;
      awayRow.pointsAgainst += homePoints;
      if (homePoints > awayPoints) {
        homeRow.setsWon++;
        awayRow.setsLost++;
      } else {
        awayRow.setsWon++;
        homeRow.setsLost++;
      }
    }
  }
  for (const row of rows.values()) {
    row.setRatio = row.setsLost ? row.setsWon / row.setsLost : row.setsWon;
    row.pointRatio = row.pointsAgainst ? row.pointsFor / row.pointsAgainst : row.pointsFor;
  }
  const values = [...rows.values()];
  const compare = (left: Standing, right: Standing) => {
    for (const rule of day.tieBreakOrder) {
      let result = 0;
      if (rule === "matches_won") result = right.wins - left.wins;
      if (rule === "set_ratio") result = right.setRatio - left.setRatio;
      if (rule === "point_ratio") result = right.pointRatio - left.pointRatio;
      if (rule === "head_to_head")
        result =
          (headToHead.get(`${right.id}:${left.id}`) ?? 0) -
          (headToHead.get(`${left.id}:${right.id}`) ?? 0);
      if (rule === "initial_seed") result = right.seed - left.seed;
      if (rule === "fewest_sets") result = left.setsLost - right.setsLost;
      if (rule === "random_draw") result = right.seed - left.seed;
      if (result !== 0) {
        left.tieBreakReason = TIE_BREAK_LABELS[rule];
        return result;
      }
    }
    return 0;
  };
  return values.sort(compare).map((standing, index) => ({ ...standing, rank: index + 1 }));
}

export function createMockTournamentDay(id = "demo"): TournamentDay {
  return {
    id,
    name: "Verdun Winter Cup",
    location: "Verdun Auditorium",
    division: "6v6 · Co-ed B",
    organizer: "Marc-Antoine",
    format: { bestOf: 3, regularTarget: 25, decidingTarget: 15, winByTwo: true, pointCap: 27 },
    entryMode: ["staff"],
    closed: false,
    teams: [
      { id: "block-party", name: "Block Party", seed: 1 },
      { id: "dig-deep", name: "Dig Deep", seed: 2 },
      { id: "net-ninjas", name: "Net Ninjas", seed: 3 },
      { id: "quad-squad", name: "Quad Squad", seed: 4 },
      { id: "side-out", name: "Side Out", seed: 5 },
      { id: "spike-city", name: "Spike City", seed: 6 },
      { id: "set-theory", name: "Set Theory", seed: 7 },
      { id: "beach-bums", name: "Beach Bums", seed: 8 },
    ],
    matches: [
      {
        id: "m1",
        pool: "Pool A",
        round: "Round 1",
        court: 1,
        teamIds: ["block-party", "quad-squad"],
        sets: [
          [25, 18],
          [25, 20],
        ],
        status: "accepted",
        enteredBy: "Marc-Antoine",
        edited: false,
        history: [],
      },
      {
        id: "m2",
        pool: "Pool A",
        round: "Round 1",
        court: 2,
        teamIds: ["net-ninjas", "dig-deep"],
        sets: [
          [25, 20],
          [22, 25],
          [15, 11],
        ],
        status: "accepted",
        enteredBy: "Marc-Antoine",
        edited: true,
        history: [
          {
            sets: [
              [25, 20],
              [25, 21],
            ],
            changedBy: "Marc-Antoine",
            changedAt: "1:12 PM",
            reason: "Typo in set 2",
          },
        ],
      },
      {
        id: "m3",
        pool: "Pool A",
        round: "Round 2",
        court: 1,
        teamIds: ["block-party", "net-ninjas"],
        sets: [
          [25, 23],
          [25, 21],
        ],
        status: "accepted",
        enteredBy: "Marc-Antoine",
        edited: false,
        history: [],
      },
      {
        id: "m4",
        pool: "Pool A",
        round: "Round 2",
        court: 2,
        teamIds: ["dig-deep", "quad-squad"],
        sets: [
          [25, 19],
          [25, 22],
        ],
        status: "accepted",
        enteredBy: "Marc-Antoine",
        edited: false,
        history: [],
      },
      {
        id: "m5",
        pool: "Pool B",
        round: "Round 1",
        court: 3,
        teamIds: ["side-out", "spike-city"],
        sets: [
          [25, 21],
          [25, 23],
        ],
        status: "accepted",
        enteredBy: "Marc-Antoine",
        edited: false,
        history: [],
      },
      {
        id: "m6",
        pool: "Pool B",
        round: "Round 1",
        court: 4,
        teamIds: ["set-theory", "beach-bums"],
        sets: [
          [25, 18],
          [22, 25],
          [15, 12],
        ],
        status: "accepted",
        enteredBy: "Marc-Antoine",
        edited: false,
        history: [],
      },
      {
        id: "m7",
        pool: "Pool B",
        round: "Round 2",
        court: 3,
        teamIds: ["side-out", "set-theory"],
        sets: [
          [25, 20],
          [25, 22],
        ],
        status: "accepted",
        enteredBy: "Marc-Antoine",
        edited: false,
        history: [],
      },
      {
        id: "m8",
        pool: "Pool B",
        round: "Round 2",
        court: 4,
        teamIds: ["spike-city", "beach-bums"],
        sets: [
          [25, 21],
          [25, 19],
        ],
        status: "accepted",
        enteredBy: "Marc-Antoine",
        edited: false,
        history: [],
      },
    ],
    tieBreakOrder: ["matches_won", "set_ratio", "point_ratio", "head_to_head", "initial_seed"],
  };
}
