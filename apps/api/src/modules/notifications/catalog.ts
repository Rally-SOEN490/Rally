// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// The one list of notification types (RALLY-311). Each type has its settings
// category (or is always on), its text and the screen it opens. Adding a
// notification is one entry here and one notify() call in the code that does
// the action. See docs/architecture/notifications.md.
//
// The text is built when a notification is read, not when it is saved, so a
// change to the wording, or another language later, applies to old ones too.

// The settings categories of RALLY-126 (#148). Each type is in one, or is
// always on (null): no switch turns those off.
export const notificationCategories = [
  "teams",
  "registration",
  "tournament-updates",
  "schedule",
  "scores",
  "results",
  "recommendations",
  "safety",
  "running",
] as const;
export type NotificationCategory = (typeof notificationCategories)[number];

// Where tapping a notification goes, with the ids that screen needs.
export type NotificationTarget =
  | { screen: "events" }
  | { screen: "organizer-application" }
  | { screen: "tournament"; tournamentId: string }
  | { screen: "tournament-teams"; tournamentId: string }
  | { screen: "team"; tournamentId: string; teamId: string };

type TournamentData = { tournamentId: string; tournamentName: string };
type TeamData = TournamentData & { teamId: string; teamName: string };

// What each type saves: ids, names and counts only. Never an email address,
// a birth date or anything else private.
export type NotificationData = {
  "organizer-application-approved": Record<string, never>;
  "organizer-application-declined": Record<string, never>;
  "join-request-received": TeamData & { playerName: string };
  "join-request-accepted": TeamData & { captainName: string };
  "join-request-declined": TeamData;
  "removed-from-team": TeamData & { captainName: string };
  "teammate-left": TeamData & { playerName: string; playerCount: number };
  "team-marked-paid": TeamData;
  "team-registered": TeamData & { divisionName: string; teamCount: number; maxTeams: number };
};
export type NotificationType = keyof NotificationData;

type Entry<T extends NotificationType> = {
  category: NotificationCategory | null;
  title: (data: NotificationData[T]) => string;
  body: (data: NotificationData[T]) => string;
  target: (data: NotificationData[T]) => NotificationTarget;
};

const players = (count: number) => (count === 1 ? "1 player" : `${count} players`);

const teamPage = ({ tournamentId, teamId }: TeamData): NotificationTarget => ({
  screen: "team",
  tournamentId,
  teamId,
});

const tournamentPage = ({ tournamentId }: TournamentData): NotificationTarget => ({
  screen: "tournament",
  tournamentId,
});

export const notificationCatalog: { [T in NotificationType]: Entry<T> } = {
  "organizer-application-approved": {
    category: null,
    title: () => "You're now a Rally organizer",
    body: () => "Your application was approved. You can create tournaments from the Events page.",
    target: () => ({ screen: "events" }),
  },
  "organizer-application-declined": {
    category: null,
    title: () => "About your organizer application",
    body: () => "Your application wasn't approved. Tap for details.",
    target: () => ({ screen: "organizer-application" }),
  },
  "join-request-received": {
    category: "teams",
    title: ({ teamName }) => `Join request for ${teamName}`,
    body: ({ playerName, tournamentName }) =>
      `${playerName} wants to join your team for ${tournamentName}.`,
    target: teamPage,
  },
  "join-request-accepted": {
    category: "teams",
    title: ({ teamName }) => `You're on ${teamName}`,
    body: ({ captainName, tournamentName }) =>
      `${captainName} accepted your request to join for ${tournamentName}.`,
    target: teamPage,
  },
  "join-request-declined": {
    category: "teams",
    title: () => "Join request not accepted",
    body: ({ teamName, tournamentName }) =>
      `${teamName} didn't accept your request to join for ${tournamentName}.`,
    target: tournamentPage,
  },
  "removed-from-team": {
    category: "teams",
    title: ({ teamName }) => `You were removed from ${teamName}`,
    body: ({ captainName, tournamentName }) =>
      `${captainName} removed you from the ${tournamentName} roster.`,
    target: teamPage,
  },
  "teammate-left": {
    category: "teams",
    title: ({ playerName, teamName }) => `${playerName} left ${teamName}`,
    body: ({ tournamentName, playerCount }) =>
      `Your ${tournamentName} roster has ${players(playerCount)} now.`,
    target: teamPage,
  },
  "team-marked-paid": {
    category: "registration",
    title: () => "Payment received",
    body: ({ teamName, tournamentName }) =>
      `The organizer marked ${teamName} as paid for ${tournamentName}.`,
    target: tournamentPage,
  },
  "team-registered": {
    category: "running",
    title: ({ divisionName }) => `New team in ${divisionName}`,
    body: ({ teamName, tournamentName, teamCount, maxTeams }) =>
      `${teamName} registered for ${tournamentName}. ${teamCount} of ${maxTeams} spots taken.`,
    target: ({ tournamentId }) => ({ screen: "tournament-teams", tournamentId }),
  },
};

export const notificationTypes = Object.keys(notificationCatalog) as NotificationType[];

const isNotificationType = (type: string): type is NotificationType =>
  Object.hasOwn(notificationCatalog, type);

// The text and screen of a saved notification. Null for a type that is no
// longer in the list, so an old row can't break the Notifications tab.
export const describeNotification = (type: string, data: unknown) => {
  if (!isNotificationType(type)) return null;
  // Saved by notify() with the data this type asks for.
  const entry = notificationCatalog[type] as Entry<NotificationType>;
  const fields = data as NotificationData[NotificationType];
  return {
    type,
    category: entry.category,
    title: entry.title(fields),
    body: entry.body(fields),
    target: entry.target(fields),
  };
};
