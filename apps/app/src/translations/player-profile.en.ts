// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// Another player's profile, opened from Search, a roster or a team page.
export const playerProfileCopy = {
  back: "Back",
  loading: "Loading the profile…",
  retry: "Try again",
  // The link on a player's name: "Open Léa R.'s profile"
  openProfile: (name: string) => `Open ${name}'s profile`,
  photo: (name: string) => `${name}'s profile photo`,
  socialLink: (site: string, handle: string | null) =>
    handle ? `${site}, @${handle}` : `${site} profile`,
  matches: "Matches",
  wins: "Wins",
  topFour: "Top 4",
  events: "Events",
  statUnknown: (label: string) => `${label}: not available yet`,
  awards: "Awards",
  noAwards: "No awards yet.",
  interests: "Interested in",
  noInterests: "No interests added yet.",
};
