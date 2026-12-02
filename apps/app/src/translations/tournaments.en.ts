// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// When registration opens and closes, already shortened: "Oct 20".
type SignUpDates = { opens: string; closes: string };

export const tournamentCopy = {
  events: {
    city: "MONTRÉAL",
    title: "Events",
    organizerBadge: "ORGANIZER",
    organizerTitle: "Organizer",
    count: (count: number) => `${count} tournament${count === 1 ? "" : "s"}`,
    create: "Create tournament",
    loading: "Loading your tournaments…",
    retry: "Try again",
    empty: "You haven't created a tournament yet.",
    noDate: "TBD",
    teams: (registered: number, max: number) => `${registered} / ${max} teams`,
    draft: "Draft",
    published: "Published",
    openDraft: (name: string) => `Continue setting up ${name}`,
    openPublished: (name: string) => `Open ${name}`,
    deleteDraft: (name: string) => `Delete ${name}`,
    deleteTitle: (name: string) => `Delete ${name}?`,
    deleteMessage: "This deletes the draft and its divisions. It can't be undone.",
    cancel: "Cancel",
    delete: "Delete",
    deleting: "Deleting…",
    playerTitle: "My tournaments",
    playerSoon: "Tournaments you play in will show up here.",
    // Players see this until their Events sections exist (#91).
    comingSoon: "Tournaments and leagues you can join will show up here.",
  },

  steps: {
    back: "Back",
    leaveTitle: "Leave without saving?",
    leaveMessage: "Your changes on this page won't be saved.",
    keepEditing: "Keep editing",
    leave: "Leave",
    leaveDivisionMessage: "The division you're editing won't be saved.",
    saveDraft: "Save draft",
    saving: "Saving…",
    stepOf: (step: number, total: number, name: string) => `STEP ${step} OF ${total} · ${name}`,
    loading: "Loading the tournament…",
    retry: "Try again",
  },

  setup: {
    clearDateTime: (field: string) => `Clear ${field.toLowerCase()} date and time`,
    clearDateTimeHint: "Clears both the date and time for this entry.",
    stepName: "SETUP",
    title: "Setup",
    name: "Tournament name",
    namePlaceholder: "e.g. Verdun Winter Cup",
    location: "Location",
    locationPlaceholder: "e.g. Verdun Auditorium, 4110 Bd LaSalle",
    courts: "Courts available",
    courtsValue: (courts: number | null) => (courts === null ? "–" : `${courts} courts`),
    fewerCourts: "Fewer courts",
    moreCourts: "More courts",
    tournament: "TOURNAMENT",
    starts: "Starts",
    ends: "Ends",
    registration: "REGISTRATION",
    opens: "Opens",
    closes: "Closes",
    date: "Date",
    time: "Time",
    pickDate: "Pick a date",
    pickTime: "Pick a time",
    cancelPick: "Cancel",
    donePick: "Done",
    about: "ABOUT",
    description: "Description",
    descriptionPlaceholder:
      "Tell players what to expect: games guaranteed, prizes, rules, where to check in…",
    montrealTime: "All times are Montreal time.",
    next: "Divisions",
    saveErrorTitle: "Couldn't save tournament",
    ok: "OK",
    nameRequired: "Give the tournament a name.",
    halfDateTime: (label: string) => `Pick both a date and a time for "${label}", or neither.`,
    endBeforeStart: "The end must be after the start.",
    registrationOrder: "Registration must open before it closes.",
    registrationOpensAfterStart: "Registration must open before or when the tournament starts.",
    registrationClosesAfterStart: "Registration must close before or when the tournament starts.",
  },

  divisions: {
    stepName: "DIVISIONS",
    title: "Divisions",
    intro: "Add one or more divisions. Each has its own teams and price.",
    divisionNumber: (n: number) => `DIVISION ${n}`,
    summary: (format: string, type: string, levels: string, teams: number, price: string) =>
      `${format} · ${type} · ${levels} · ${teams} teams · ${price}`,
    name: "Division name",
    format: "Format",
    type: "Type",
    types: { coed: "Co-ed", men: "Men", women: "Women" },
    level: "Level",
    levelHint: "Pick one or more.",
    maxTeams: "Max teams",
    fewerTeams: "Fewer teams",
    moreTeams: "More teams",
    price: "Price",
    perTeam: "/ team",
    pricePlaceholder: "$0",
    priceNote: "Paid to the organizer outside Rally.",
    add: "Add division",
    edit: "Edit",
    remove: "Remove",
    confirmRemove: (name: string) => `Remove ${name}?`,
    cancel: "Cancel",
    saveDivision: "Save division",
    savingDivision: "Saving…",
    none: "No divisions yet. Add at least one to create the tournament.",
    needsLevel: "Pick at least one level.",
    needsName: "Give the division a name.",
    invalidPrice: "Enter a price like 240 or 12.50.",
    finishEditing: "Save or cancel the division you're editing first.",
    create: "Create tournament",
    creating: "Creating…",
    createHint: "Creating publishes the tournament so players can find it.",
    published: "Your tournament is published.",
  },

  // A tournament's page: what players see, plus the organizer's extras.
  page: {
    back: "Back",
    loading: "Loading the tournament…",
    retry: "Try again",
    by: (name: string) => `by ${name}`,
    datesToBeAnnounced: "Dates to be announced",
    locationToBeAnnounced: "Location to be announced",
    // Where sign-ups stand, by the `signUps` value the API sends. `title` and
    // `detail` are the info card's sign-ups row (the detail is the other date).
    // The bottom bar repeats the title, except while sign-ups are open: then it
    // has Sign up.
    signUps: {
      notSet: "Sign-up dates to be announced",
      NOT_OPEN: {
        title: ({ opens }: SignUpDates) => `Sign-ups open ${opens}`,
        detail: ({ closes }: SignUpDates) => `Close ${closes}`,
      },
      OPEN: {
        title: ({ closes }: SignUpDates) => `Sign-ups close ${closes}`,
        detail: ({ opens }: SignUpDates) => `Opened ${opens}`,
      },
      CLOSED: {
        title: ({ closes }: SignUpDates) => `Sign-ups closed ${closes}`,
        detail: ({ opens }: SignUpDates) => `Opened ${opens}`,
      },
    },
    about: "About",
    divisions: "Divisions",
    // "6v6 Co-ed B / B+ · $240 / team"
    divisionAndPrice: (division: string, price: string) => `${division} · ${price}`,
    pricePerTeam: (price: string) => `${price} / team`,
    free: "Free",
    teams: (registered: number, max: number) => `Teams · ${registered} / ${max}`,
    teamCount: (registered: number, max: number) => `${registered} / ${max} teams`,
    // "$240 · 5 spots left"
    priceAndSpots: (price: string, spots: string) => `${price} · ${spots}`,
    spotsLeft: (count: number) => `${count} ${count === 1 ? "spot" : "spots"} left`,
    full: "Full",
    fullTeams: (max: number) => `Full · ${max} / ${max}`,
    signUp: "Sign up",
    // The bottom bar of someone on a team, above its division.
    captainOf: (team: string) => `You're captain of ${team}`,
    onTeam: (team: string) => `You're on ${team}`,
    registeredTeams: "Registered teams",
    registeredTeamsSoon: "The list of teams is coming soon",
    gameSetup: "Game set up",
    draft: "Draft · only you can see it",
    continueSetup: "Continue setup",
  },

  // The organizer's Game set up (RALLY-281): pick a division, then its pools,
  // playoffs and schedule, each in a tab.
  gameSetup: {
    title: "Game set up",
    // "CKVC Holiday 4s · 3 divisions"
    tournamentAndDivisions: (tournament: string, count: number) =>
      `${tournament} · ${count} ${count === 1 ? "division" : "divisions"}`,
    pickDivision: "PICK A DIVISION",
    // A division's button, read out by screen readers: "4v4 Co-ed C, 12 / 12 teams".
    divisionLabel: (division: string, teams: string) => `${division}, ${teams}`,
    noDivisions: "This tournament has no divisions yet. Add one in its setup first.",
    eachDivision: "Each division has its own pools, playoffs and schedule.",
    divisionNotFound: "This division couldn't be found in this tournament.",
    teamsRegistered: (count: number) => `${count} ${count === 1 ? "team" : "teams"} registered`,
    tabs: { pools: "Pools", playoffs: "Playoffs", schedule: "Schedule" },
    // What each tab will hold, until it is built.
    soon: {
      pools: {
        title: "Pools are coming soon",
        message: "Create this division's pools, then assign its teams and seeds.",
      },
      playoffs: {
        title: "Playoffs are coming soon",
        message: "Pick how many teams qualify and build the bracket from the pool standings.",
      },
      schedule: {
        title: "The schedule is coming soon",
        message: "Plan when and on which court each match is played.",
      },
    },
  },

  // Signing up a team from a tournament's page (RALLY-36): pick a division and
  // a name, then check them and the price before the team is created.
  signUp: {
    createTeam: "Create a team",
    checkTeam: "Check your team",
    close: "Close",
    back: "Back to the team details",
    division: "Division",
    // Next to a division: "5 left", or "Full" when it has no room.
    spotsLeft: (count: number) => `${count} left`,
    full: "Full",
    teamName: "Team name",
    captainNote: "You'll be the captain. You can be on only one team in this tournament.",
    next: "Continue",
    team: "Team",
    price: "Price",
    payOutside: (price: string) => `Pay ${price} to the organizer outside Rally.`,
    submit: "Create team and sign up",
    submitting: "Signing up…",
  },
};
