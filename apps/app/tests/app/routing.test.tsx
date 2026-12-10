// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";
import { act, renderRouter } from "expo-router/testing-library";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { Text } from "react-native";
import TabsLayout from "@/app/(tabs)/_layout";
import RootLayout from "@/app/_layout";
import Index from "@/app/index";
import PlayerProfile from "@/app/players/[id]";
import { ApiError, getMyAccount, type RallyUser } from "@/lib/api";
import { auth } from "@/lib/firebase";

jest.mock("firebase/auth", () => ({ onAuthStateChanged: jest.fn(), signOut: jest.fn() }));
jest.mock("@/lib/firebase", () => ({ auth: { currentUser: null } }));
jest.mock("@/lib/api", () => ({ ...jest.requireActual("@/lib/api"), getMyAccount: jest.fn() }));
jest.mock("expo-blur", () => {
  const { View } = jest.requireActual("react-native");
  return { BlurView: (props: object) => <View {...props} /> };
});

jest.mock("@/components/players/playerProfileScreen", () => {
  const { Text } = jest.requireActual("react-native");
  return { PlayerProfileScreen: ({ id }: { id: string }) => <Text>Player profile page {id}</Text> };
});

const account = {
  id: "1",
  displayName: "Sam Lee",
  profilePhotoUrl: null,
  lookingForTeam: false,
  createdAt: "2026-10-17T12:00:00.000Z",
  badges: [],
};

let reportUser: (user: User | null) => void;

beforeEach(() => {
  jest.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
    reportUser = callback as typeof reportUser;
    return jest.fn();
  });
  jest.mocked(getMyAccount).mockResolvedValue(account);
});

// The real layouts and index decide where to go. The other screens are
// replaced by simple placeholders so we can see which one is shown. Like the
// real app, the main screens sit in the (tabs) folder with the nav bar.
const renderApp = (initialUrl = "/") =>
  renderRouter(
    {
      _layout: RootLayout,
      index: Index,
      login: () => <Text>Login screen</Text>,
      "sign-up": () => <Text>Sign up screen</Text>,
      "recover-account": () => <Text>Recover account screen</Text>,
      "verify-email": () => <Text>Verify email screen</Text>,
      "finish-setup": () => <Text>Finish setup screen</Text>,
      "(tabs)/_layout": TabsLayout,
      "(tabs)/home": () => <Text>Home screen</Text>,
      "(tabs)/events": () => <Text>Events screen</Text>,
      "(tabs)/search": () => <Text>Search screen</Text>,
      "(tabs)/notifications": () => <Text>Notifications screen</Text>,
      "(tabs)/profile": () => <Text>Profile screen</Text>,
      settings: () => <Text>Settings screen</Text>,
      "organizer-review": () => <Text>Organizer review screen</Text>,
      "tournaments/new": () => <Text>New tournament screen</Text>,
      "tournaments/[id]/index": () => <Text>Tournament page</Text>,
      "players/[id]": PlayerProfile,
      "tournaments/[id]/game-setup/index": () => <Text>Game set up divisions</Text>,
      "tournaments/[id]/game-setup/[divisionId]/index": () => <Text>Division game set up</Text>,
      "tournaments/[id]/game-setup/[divisionId]/assign": () => <Text>Assign teams</Text>,
      "tournaments/[id]/game-setup/[divisionId]/rounds/[round]": () => <Text>Round format</Text>,
    },
    { initialUrl },
  );

const signedOut = null;
const unverified = { email: "sam@example.com", emailVerified: false } as User;
const verified = { email: "sam@example.com", emailVerified: true } as User;

const allScreens = [
  "Login screen",
  "Sign up screen",
  "Recover account screen",
  "Verify email screen",
  "Finish setup screen",
  "Home screen",
];

it("shows no screen while Firebase is still checking who is signed in", async () => {
  await renderApp();
  for (const name of allScreens) expect(screen.queryByText(name)).not.toBeOnTheScreen();
});

it.each([
  ["signed out", signedOut, "Login screen"],
  ["signed in but not verified", unverified, "Verify email screen"],
  ["signed in and verified", verified, "Home screen"],
])("sends a user who is %s to the right screen", async (_, user, expected) => {
  await renderApp();
  await act(async () => reportUser(user));
  expect(await screen.findByText(expected)).toBeOnTheScreen();
});

it.each([
  ["a signed-out user away from Home", "/home", signedOut, "Login screen"],
  ["an unverified user away from Home", "/home", unverified, "Verify email screen"],
  ["a verified user away from Login", "/login", verified, "Home screen"],
  ["a verified user away from Sign up", "/sign-up", verified, "Home screen"],
  ["a signed-out user away from Verify email", "/verify-email", signedOut, "Login screen"],
  ["a signed-out user away from Profile", "/profile", signedOut, "Login screen"],
  ["a signed-out user away from Events", "/events", signedOut, "Login screen"],
  ["a signed-out user away from Search", "/search", signedOut, "Login screen"],
  ["a signed-out user away from Notifications", "/notifications", signedOut, "Login screen"],
  ["an unverified user away from Events", "/events", unverified, "Verify email screen"],
  ["an unverified user away from Search", "/search", unverified, "Verify email screen"],
  [
    "an unverified user away from Notifications",
    "/notifications",
    unverified,
    "Verify email screen",
  ],
  ["an unverified user away from Profile", "/profile", unverified, "Verify email screen"],
  [
    "a signed-out user away from creating a tournament",
    "/tournaments/new",
    signedOut,
    "Login screen",
  ],
  ["a signed-out user away from a tournament's page", "/tournaments/t1", signedOut, "Login screen"],
  ["a signed-out user away from a player's profile", "/players/2", signedOut, "Login screen"],
  [
    "an unverified user away from a player's profile",
    "/players/2",
    unverified,
    "Verify email screen",
  ],
  [
    "a signed-out user away from Game set up",
    "/tournaments/t1/game-setup/d1",
    signedOut,
    "Login screen",
  ],
])("keeps %s when they type the URL", async (_, url, user, expected) => {
  await renderApp(url);
  await act(async () => reportUser(user));
  expect(await screen.findByText(expected)).toBeOnTheScreen();
});

it.each([
  ["/sign-up", "Sign up screen"],
  ["/recover-account", "Recover account screen"],
])("lets a signed-out user open %s", async (url, expected) => {
  await renderApp(url);
  await act(async () => reportUser(signedOut));
  expect(await screen.findByText(expected)).toBeOnTheScreen();
});

it("lets a verified user open another player's profile", async () => {
  await renderApp("/players/2");
  await act(async () => reportUser(verified));
  expect(await screen.findByText("Player profile page 2")).toBeOnTheScreen();
});

it("shows a player opening their own profile the editable one, in the You tab", async () => {
  await renderApp(`/players/${account.id}`);
  await act(async () => reportUser(verified));
  expect(await screen.findByText("Profile screen")).toBeOnTheScreen();
  expect(screen.queryByText(/Player profile page/)).not.toBeOnTheScreen();
});

it("recognizes the player's own profile when the address is in upper case", async () => {
  const id = "abcdef12-3456-4789-abcd-ef1234567890";
  jest.mocked(getMyAccount).mockResolvedValue({ ...account, id });
  await renderApp(`/players/${id.toUpperCase()}`);
  await act(async () => reportUser(verified));
  expect(await screen.findByText("Profile screen")).toBeOnTheScreen();
  expect(screen.queryByText(/Player profile page/)).not.toBeOnTheScreen();
});

it("lets a verified user open the tournament setup (the API decides who may create)", async () => {
  await renderApp("/tournaments/new");
  await act(async () => reportUser(verified));
  expect(await screen.findByText("New tournament screen")).toBeOnTheScreen();
});

// Reviewers open it from an email, whether or not they use Rally themselves.
it.each([
  ["signed out", signedOut],
  ["signed in but not verified", unverified],
  ["signed in and verified", verified],
])("lets a user who is %s open the organizer review page", async (_, user) => {
  await renderApp("/organizer-review");
  await act(async () => reportUser(user));
  expect(await screen.findByText("Organizer review screen")).toBeOnTheScreen();
});

it("moves you to Login after logging out", async () => {
  await renderApp();
  await act(async () => reportUser(verified));
  expect(await screen.findByText("Home screen")).toBeOnTheScreen();

  await act(async () => reportUser(signedOut));
  expect(await screen.findByText("Login screen")).toBeOnTheScreen();
});

it("moves you from Login to Verify email after signing up", async () => {
  await renderApp();
  await act(async () => reportUser(signedOut));
  expect(await screen.findByText("Login screen")).toBeOnTheScreen();

  await act(async () => reportUser(unverified));
  expect(await screen.findByText("Verify email screen")).toBeOnTheScreen();
});

it("moves you to Home once your email is verified", async () => {
  await renderApp();
  await act(async () => reportUser(unverified));
  expect(await screen.findByText("Verify email screen")).toBeOnTheScreen();

  await act(async () => reportUser(verified));
  expect(await screen.findByText("Home screen")).toBeOnTheScreen();
});

describe("the Rally account", () => {
  it("waits for the account before showing Home", async () => {
    jest.mocked(getMyAccount).mockReturnValue(new Promise(() => {}));
    await renderApp();
    await act(async () => reportUser(verified));

    for (const name of allScreens) expect(screen.queryByText(name)).not.toBeOnTheScreen();
  });

  it("sends a verified user without an account to Finish setup", async () => {
    jest.mocked(getMyAccount).mockResolvedValue(null);
    await renderApp();
    await act(async () => reportUser(verified));

    expect(await screen.findByText("Finish setup screen")).toBeOnTheScreen();
  });

  it.each(["/home", "/events", "/search", "/notifications", "/profile", "/settings"])(
    "keeps a user without an account away from %s",
    async (url) => {
      jest.mocked(getMyAccount).mockResolvedValue(null);
      await renderApp(url);
      await act(async () => reportUser(verified));

      expect(await screen.findByText("Finish setup screen")).toBeOnTheScreen();
    },
  );

  it("keeps a user who has an account away from Finish setup", async () => {
    await renderApp("/finish-setup");
    await act(async () => reportUser(verified));

    expect(await screen.findByText("Home screen")).toBeOnTheScreen();
  });

  describe("when the app is reloaded", () => {
    it.each([
      ["/home", "Home screen"],
      ["/events", "Events screen"],
      ["/search", "Search screen"],
      ["/notifications", "Notifications screen"],
      ["/profile", "Profile screen"],
      ["/settings", "Settings screen"],
    ])("stays on %s", async (url, expected) => {
      await renderApp(url);
      await act(async () => reportUser(verified));

      expect(await screen.findByText(expected)).toBeOnTheScreen();
    });

    it("waits for a slow account, then stays on the screen", async () => {
      let finishLoading!: (loaded: RallyUser) => void;
      jest
        .mocked(getMyAccount)
        .mockReturnValue(new Promise((resolve) => (finishLoading = resolve)));
      await renderApp("/profile");
      await act(async () => reportUser(verified));

      for (const name of [...allScreens, "Profile screen"])
        expect(screen.queryByText(name)).not.toBeOnTheScreen();

      await act(async () => finishLoading(account));

      expect(await screen.findByText("Profile screen")).toBeOnTheScreen();
    });

    it("explains the problem when the account can't be loaded", async () => {
      jest
        .mocked(getMyAccount)
        .mockRejectedValueOnce(new ApiError(0, "Can't reach the Rally server."));
      await renderApp("/profile");
      await act(async () => reportUser(verified));

      expect(await screen.findByText("We can't load your account")).toBeOnTheScreen();
    });
  });

  it.each([
    ["/events", "Events screen"],
    ["/search", "Search screen"],
    ["/notifications", "Notifications screen"],
    ["/profile", "Profile screen"],
    ["/settings", "Settings screen"],
  ] as const)("lets a user with an account open %s", async (url, expected) => {
    await renderApp();
    await act(async () => reportUser(verified));
    expect(await screen.findByText("Home screen")).toBeOnTheScreen();

    await act(async () => router.push(url));
    expect(await screen.findByText(expected)).toBeOnTheScreen();
  });

  describe("when it can't be loaded", () => {
    beforeEach(() => {
      jest
        .mocked(getMyAccount)
        .mockRejectedValueOnce(new ApiError(0, "Can't reach the Rally server."));
    });

    it("explains the problem", async () => {
      await renderApp();
      await act(async () => reportUser(verified));

      expect(await screen.findByText("We can't load your account")).toBeOnTheScreen();
      expect(screen.getByText("Can't reach the Rally server.")).toBeOnTheScreen();
    });

    it("tries again and continues Home", async () => {
      await renderApp();
      await act(async () => reportUser(verified));
      await userEvent.press(await screen.findByRole("button", { name: "Try again" }));

      expect(await screen.findByText("Home screen")).toBeOnTheScreen();
      expect(getMyAccount).toHaveBeenCalledTimes(2);
    });

    it("lets the user log out", async () => {
      await renderApp();
      await act(async () => reportUser(verified));
      await userEvent.press(await screen.findByText("Log out"));

      expect(signOut).toHaveBeenCalledWith(auth);
    });
  });
});

it.each([
  ["/tournaments/t1/game-setup", "Game set up divisions"],
  ["/tournaments/t1/game-setup/d1", "Division game set up"],
  ["/tournaments/t1/game-setup/d1/assign", "Assign teams"],
  ["/tournaments/t1/game-setup/d1/rounds/final", "Round format"],
])("lets a verified user open %s (the API decides who may)", async (url, expected) => {
  await renderApp(url);
  await act(async () => reportUser(verified));
  expect(await screen.findByText(expected)).toBeOnTheScreen();
});

it("lets a verified user open a tournament's page (the API decides what they see)", async () => {
  await renderApp("/tournaments/t1");
  await act(async () => reportUser(verified));
  expect(await screen.findByText("Tournament page")).toBeOnTheScreen();
});
