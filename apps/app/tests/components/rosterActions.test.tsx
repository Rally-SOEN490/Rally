// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { render, screen, userEvent, within } from "@testing-library/react-native";
import { router } from "expo-router";
import type { User } from "firebase/auth";
import { TeamPageScreen } from "@/components/tournaments/teams/teamPageScreen";
import { ApiError, type RallyUser } from "@/lib/api";
import { getTeamPage, leaveTeam, removeTeamPlayer, type TeamPage } from "@/lib/tournaments";
import { useSession } from "@/lib/session";
import { fakeSession } from "../fake-session";

// Leaving a team (RALLY-43) and the captain removing a player (RALLY-41).

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() },
}));
jest.mock("@/lib/session", () => ({ useSession: jest.fn() }));
jest.mock("@/lib/tournaments", () => ({
  ...jest.requireActual("@/lib/tournaments"),
  getTeamPage: jest.fn(),
  leaveTeam: jest.fn(),
  removeTeamPlayer: jest.fn(),
}));

// "Spike Lee": Alex D. captains, then Sam K. and Jules P. joined.
const alex = { id: "alex", displayName: "Alex D.", isCaptain: true };
const sam = { id: "sam", displayName: "Sam K.", isCaptain: false };
const jules = { id: "jules", displayName: "Jules P.", isCaptain: false };

const team = (viewer: Partial<TeamPage["viewer"]>, changes: Partial<TeamPage> = {}): TeamPage => ({
  id: "team1",
  name: "Spike Lee",
  openToJoinRequests: true,
  tournament: { id: "t1", name: "Verdun Winter Cup" },
  division: { id: "d1", name: "6v6 Co-ed B" },
  signUps: "OPEN",
  rostersLocked: false,
  players: [alex, sam, jules],
  viewer: {
    isCaptain: false,
    isMember: true,
    onATeamHere: true,
    request: null,
    canAskToJoin: false,
    ...viewer,
  },
  ...changes,
});
const forCaptain = (changes: Partial<TeamPage> = {}) =>
  team({ isCaptain: true }, { requests: [], ...changes });

const show = async (shown: TeamPage, me: string) => {
  jest
    .mocked(useSession)
    .mockReturnValue(fakeSession({ user: {} as User, account: { id: me } as RallyUser }));
  jest.mocked(getTeamPage).mockResolvedValue(shown);
  await render(<TeamPageScreen id="t1" teamId="team1" />);
  await screen.findByRole("header", { name: "Spike Lee" });
};

const dialog = () => within(screen.getByTestId("confirm-dialog"));

beforeEach(() => {
  jest.mocked(getTeamPage).mockReset();
  jest.mocked(leaveTeam).mockReset();
  jest.mocked(removeTeamPlayer).mockReset();
  jest.mocked(router.replace).mockClear();
});

// ---------- Leaving (RALLY-43) ----------

it("asks before leaving, then goes back to the tournament page", async () => {
  jest.mocked(leaveTeam).mockResolvedValue();
  await show(team({}), "sam");

  await userEvent.press(screen.getByRole("button", { name: "Leave team" }));
  expect(dialog().getByRole("header", { name: "Leave Spike Lee?" })).toBeOnTheScreen();
  expect(
    dialog().getByText(
      "You'll no longer be on this team. You can still sign up or ask to join another team while sign-ups are open.",
    ),
  ).toBeOnTheScreen();
  await userEvent.press(dialog().getByRole("button", { name: "Leave team" }));

  expect(leaveTeam).toHaveBeenCalledWith(expect.anything(), "t1", "team1");
  expect(router.replace).toHaveBeenCalledWith("/tournaments/t1");
});

it("stays on the team when the player cancels", async () => {
  await show(team({}), "sam");

  await userEvent.press(screen.getByRole("button", { name: "Leave team" }));
  await userEvent.press(dialog().getByRole("button", { name: "Cancel" }));

  expect(leaveTeam).not.toHaveBeenCalled();
  expect(screen.queryByTestId("confirm-dialog")).not.toBeOnTheScreen();
});

it("tells the captain who takes over when they leave", async () => {
  await show(forCaptain(), "alex");

  await userEvent.press(screen.getByRole("button", { name: "Leave team" }));

  expect(
    dialog().getByText("You'll no longer be on this team, and Sam K. will become its captain."),
  ).toBeOnTheScreen();
});

it("warns that leaving is for good once sign-ups have closed", async () => {
  await show(team({}, { signUps: "CLOSED" }), "sam");

  await userEvent.press(screen.getByRole("button", { name: "Leave team" }));

  expect(
    dialog().getByText(
      "Sign-ups for this tournament are closed. If you leave this team, you won't be able to join another team or sign up for this tournament again. Are you sure you want to leave?",
    ),
  ).toBeOnTheScreen();
});

it("warns a captain leaving after sign-ups close, and says who takes over", async () => {
  await show(forCaptain({ signUps: "CLOSED" }), "alex");

  await userEvent.press(screen.getByRole("button", { name: "Leave team" }));

  expect(
    dialog().getByText(
      "Sign-ups for this tournament are closed. If you leave this team, you won't be able to join another team or sign up for this tournament again, and Sam K. will become its captain. Are you sure you want to leave?",
    ),
  ).toBeOnTheScreen();
});

it("says why the only player can't leave", async () => {
  await show(forCaptain({ players: [alex] }), "alex");

  expect(screen.queryByRole("button", { name: "Leave team" })).not.toBeOnTheScreen();
  expect(
    screen.getByText(
      "You're the only player, so you can't leave this team. To drop out, the team has to withdraw from the tournament.",
    ),
  ).toBeOnTheScreen();
});

it("keeps the dialog open with the server's reason when leaving fails", async () => {
  jest
    .mocked(leaveTeam)
    .mockRejectedValue(
      new ApiError(409, "This tournament has started, so its rosters are locked."),
    );
  await show(team({}), "sam");

  await userEvent.press(screen.getByRole("button", { name: "Leave team" }));
  await userEvent.press(dialog().getByRole("button", { name: "Leave team" }));

  expect(
    await dialog().findByText("This tournament has started, so its rosters are locked."),
  ).toBeOnTheScreen();
  expect(router.replace).not.toHaveBeenCalled();
});

it("doesn't offer Leave team to someone who isn't on the team", async () => {
  await show(team({ isMember: false, onATeamHere: false, canAskToJoin: true }), "max");

  expect(screen.queryByRole("button", { name: "Leave team" })).not.toBeOnTheScreen();
});

it("says the roster is locked once the tournament has started", async () => {
  await show(team({}, { rostersLocked: true }), "sam");

  expect(screen.queryByRole("button", { name: "Leave team" })).not.toBeOnTheScreen();
  expect(
    screen.getByText("The tournament has started, so this roster is locked."),
  ).toBeOnTheScreen();
});

// ---------- Removing a player (RALLY-41) ----------

it("lets the captain remove anyone but themselves", async () => {
  await show(forCaptain(), "alex");

  expect(screen.getByRole("button", { name: "Remove Sam K." })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Remove Jules P." })).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Remove Alex D." })).not.toBeOnTheScreen();
});

it("asks before removing, then shows the server's updated roster", async () => {
  jest.mocked(removeTeamPlayer).mockResolvedValue(forCaptain({ players: [alex, jules] }));
  await show(forCaptain(), "alex");

  await userEvent.press(screen.getByRole("button", { name: "Remove Sam K." }));
  expect(dialog().getByRole("header", { name: "Remove Sam K.?" })).toBeOnTheScreen();
  expect(
    dialog().getByText(
      "Sam K. will no longer be on Spike Lee. They can ask to join again while sign-ups are open.",
    ),
  ).toBeOnTheScreen();
  await userEvent.press(dialog().getByRole("button", { name: "Remove" }));

  expect(removeTeamPlayer).toHaveBeenCalledWith(expect.anything(), "t1", "team1", "sam");
  expect(await screen.findByRole("header", { name: "ROSTER · 2" })).toBeOnTheScreen();
  expect(screen.queryByText("Sam K.")).not.toBeOnTheScreen();
  expect(screen.queryByTestId("confirm-dialog")).not.toBeOnTheScreen();
});

it("warns the captain that a player removed after sign-ups close can't come back", async () => {
  await show(forCaptain({ signUps: "CLOSED" }), "alex");

  await userEvent.press(screen.getByRole("button", { name: "Remove Sam K." }));

  expect(
    dialog().getByText(
      "Sign-ups for this tournament are closed. If you remove Sam K., they'll no longer be on Spike Lee and won't be able to join a team in this tournament again.",
    ),
  ).toBeOnTheScreen();
});

it("keeps the player and shows why when removing fails", async () => {
  jest
    .mocked(removeTeamPlayer)
    .mockRejectedValue(new ApiError(404, "This player isn't on the team."));
  await show(forCaptain(), "alex");

  await userEvent.press(screen.getByRole("button", { name: "Remove Sam K." }));
  await userEvent.press(dialog().getByRole("button", { name: "Remove" }));

  expect(await dialog().findByText("This player isn't on the team.")).toBeOnTheScreen();
  expect(screen.getByText("Sam K.")).toBeOnTheScreen();
});

it("doesn't let players or anyone else remove", async () => {
  await show(team({}), "sam");

  expect(screen.queryByRole("button", { name: "Remove Jules P." })).not.toBeOnTheScreen();
});

it("hides Remove once the roster is locked", async () => {
  await show(forCaptain({ rostersLocked: true }), "alex");

  expect(screen.queryByRole("button", { name: "Remove Sam K." })).not.toBeOnTheScreen();
});
