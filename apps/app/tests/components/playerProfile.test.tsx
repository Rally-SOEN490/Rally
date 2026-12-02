// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { render, screen, userEvent, within } from "@testing-library/react-native";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import type { User } from "firebase/auth";
import { PlayerProfileScreen } from "@/components/players/playerProfileScreen";
import { ApiError, getPlayerProfile, type PlayerProfile } from "@/lib/api";
import { useSession } from "@/lib/session";
import { fakeSession } from "../fake-session";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() },
}));
jest.mock("expo-linking", () => ({ openURL: jest.fn().mockResolvedValue(true) }));
jest.mock("@/lib/session", () => ({ useSession: jest.fn() }));
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  getPlayerProfile: jest.fn(),
}));

const badge = (key: string, name: string) => ({
  key,
  name,
  tier: "Gold",
  description: `${name} description`,
  imageUrl: null,
  image: "badge-gold-placeholder",
  receivedCount: 3,
  awardedAt: "2026-10-17T12:00:00.000Z",
});

// Léa has filled in everything.
const lea: PlayerProfile = {
  id: "lea",
  displayName: "Léa R.",
  profilePhotoUrl: null,
  lookingForTeam: true,
  thoughtText: "Setter, free on weekends",
  instagramUrl: "https://www.instagram.com/lea.r/",
  facebookUrl: "https://facebook.com/lea.rousseau",
  interests: {
    formats: ["indoor-6s", "beach-2s"],
    positions: ["setter"],
    clubs: ["ckvc"],
    other: [],
  },
  shownBadges: [badge("champion", "Champion"), badge("streak", "Streak")],
};

// Tom has only a name.
const tom: PlayerProfile = {
  id: "tom",
  displayName: "Tom G.",
  profilePhotoUrl: null,
  lookingForTeam: false,
  thoughtText: null,
  instagramUrl: null,
  facebookUrl: null,
  interests: { formats: [], positions: [], clubs: [], other: [] },
  shownBadges: [],
};

const show = async (profile: PlayerProfile) => {
  jest.mocked(getPlayerProfile).mockResolvedValue(profile);
  await render(<PlayerProfileScreen id={profile.id} />);
  await screen.findByRole("header", { name: profile.displayName });
};

beforeEach(() => {
  jest.mocked(useSession).mockReturnValue(fakeSession({ user: {} as User }));
  jest.mocked(getPlayerProfile).mockReset();
  jest.mocked(router.replace).mockClear();
  jest.mocked(router.canGoBack).mockReturnValue(true);
});

it("shows the player's name, message and team status", async () => {
  await show(lea);

  expect(getPlayerProfile).toHaveBeenCalledWith(expect.anything(), "lea");
  expect(screen.getByText("Setter, free on weekends")).toBeOnTheScreen();
  expect(screen.getByTestId("looking-for-team-badge")).toBeOnTheScreen();
});

it("shows their photo when they have one, and the placeholder otherwise", async () => {
  await show({ ...lea, profilePhotoUrl: "https://signed.example/lea.png" });

  expect(screen.getByLabelText("Léa R.'s profile photo")).toHaveProp("source", {
    uri: "https://signed.example/lea.png",
  });

  await show(tom);
  expect(screen.queryByLabelText("Tom G.'s profile photo")).not.toBeOnTheScreen();
});

it("shows their connected social accounts with usernames, and opens them", async () => {
  await show(lea);

  expect(screen.getByText("@lea.r")).toBeOnTheScreen();
  expect(screen.getByText("@lea.rousseau")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("link", { name: "Instagram, @lea.r" }));
  expect(Linking.openURL).toHaveBeenCalledWith("https://www.instagram.com/lea.r/");
  await userEvent.press(screen.getByRole("link", { name: "Facebook, @lea.rousseau" }));
  expect(Linking.openURL).toHaveBeenCalledWith("https://facebook.com/lea.rousseau");
  expect(router.push).not.toHaveBeenCalledWith("/settings");
});

it("shows a Facebook profile.php link without a made-up username", async () => {
  await show({ ...lea, facebookUrl: "https://www.facebook.com/profile.php?id=100012345" });

  const facebook = screen.getByRole("link", { name: "Facebook profile" });
  expect(within(facebook).getByText("Facebook")).toBeOnTheScreen();
  expect(screen.queryByText(/profile\.php/)).not.toBeOnTheScreen();
});

it("shows only the accounts they connected, without 'Not connected' placeholders", async () => {
  await show({ ...lea, facebookUrl: null });

  expect(screen.getByRole("link", { name: "Instagram, @lea.r" })).toBeOnTheScreen();
  expect(screen.queryByText("Facebook")).not.toBeOnTheScreen();
  expect(screen.queryByText(/not connected/i)).not.toBeOnTheScreen();
});

it("shows a stats summary as unknown until results are recorded, never made-up numbers", async () => {
  await show(lea);

  for (const label of ["Matches", "Wins", "Top 4", "Events"]) {
    const stat = screen.getByLabelText(`${label}: not available yet`);
    expect(within(stat).getByText("—")).toBeOnTheScreen();
    expect(within(stat).getByText(label)).toBeOnTheScreen();
  }
});

it("shows the awards they chose, with details on tap", async () => {
  await show(lea);

  expect(screen.getByRole("button", { name: "Champion badge" })).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Streak badge" }));
  expect(await screen.findByText("Streak description")).toBeOnTheScreen();
});

it("shows their interests three at a time, read-only", async () => {
  await show(lea);

  expect(screen.getByText("Interested in")).toBeOnTheScreen();
  expect(screen.getByText("Indoor 6s")).toBeOnTheScreen();
  expect(screen.getByText("Beach 2s")).toBeOnTheScreen();
  expect(screen.getByText("Setter")).toBeOnTheScreen();
  expect(screen.queryByText("CKVC")).not.toBeOnTheScreen();

  await userEvent.press(screen.getByRole("button", { name: "Show 1 more interests" }));

  expect(screen.getByText("CKVC")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Indoor 6s" })).not.toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Add interest" })).not.toBeOnTheScreen();
});

it("has nothing to edit: no photo, thought or Settings controls", async () => {
  await show(lea);

  expect(screen.queryByRole("button", { name: /photo/i })).not.toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: /thought/i })).not.toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Open settings" })).not.toBeOnTheScreen();
  expect(screen.queryByRole("switch")).not.toBeOnTheScreen();
});

it("handles a player who has filled in nothing but their name", async () => {
  await show(tom);

  expect(screen.queryByText("Your thought")).not.toBeOnTheScreen();
  expect(screen.queryByTestId("looking-for-team-badge")).not.toBeOnTheScreen();
  expect(screen.queryByRole("link")).not.toBeOnTheScreen();
  expect(screen.getByText("No awards yet.")).toBeOnTheScreen();
  expect(screen.getByText("No interests added yet.")).toBeOnTheScreen();
});

it("shows a loading message, then the profile", async () => {
  jest.mocked(getPlayerProfile).mockReturnValue(new Promise(() => {}));
  await render(<PlayerProfileScreen id="lea" />);

  expect(screen.getByText("Loading the profile…")).toBeOnTheScreen();
});

it("says the player wasn't found, without offering to try again", async () => {
  jest.mocked(getPlayerProfile).mockRejectedValue(new ApiError(404, "Player not found."));
  await render(<PlayerProfileScreen id="gone" />);

  expect(await screen.findByText("Player not found.")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Try again" })).not.toBeOnTheScreen();
});

it("offers to try again after a failure, and loads on retry", async () => {
  jest
    .mocked(getPlayerProfile)
    .mockRejectedValueOnce(new ApiError(0, "Can't reach the Rally server."))
    .mockResolvedValueOnce(lea);
  await render(<PlayerProfileScreen id="lea" />);

  await userEvent.press(await screen.findByRole("button", { name: "Try again" }));

  expect(await screen.findByRole("header", { name: "Léa R." })).toBeOnTheScreen();
});

it("goes back, or to Search when it was opened from a link", async () => {
  await show(lea);
  jest.mocked(router.canGoBack).mockReturnValue(false);

  await userEvent.press(screen.getByRole("button", { name: "Back" }));

  expect(router.replace).toHaveBeenCalledWith("/search");
});
