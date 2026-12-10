// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// The Schedule tab of Game set up (RALLY-83): what will be scheduled, the
// options, Generate, the proposed schedule as a court × time grid per day,
// and editing it (RALLY-216).
export const scheduleCopy = {
  // A playoff team before the pools end: its rank in its pool, "1st A".
  seed: (rank: number, pool: string) => {
    const teen = rank % 100 >= 11 && rank % 100 <= 13;
    const suffix = teen ? "th" : (["th", "st", "nd", "rd"][rank % 10] ?? "th");
    return `${rank}${suffix} ${pool}`;
  },
  loading: "Loading the schedule…",
  nothingYet: "Nothing scheduled yet",
  draft: "Proposed schedule · Draft · players can't see it yet",
  // Once published (RALLY-217).
  publishedUpToDate: (version: number) => `Published · version ${version} · players see this`,
  publishedBehind: (version: number) =>
    `Draft · changes since version ${version} aren't published yet`,
  publish: "Publish",
  publishAgain: "Publish again",
  publishTitle: "Publish the schedule",
  publishReady: (matches: number, courts: number) =>
    `Ready to publish. ${matches} matches on ${courts} ${courts === 1 ? "court" : "courts"}.`,
  summary: "SUMMARY",
  poolMatches: "Pool matches",
  playoffMatches: "Playoff matches",
  mostInADay: "Most matches for a team in a day",
  refereeDuties: "Referee duties per team",
  lockedByYou: "Locked by you",
  whenYouPublish: "WHEN YOU PUBLISH",
  playersSee: "Players see the schedule",
  replaces: "Publishing again replaces this version",
  warningsToCheck: (count: number) => `${count} ${count === 1 ? "warning" : "warnings"} to check`,
  publishAnyway: "Publish anyway",
  publishSchedule: "Publish schedule",
  publishedNotice: "Schedule published",
  blockers: {
    OUT_OF_DATE: "The pools or playoffs changed since Generate. Generate again first.",
    OFF_GRID: "Place every match on the grid before publishing.",
    ERRORS: "Fix the errors before publishing. Tap the problems under the grid to see them.",
  },
  whatWillBeScheduled: "WHAT WILL BE SCHEDULED",
  // "Pool play · 4 pools of 3"
  poolPlay: (pools: number[]) => {
    const sizes = [...new Set(pools)];
    const count = `${pools.length} ${pools.length === 1 ? "pool" : "pools"}`;
    return sizes.length === 1 ? `Pool play · ${count} of ${sizes[0]}` : `Pool play · ${count}`;
  },
  // "Gold bracket · top 8 + 3rd place"
  bracket: (name: string, teams: number, thirdPlace: boolean) =>
    `${name} · top ${teams}${thirdPlace ? " + 3rd place" : ""}`,
  matches: (count: number) => `${count} ${count === 1 ? "match" : "matches"}`,
  courts: "Courts",
  noCourts: "Not set",
  from: "From Pools, Playoffs and the tournament's details",
  notReady: "Save this division's pools and assign its teams first.",
  crossPoolNotReady: "Cross-pool matches can't be scheduled yet. Use normal pools for now.",
  noDays: "Add at least one day.",
  endBeforeStart: "Each day must end after it starts.",
  addDay: "Add a day",
  removeDay: (day: string) => `Remove ${day}`,
  dayStart: (day: string) => `${day} start time`,
  dayEnd: (day: string) => `${day} end time`,
  // Other divisions sharing the courts.
  otherDivisions: (names: string[]) =>
    `Shares the courts with ${names.join(", ")}, scheduled together.`,
  options: "OPTIONS",
  teamReferees: "Teams referee",
  teamRefereesDetail: "A team that isn't playing refs each pool match",
  maxPerDay: "Max matches per team per day",
  fewer: "Fewer matches a day",
  more: "More matches a day",
  generate: "Generate schedule",
  generateAgain: "Generate again",
  generated: "Schedule generated",
  // The fit card.
  allFit: (count: number) => `All ${count} ${count === 1 ? "match fits" : "matches fit"}`,
  someDontFit: (count: number) => `${count} ${count === 1 ? "match doesn't" : "matches don't"} fit`,
  dontFitHint: "Add a day, make the days longer, or allow more matches a day, then generate again.",
  // "Pools Sat 9:00 – 12:20"
  phaseSpan: (phase: string, day: string, from: string, to: string) =>
    `${phase} ${day} ${from} – ${to}`,
  pools: "Pools",
  playoffs: "Playoffs",
  outOfDate: "Pools or playoffs changed since this was generated. Generate again.",
  noProblems: "No problems",
  maxPerDayOk: (max: number) => `Max ${max} matches a day ✓`,
  problems: (count: number) => `${count} ${count === 1 ? "problem" : "problems"}`,
  court: (n: number) => `COURT ${n}`,
  referee: (name: string) => `Ref ${name}`,
  otherDivision: "Other division",
  free: "Free",
  final: "🏆 FINAL",
  thirdPlace: "3RD",
  gridLabel: (day: string) => `Schedule for ${day}`,
  // Read out for a cell: "9:00, court 1: Net Profits vs Block Party, Ref Sunbirds"
  cellLabel: (time: string, court: number, match: string, referee: string | null) =>
    `${time}, court ${court}: ${match}${referee ? `, ${referee}` : ""}`,
  legendBracket: "Bracket",
  // Editing (RALLY-216).
  tools: { MOVE: "Move", SWAP: "Swap", LOCK: "🔒 Lock", REMOVE: "Remove" },
  toolsLabel: "Editing tool",
  // What tapping a match does with each tool.
  toolHints: {
    MOVE: "Tap a match to move it, or hold and drag it.",
    SWAP: "Tap two matches to swap them.",
    LOCK: "Tap a match to lock or unlock it. Generate again keeps locked matches.",
    REMOVE: "Tap a match to take it off the grid.",
  },
  pickSecond: (match: string) => `Swap ${match} with… tap another match.`,
  // The toast after a change, with Undo (RALLY-306).
  done: {
    MOVE: (match: string) => `Moved ${match}.`,
    SWAP: (match: string, other: string) => `Swapped ${match} and ${other}.`,
    REMOVE: (match: string) => `${match} is off the grid.`,
    LOCK: (match: string) => `Locked ${match}.`,
    UNLOCK: (match: string) => `Unlocked ${match}.`,
  },
  undo: "Undo",
  undone: "Undone",
  swapAnyway: "Swap anyway",
  swapTitle: (match: string, other: string) => `Swap ${match} and ${other}?`,
  tapToChange: "Tap a match to change it, or hold and drag it.",
  editTitle: (match: string) => `Move ${match}`,
  day: "Day",
  time: "Time",
  courtName: (n: number) => `Court ${n}`,
  courtLabel: "Court",
  startTime: "Start time",
  checking: "Checking…",
  noNewProblems: "No problems with this change.",
  move: "Move",
  moveAnyway: "Move anyway",
  cancel: "Cancel",
  moved: "Match moved",
  notScheduled: (count: number) => `NOT SCHEDULED · ${count}`,
  placeMatch: (match: string) => `Place ${match}`,
  place: "Place",
  locked: "Locked",
  problemsTitle: (count: number) => `${count} ${count === 1 ? "problem" : "problems"}`,
  errorsBlockPublishing: "Errors block publishing. Warnings only need a check.",
  error: "Error",
  warning: "Warning",
  // A problem in words. `other` is the other match, `court` its court.
  problemText: {
    NO_SUCH_COURT: () => "That court doesn't exist.",
    OUTSIDE_DAYS: () => "It's outside the days' hours.",
    REFEREES_OWN_MATCH: ({ team }: { team: string }) => `${team} can't referee its own match.`,
    BEFORE_PREREQUISITE: ({ other }: { other: string }) =>
      `It starts before ${other} ends, and it waits for that match.`,
    COURT_DOUBLE_BOOKED: ({ other, court }: { other: string; court: string }) =>
      `Court ${court} already has ${other} then.`,
    TEAM_PLAYS_TWICE: ({ team, other, court }: { team: string; other: string; court: string }) =>
      `${team} already plays then: ${other} on Court ${court}.`,
    SHORT_REST: ({ team }: { team: string }) => `${team} doesn't rest long enough.`,
    REFEREES_TWICE: ({ team }: { team: string }) => `${team} referees two matches at once.`,
    PLAYS_AND_REFEREES: ({ team }: { team: string }) =>
      `${team} plays and referees at the same time.`,
    OVER_DAILY_LIMIT: ({ team, max }: { team: string; max: number | null }) =>
      `${team} plays more than ${max ?? ""} matches that day.`,
  },
};
