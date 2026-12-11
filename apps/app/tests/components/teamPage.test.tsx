// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";
import type { User } from "firebase/auth";
import { TeamPageScreen } from "@/components/tournaments/teams/teamPageScreen";
import { ApiError, type RallyUser } from "@/lib/api";
import {
  answerJoinRequest,
  askToJoinTeam,
  getTeamPage,
  setTeamOpen,
  type TeamPage,
} from "@/lib/tournaments";
import { useSession } from "@/lib/session";
import { fakeSession } from "../fake-session";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() },
}));
jest.mock("@/lib/session", () => ({ useSession: jest.fn() }));
jest.mock("@/lib/tournaments", () => ({
  ...jest.requireActual("@/lib/tournaments"),
  getTeamPage: jest.fn(),
  setTeamOpen: jest.fn(),
  askToJoinTeam: jest.fn(),
  answerJoinRequest: jest.fn(),
}));

// "Spike Lee" in Verdun Winter Cup, Co-ed B: Alex D. captains, Sam K. plays.
// As seen by Chloé, who isn't on a team and can ask to join.
const forPlayer: TeamPage = {
  id: "team1",
  name: "Spike Lee",
  openToJoinRequests: true,
  tournament: { id: "t1", name: "Verdun Winter Cup" },
  division: { id: "d1", name: "6v6 Co-ed B" },
  signUps: "OPEN",
  rostersLocked: false,
  players: [
    { id: "alex", displayName: "Alex D.", isCaptain: true },
    { id: "sam", displayName: "Sam K.", isCaptain: false },
  ],
  viewer: {
    isCaptain: false,
    isMember: false,
    onATeamHere: false,
    request: null,
    canAskToJoin: true,
  },
};

// As seen by Alex, its captain, with two waiting requests.
const forCaptain: TeamPage = {
  ...forPlayer,
  paid: true,
  viewer: {
    isCaptain: true,
    isMember: true,
    onATeamHere: true,
    request: null,
    canAskToJoin: false,
  },
  requests: [
    {
      id: "r1",
      player: { id: "chloe", displayName: "Chloé M." },
      message: "Libero, free all day",
      createdAt: "2027-10-20T12:00:00.000Z",
    },
    {
      id: "r2",
      player: { id: "tom", displayName: "Tom G." },
      message: null,
      createdAt: "2027-10-20T13:00:00.000Z",
    },
  ],
};

const signedInAs = (id: string) =>
  jest
    .mocked(useSession)
    .mockReturnValue(fakeSession({ user: {} as User, account: { id } as RallyUser }));

const show = async (team: TeamPage) => {
  jest.mocked(getTeamPage).mockResolvedValue(team);
  await render(<TeamPageScreen id="t1" teamId="team1" />);
  await screen.findByRole("header", { name: "Spike Lee" });
};

beforeEach(() => {
  signedInAs("chloe");
  jest.mocked(getTeamPage).mockReset();
  jest.mocked(setTeamOpen).mockReset();
  jest.mocked(askToJoinTeam).mockReset();
  jest.mocked(answerJoinRequest).mockReset();
});

// ---------- What anyone sees (RALLY-46) ----------

it("shows the tournament, division, team and roster with its captain", async () => {
  await show(forPlayer);

  expect(getTeamPage).toHaveBeenCalledWith(expect.anything(), "t1", "team1");
  expect(screen.getByText("VERDUN WINTER CUP · 6V6 CO-ED B")).toBeOnTheScreen();
  expect(screen.getByText("2 players")).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "ROSTER · 2" })).toBeOnTheScreen();
  expect(screen.getByText("Alex D.")).toBeOnTheScreen();
  expect(screen.getByText("Sam K.")).toBeOnTheScreen();
  expect(screen.getByText("Captain")).toBeOnTheScreen();
});

it("doesn't show a player the captain's switch or requests", async () => {
  await show(forPlayer);

  expect(screen.queryByText("Open to join requests")).not.toBeOnTheScreen();
  expect(screen.queryByText(/REQUESTS/)).not.toBeOnTheScreen();
});

it("marks the viewer in the roster and hides Ask to join from its players", async () => {
  signedInAs("sam");
  await show({
    ...forPlayer,
    viewer: { ...forPlayer.viewer, isMember: true, onATeamHere: true, canAskToJoin: false },
  });

  expect(screen.getByText("Sam K. (you)")).toBeOnTheScreen();
  expect(screen.getByText("2 players · You're on this team")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Ask to join" })).not.toBeOnTheScreen();
});

it("opens a teammate's profile from the roster", async () => {
  await show(forPlayer);

  await userEvent.press(screen.getByText("Alex D."));

  expect(router.push).toHaveBeenLastCalledWith("/players/alex");
});

it("opens the viewer's own, editable profile from their name in the roster", async () => {
  signedInAs("sam");
  await show({
    ...forPlayer,
    viewer: { ...forPlayer.viewer, isMember: true, onATeamHere: true, canAskToJoin: false },
  });

  await userEvent.press(screen.getByText("Sam K. (you)"));

  expect(router.push).toHaveBeenLastCalledWith("/profile");
});

it("lets the captain open a requester's profile without answering the request", async () => {
  signedInAs("alex");
  await show(forCaptain);

  await userEvent.press(screen.getByText("Chloé M."));

  expect(router.push).toHaveBeenLastCalledWith("/players/chloe");
  expect(answerJoinRequest).not.toHaveBeenCalled();
});

it("doesn't offer to try again for a team that doesn't exist", async () => {
  jest.mocked(getTeamPage).mockRejectedValue(new ApiError(404, "Team not found."));
  await render(<TeamPageScreen id="t1" teamId="team1" />);

  expect(await screen.findByText("Team not found.")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Try again" })).not.toBeOnTheScreen();
});

// ---------- Asking to join (RALLY-38) ----------

it("sends a request with a message, then shows it is waiting", async () => {
  jest.mocked(askToJoinTeam).mockResolvedValue({ id: "r9", status: "PENDING" });
  await show(forPlayer);
  jest.mocked(getTeamPage).mockResolvedValue({
    ...forPlayer,
    viewer: { ...forPlayer.viewer, request: { id: "r9", status: "PENDING" }, canAskToJoin: false },
  });

  await userEvent.press(screen.getByRole("button", { name: "Ask to join" }));
  expect(screen.getByRole("header", { name: "Ask to join Spike Lee?" })).toBeOnTheScreen();
  expect(screen.getByText("6v6 Co-ed B · Captain Alex D.")).toBeOnTheScreen();
  await userEvent.type(
    screen.getByLabelText("Message (optional)"),
    "  Setter, played B+ last season ",
  );
  await userEvent.press(screen.getByRole("button", { name: "Send request" }));

  expect(askToJoinTeam).toHaveBeenCalledWith(
    expect.anything(),
    "t1",
    "team1",
    "Setter, played B+ last season",
  );
  expect(await screen.findByText("Requested · waiting for the captain")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Ask to join" })).not.toBeOnTheScreen();
});

it("keeps the message and says why when the server refuses", async () => {
  jest
    .mocked(askToJoinTeam)
    .mockRejectedValue(new ApiError(409, "This team isn't taking join requests."));
  await show(forPlayer);

  await userEvent.press(screen.getByRole("button", { name: "Ask to join" }));
  await userEvent.type(screen.getByLabelText("Message (optional)"), "Libero");
  await userEvent.press(screen.getByRole("button", { name: "Send request" }));

  expect(await screen.findByText("This team isn't taking join requests.")).toBeOnTheScreen();
  expect(screen.getByLabelText("Message (optional)")).toHaveDisplayValue("Libero");
  // The page is fetched again, since the team changed.
  expect(getTeamPage).toHaveBeenCalledTimes(2);
});

it("lets a declined player ask again", async () => {
  await show({
    ...forPlayer,
    viewer: { ...forPlayer.viewer, request: { id: "r1", status: "DECLINED" } },
  });

  expect(
    screen.getByText("The captain declined your last request. You can ask again."),
  ).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Ask to join" })).toBeOnTheScreen();
});

it.each([
  [
    "they are on another team",
    { onATeamHere: true, canAskToJoin: false },
    {},
    "You're on another team in this tournament",
  ],
  [
    "sign-ups are closed",
    { canAskToJoin: false },
    { signUps: "CLOSED" as const },
    "Sign-ups for this tournament are closed",
  ],
  [
    "the team is closed",
    { canAskToJoin: false },
    { openToJoinRequests: false },
    "This team isn't taking join requests",
  ],
])("says why a player can't ask when %s", async (_, viewer, team, message) => {
  await show({ ...forPlayer, ...team, viewer: { ...forPlayer.viewer, ...viewer } });

  expect(screen.getByText(message)).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Ask to join" })).not.toBeOnTheScreen();
});

// ---------- What the captain sees ----------

it("shows the captain the waiting requests with their messages", async () => {
  signedInAs("alex");
  await show(forCaptain);

  expect(screen.getByText("2 players · You're the captain")).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "REQUESTS · 2" })).toBeOnTheScreen();
  expect(screen.getByText("Chloé M.")).toBeOnTheScreen();
  expect(screen.getByText("“Libero, free all day”")).toBeOnTheScreen();
  expect(screen.getByText("Tom G.")).toBeOnTheScreen();
  expect(screen.getByText("Alex D. (you)")).toBeOnTheScreen();
});

it("shows the captain their team's paid status read-only", async () => {
  signedInAs("alex");
  await show(forCaptain);

  expect(screen.getByTestId("member-payment-summary")).toHaveStyle({
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  });
  expect(screen.getByText("2 players · You're the captain")).toBeOnTheScreen();
  expect(screen.getByText("Paid")).toBeOnTheScreen();
  expect(screen.queryByText(/Marked paid on/)).not.toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: /paid status/i })).not.toBeOnTheScreen();
});

it("shows an ordinary player their own team's unpaid status read-only", async () => {
  signedInAs("sam");
  await show({
    ...forPlayer,
    paid: false,
    viewer: { ...forPlayer.viewer, isMember: true, onATeamHere: true, canAskToJoin: false },
  });

  expect(screen.getByTestId("member-payment-summary")).toHaveStyle({
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  });
  expect(screen.getByText("2 players · You're on this team")).toBeOnTheScreen();
  expect(screen.getByText("Unpaid")).toBeOnTheScreen();
  expect(screen.queryByText(/Marked paid on/)).not.toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: /paid status/i })).not.toBeOnTheScreen();
});

it("does not show another team's paid status to an outsider", async () => {
  await show({ ...forPlayer, paid: true });

  expect(screen.getByTestId("member-payment-summary")).toBeOnTheScreen();
  expect(screen.queryByText("Paid")).not.toBeOnTheScreen();
});

it("hides the requests card when nobody is waiting", async () => {
  signedInAs("alex");
  await show({ ...forCaptain, requests: [] });

  expect(screen.queryByText(/REQUESTS/)).not.toBeOnTheScreen();
});

it.each([
  ["accepts", "Accept Chloé M.", "accept"],
  ["declines", "Decline Chloé M.", "decline"],
])("%s a request, then fetches the team again", async (_, label, choice) => {
  signedInAs("alex");
  jest.mocked(answerJoinRequest).mockResolvedValue({ id: "r1", status: "ACCEPTED" });
  await show(forCaptain);

  await userEvent.press(screen.getByRole("button", { name: label }));

  expect(answerJoinRequest).toHaveBeenCalledWith(expect.anything(), "t1", "team1", "r1", choice);
  expect(getTeamPage).toHaveBeenCalledTimes(2);
});

it("says why when answering fails", async () => {
  signedInAs("alex");
  jest
    .mocked(answerJoinRequest)
    .mockRejectedValue(
      new ApiError(409, "This request was cancelled: the player is on another team now."),
    );
  await show(forCaptain);

  await userEvent.press(screen.getByRole("button", { name: "Accept Chloé M." }));

  expect(
    await screen.findByText("This request was cancelled: the player is on another team now."),
  ).toBeOnTheScreen();
});

it("turns join requests off and shows the server's answer", async () => {
  signedInAs("alex");
  jest.mocked(setTeamOpen).mockResolvedValue({ ...forCaptain, openToJoinRequests: false });
  await show(forCaptain);

  const toggle = screen.getByRole("switch", { name: "Open to join requests" });
  expect(toggle).toHaveProp("value", true);
  // A switch reports its new value; userEvent can't flip one.
  fireEvent(toggle, "valueChange", false);

  expect(setTeamOpen).toHaveBeenCalledWith(expect.anything(), "t1", "team1", false);
  expect(await screen.findByText("Players can't ask to join")).toBeOnTheScreen();
});

it("keeps the switch as it was when the change fails", async () => {
  signedInAs("alex");
  jest.mocked(setTeamOpen).mockRejectedValue(new ApiError(500, "Server error."));
  await show(forCaptain);

  fireEvent(screen.getByRole("switch", { name: "Open to join requests" }), "valueChange", false);

  expect(await screen.findByText("Server error.")).toBeOnTheScreen();
  expect(screen.getByRole("switch", { name: "Open to join requests" })).toHaveProp("value", true);
});
