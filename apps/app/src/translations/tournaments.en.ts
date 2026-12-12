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
    gameSetup: "Game set up",
    // The bar of someone on a team opens its page.
    viewMyTeam: "View my team",
    // The viewer's join requests (RALLY-38), above the description.
    myRequests: "Your join requests",
    requestWaiting: (team: string) => `Waiting for ${team} to answer`,
    requestDeclined: (team: string) => `${team} declined your request`,
    openRequest: (team: string) => `Open ${team}'s page`,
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
    // A division's chip once that part is done, read out by screen readers.
    tabDone: (tab: string) => `${tab}, done`,
    // The Schedule tab (RALLY-83): what will be scheduled, the options,
    // Generate, and the proposed schedule as a court × time grid per day.
    schedule: {
      // A playoff team before the pools end: its rank in its pool, "1st A".
      seed: (rank: number, pool: string) => {
        const teen = rank % 100 >= 11 && rank % 100 <= 13;
        const suffix = teen ? "th" : (["th", "st", "nd", "rd"][rank % 10] ?? "th");
        return `${rank}${suffix} ${pool}`;
      },
      loading: "Loading the schedule…",
      nothingYet: "Nothing scheduled yet",
      draft: "Proposed schedule · Draft · players can't see it yet",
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
      someDontFit: (count: number) =>
        `${count} ${count === 1 ? "match doesn't" : "matches don't"} fit`,
      dontFitHint:
        "Add a day, make the days longer, or allow more matches a day, then generate again.",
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
    },
    // Loading a division's pools and playoffs.
    loading: "Loading the game set up…",
    retry: "Try again",
    // Leaving the division with unsaved pools or playoffs (S2).
    unsavedMessage: "Your changes to this division's pools or playoffs haven't been saved.",

    // The match format of a pool or playoff round (RALLY-79, RALLY-81).
    matchFormat: {
      title: "MATCH FORMAT",
      setsPerMatch: "Sets per match",
      pointsToWin: "Points to win",
      pointCap: "Point cap",
      cap: "Cap",
      estimatedTime: "Estimated time per set",
      minutes: (count: number) => `${count} min`,
      // The chip beside the estimate: "Auto · 25 pts".
      auto: (points: number) => `Auto · ${points} pts`,
      timeouts: "Timeouts / team",
      timeoutLength: "Timeout length",
      seconds: (count: number) => `${count} s`,
      changeover: "Changeover between sets",
      // Stepper buttons, read out by screen readers: "Decrease points to win".
      decrease: (field: string) => `Decrease ${field.toLocaleLowerCase()}`,
      increase: (field: string) => `Increase ${field.toLocaleLowerCase()}`,
    },

    // The Pools tab (RALLY-79).
    pools: {
      // A pool's eyebrow: "POOL A".
      label: (name: string) => name.toLocaleUpperCase(),
      poolName: "Pool name",
      teams: "Teams",
      poolFormat: "Pool format",
      formats: { NORMAL: "Normal", CROSS_POOL: "Cross-pool" },
      deletePool: (name: string) => `Delete ${name}`,
      // A collapsed pool: "Normal · 6 teams · 2 sets to 25, cap 27".
      summary: (format: string, teams: number, sets: number, points: number, cap: number | null) =>
        `${format} · ${teams} ${teams === 1 ? "team" : "teams"} · ${sets} ${sets === 1 ? "set" : "sets"} to ${points}, ${cap === null ? "no cap" : `cap ${cap}`}`,
      addPool: "Add pool",
      save: "Save",
      assignTeams: "Assign teams",
      saved: "Pools saved",
      // Under Add pool: whether the pools' sizes fit the teams.
      allPlaced: (teams: number) => `All ${teams} teams have a spot in a pool`,
      removeSpots: (spots: number, teams: number, extra: number) =>
        `Pools have ${spots} spots for ${teams} teams. Remove ${extra}.`,
      addSpots: (spots: number, teams: number, missing: number) =>
        `Pools have ${spots} spots for ${teams} teams. Add ${missing} more.`,
      needTeams: "Pools need at least 2 registered teams.",
      crossPoolNeedsTwo: "Cross-pool needs at least 2 pools.",
      // Under a pool's field, before saving.
      problems: {
        nameBlank: "Give this pool a name.",
        nameTooLong: "A pool name can be up to 30 characters.",
        nameTaken: "Another pool already has this name.",
        tooFewTeams: "A pool needs at least 2 teams.",
        tooManyTeams: "A pool can't have more teams than are registered.",
      },
    },

    // Switching every pool's format at once (3b).
    formatSheet: {
      title: (format: string) => `Switch all pools to ${format}?`,
      oneOther: (pool: string, format: string) =>
        `Every pool in a division uses the same format. ${pool} will also switch to ${format}.`,
      others: (count: number, format: string) =>
        `Every pool in a division uses the same format. The other ${count} pools will also switch to ${format}.`,
      confirm: "Switch all pools",
      keep: (format: string) => `Keep ${format}`,
    },

    // Saving pools that change sizes or the number of pools (A14).
    clearAssignment: {
      title: "Change the pools?",
      message: "This clears the team assignments, so you'll assign teams again.",
      confirm: "Save and clear",
      cancel: "Cancel",
    },

    // Assign teams (RALLY-79).
    assign: {
      title: "Assign teams",
      // "4v4 Co-ed C / C+ · 12 teams"
      subtitle: (division: string, teams: number) =>
        `${division} · ${teams} ${teams === 1 ? "team" : "teams"}`,
      // A pool's header: "Normal · 6 teams"
      poolDetail: (format: string, teams: number) =>
        `${format} · ${teams} ${teams === 1 ? "team" : "teams"}`,
      seed: "SEED",
      team: "TEAM",
      save: "Save",
      saved: "Teams saved",
      newDraft: "Teams changed since the last save, so this is a new draft.",
      dropHere: "Drop here",
      // Read out by screen readers: "Spike Lee, seed 3 in Pool A".
      row: (team: string, seed: number, pool: string) => `${team}, seed ${seed} in ${pool}`,
      dragHint: "Drag the handle to move this team.",
      moveUp: "Move up",
      moveDown: "Move down",
      swapInto: (pool: string) => `Swap into ${pool}`,
      // Announced after a move: "Spike Lee is now seed 2 in Pool B".
      moved: (team: string, seed: number, pool: string) => `${team} is now seed ${seed} in ${pool}`,
      notReady: "Save pools whose sizes add up to the registered teams before assigning teams.",
      backToPools: "Back to Pools",
    },

    // Leaving Assign teams without saving (B8).
    leaveSheet: {
      title: "Leave without saving?",
      message:
        "Your changes to pools and seeds haven't been saved. If you go back to Pools now, they'll be lost.",
      leave: "Leave without saving",
      keep: "Keep editing",
    },

    // The Playoffs tab (RALLY-81).
    playoffs: {
      // "12 teams in 2 pools"
      subtitle: (teams: number, pools: number) =>
        `${teams} ${teams === 1 ? "team" : "teams"} in ${pools} ${pools === 1 ? "pool" : "pools"}`,
      name: "Playoff name",
      teamsToPlayoffs: "Teams to playoffs",
      thirdPlace: "Third place game",
      thirdPlaceDetail: "Semifinal losers play for bronze",
      bracket: "BRACKET",
      columns: {
        ROUND_OF_16: "ROUND OF 16",
        QUARTERFINAL: "QUARTERS",
        SEMIFINAL: "SEMIS",
        FINAL: "FINALS",
      },
      final: "FINAL",
      thirdPlaceLabel: "3RD PLACE",
      // A seed the pools can't fill yet.
      unknownSeed: "—",
      // Read out by screen readers: "Quarterfinals match 1: A1 against B4".
      matchLabel: (round: string, match: number, top: string, bottom: string) =>
        `${round} match ${match}: ${top} against ${bottom}`,
      formatByRound: "MATCH FORMAT BY ROUND",
      // "Quarterfinals · 4 games"
      roundRow: (round: string, games: number) =>
        `${round} · ${games} ${games === 1 ? "game" : "games"}`,
      editFormat: "Edit format",
      editFormatLabel: (round: string) => `Edit the ${round} format`,
      save: "Save",
      saved: "Playoffs saved",
      needTeams: "Playoffs need at least 2 registered teams.",
      problems: {
        nameBlank: "Give the playoff a name.",
        nameTooLong: "A playoff name can be up to 40 characters.",
      },
    },

    rounds: {
      ROUND_OF_16: "Round of 16",
      QUARTERFINAL: "Quarterfinals",
      SEMIFINAL: "Semifinals",
      FINAL: "Finals",
    },

    // Edit one playoff round's format (RALLY-81).
    roundFormat: {
      // "Gold bracket · 4 games"
      subtitle: (playoff: string, games: number) =>
        `${playoff} · ${games} ${games === 1 ? "game" : "games"}`,
      save: "Save",
      saved: "Format saved",
      notFound: "This playoff round couldn't be found.",
    },
  },

  // The registered teams and their players (RALLY-53), in order of registration.
  teamList: {
    title: "Registered teams",
    // "Registered teams (10/15)"
    titleWithCount: (registered: number, max: number) => `Registered teams (${registered}/${max})`,
    subtitle: (tournament: string) => `${tournament} · in order of registration`,
    back: "Back to the tournament",
    loading: "Loading the teams…",
    retry: "Try again",
    noDivisions: "This tournament has no divisions yet.",
    // A division's header when there are several: "6v6 Co-ed B · 2 / 15"
    divisionCount: (registered: number, max: number) => `${registered} / ${max}`,
    players: (count: number) => `${count} ${count === 1 ? "player" : "players"}`,
    captain: (name: string) => `${name}, captain`,
    paid: "Paid",
    unpaid: "Unpaid",
    saving: "Saving…",
    paidAction: (team: string, paid: boolean) => `Mark ${team} as ${paid ? "paid" : "unpaid"}`,
    markPaidTitle: (team: string) => `Mark “${team}” as paid?`,
    markPaidMessage:
      "Payment is handled outside Rally. Only mark this once you have received it. You can undo this later.",
    markUnpaidTitle: (team: string) => `Mark “${team}” as unpaid?`,
    markUnpaidMessage: (date: string) =>
      `It was marked paid on ${date}. Use this if it was marked paid by mistake.`,
    markUnpaidMessageWithoutDate: "This team is marked as paid. You can mark it paid again later.",
    confirmPaid: "Mark as paid",
    confirmUnpaid: "Mark as unpaid",
    cancel: "Cancel",
    // A spot no team has taken yet.
    empty: "Empty spot",
    openTeam: (team: string) => `Open ${team}'s page`,
  },

  // A team's page (RALLY-46), with the captain's join requests (RALLY-38).
  teamPage: {
    back: "Back",
    loading: "Loading the team…",
    retry: "Try again",
    // "VERDUN WINTER CUP · 6V6 CO-ED B"
    label: (tournament: string, division: string) =>
      `${tournament} · ${division}`.toLocaleUpperCase(),
    players: (count: number) => `${count} ${count === 1 ? "player" : "players"}`,
    youreCaptain: "You're the captain",
    youreOnIt: "You're on this team",
    paid: "Paid",
    unpaid: "Unpaid",
    openTitle: "Open to join requests",
    openDetail: "You can change this anytime",
    closedDetail: "Players can't ask to join",
    requests: (count: number) => `Requests · ${count}`,
    accept: "Accept",
    decline: "Decline",
    acceptLabel: (name: string) => `Accept ${name}`,
    declineLabel: (name: string) => `Decline ${name}`,
    roster: (count: number) => `Roster · ${count}`,
    you: (name: string) => `${name} (you)`,
    captain: "Captain",
    askToJoin: "Ask to join",
    requested: "Requested · waiting for the captain",
    declined: "The captain declined your last request. You can ask again.",
    closedToRequests: "This team isn't taking join requests",
    signUpsClosed: "Sign-ups for this tournament are closed",
    onAnotherTeam: "You're on another team in this tournament",
    // Leaving the team.
    leave: "Leave team",
    leaveTitle: (team: string) => `Leave ${team}?`,
    leaveMessage:
      "You'll no longer be on this team. You can still sign up or ask to join another team while sign-ups are open.",
    leaveCaptainMessage: (next: string) =>
      `You'll no longer be on this team, and ${next} will become its captain.`,
    // Once sign-ups close, leaving is for good: they can't sign up or join another team.
    leaveClosedMessage:
      "Sign-ups for this tournament are closed. If you leave this team, you won't be able to join another team or sign up for this tournament again. Are you sure you want to leave?",
    leaveClosedCaptainMessage: (next: string) =>
      `Sign-ups for this tournament are closed. If you leave this team, you won't be able to join another team or sign up for this tournament again, and ${next} will become its captain. Are you sure you want to leave?`,
    leaving: "Leaving…",
    cancel: "Cancel",
    onlyPlayer:
      "You're the only player, so you can't leave this team. To drop out, the team has to withdraw from the tournament.",
    rostersLocked: "The tournament has started, so this roster is locked.",
    // Removing a player.
    remove: "Remove",
    removeLabel: (name: string) => `Remove ${name}`,
    removeTitle: (name: string) => `Remove ${name}?`,
    removeMessage: (name: string, team: string) =>
      `${name} will no longer be on ${team}. They can ask to join again while sign-ups are open.`,
    removeClosedMessage: (name: string, team: string) =>
      `Sign-ups for this tournament are closed. If you remove ${name}, they'll no longer be on ${team} and won't be able to join a team in this tournament again.`,
    removing: "Removing…",
  },

  // "Join a team" (RALLY-38): the teams taking requests, by division.
  joinTeam: {
    title: "Join a team",
    back: "Back to the tournament",
    loading: "Loading the teams…",
    retry: "Try again",
    all: "All",
    players: (count: number) => `${count} ${count === 1 ? "player" : "players"}`,
    askToJoin: "Ask to join",
    askToJoinLabel: (team: string) => `Ask to join ${team}`,
    requested: "Requested",
    noTeams: "No teams are taking join requests yet.",
    inviteOnly: (count: number) =>
      count === 1 ? "1 other team is invite only" : `${count} other teams are invite only`,
    alreadyOnTeam: "You're already on a team in this tournament.",
    createInstead: "None fit? Create a team",
  },

  // The "Ask to join" sheet (RALLY-38).
  askToJoin: {
    title: (team: string) => `Ask to join ${team}?`,
    detail: (division: string, captain: string) => `${division} · Captain ${captain}`,
    message: "Message (optional)",
    placeholder: "Position, level, when you can play…",
    note: "The captain accepts or declines. If a team accepts you, your other requests in this tournament are cancelled.",
    send: "Send request",
    sending: "Sending…",
    close: "Close",
  },

  // The "Sign up" sheet: create a team or join one.
  signUpChoice: {
    title: "Sign up",
    close: "Close",
    create: "Create a team",
    createDetail: "You'll be the captain",
    join: "Join a team",
    joinDetail: "Ask a captain to add you",
    note: "You can be on only one team in this tournament.",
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
