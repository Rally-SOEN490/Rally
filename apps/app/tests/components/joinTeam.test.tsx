// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { render, screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";
import type { User } from "firebase/auth";
import { JoinTeamScreen } from "@/components/tournaments/teams/joinTeamScreen";
import { ApiError } from "@/lib/api";
import {
  askToJoinTeam,
  getRegisteredTeams,
  type RegisteredTeam,
  type TeamList,
} from "@/lib/tournaments";
import { useSession } from "@/lib/session";
import { fakeSession } from "../fake-session";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() },
}));
jest.mock("@/lib/session", () => ({ useSession: jest.fn() }));
jest.mock("@/lib/tournaments", () => ({
  ...jest.requireActual("@/lib/tournaments"),
  getRegisteredTeams: jest.fn(),
  askToJoinTeam: jest.fn(),
}));

const team = (id: string, name: string, open: boolean, captain: string): RegisteredTeam => ({
  id,
  name,
  openToJoinRequests: open,
  players: [
    { id: `${id}-c`, displayName: captain, isCaptain: true },
    { id: `${id}-p`, displayName: "Sam K.", isCaptain: false },
  ],
});

// Co-ed B: Sunbirds and Net Profits take requests, Kill Bill is invite only.
// Women Open: Ace Ventura takes requests.
const list: TeamList = {
  tournamentName: "Verdun Winter Cup",
  isOrganizer: false,
  myTeamId: null,
  pendingTeamIds: [],
  divisions: [
    {
      id: "coed",
      name: "6v6 Co-ed B",
      maxTeams: 15,
      teams: [
        team("sunbirds", "Sunbirds", true, "Léa R."),
        team("killbill", "Kill Bill", false, "Rémi D."),
        team("netprofits", "Net Profits", true, "Alex D."),
      ],
    },
    {
      id: "women",
      name: "6v6 Women Open",
      maxTeams: 8,
      teams: [team("ace", "Ace Ventura", true, "Nina J.")],
    },
  ],
};

const show = async (shown: TeamList = list) => {
  jest.mocked(getRegisteredTeams).mockResolvedValue(shown);
  await render(<JoinTeamScreen id="t1" />);
  await screen.findByRole("header", { name: "Join a team" });
};

beforeEach(() => {
  jest.mocked(useSession).mockReturnValue(fakeSession({ user: {} as User }));
  jest.mocked(getRegisteredTeams).mockReset();
  jest.mocked(askToJoinTeam).mockReset();
  jest.mocked(router.push).mockClear();
  jest.mocked(router.replace).mockClear();
});

it("lists the teams taking requests by division, and counts the invite-only ones", async () => {
  await show();

  expect(screen.getByText("VERDUN WINTER CUP")).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "6V6 CO-ED B" })).toBeOnTheScreen();
  expect(screen.getByText("Sunbirds")).toBeOnTheScreen();
  expect(screen.getByText("Net Profits")).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "6V6 WOMEN OPEN" })).toBeOnTheScreen();
  expect(screen.getByText("Ace Ventura")).toBeOnTheScreen();
  expect(screen.queryByText("Kill Bill")).not.toBeOnTheScreen();
  expect(screen.getByText("1 other team is invite only")).toBeOnTheScreen();
  expect(screen.getAllByText("2 players")).toHaveLength(3);
});

it("filters by division", async () => {
  await show();

  await userEvent.press(screen.getByRole("radio", { name: "6v6 Women Open" }));

  expect(screen.getByText("Ace Ventura")).toBeOnTheScreen();
  expect(screen.queryByText("Sunbirds")).not.toBeOnTheScreen();
  expect(screen.queryByText(/invite only/)).not.toBeOnTheScreen();

  await userEvent.press(screen.getByRole("radio", { name: "All" }));
  expect(screen.getByText("Sunbirds")).toBeOnTheScreen();
});

it("hides the filters when there is only one division", async () => {
  await show({ ...list, divisions: [list.divisions[0]] });

  expect(screen.queryByRole("radio", { name: "All" })).not.toBeOnTheScreen();
});

it("shows Requested for the teams already asked", async () => {
  await show({ ...list, pendingTeamIds: ["netprofits"] });

  expect(screen.getByText("Requested")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Ask to join Net Profits" })).not.toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Ask to join Sunbirds" })).toBeOnTheScreen();
});

it("asks to join with a message, then shows the team as requested", async () => {
  jest.mocked(askToJoinTeam).mockResolvedValue({ id: "r1", status: "PENDING" });
  await show();
  jest.mocked(getRegisteredTeams).mockResolvedValue({ ...list, pendingTeamIds: ["sunbirds"] });

  await userEvent.press(screen.getByRole("button", { name: "Ask to join Sunbirds" }));
  expect(screen.getByText("6v6 Co-ed B · Captain Léa R.")).toBeOnTheScreen();
  await userEvent.type(screen.getByLabelText("Message (optional)"), "Need a setter?");
  await userEvent.press(screen.getByRole("button", { name: "Send request" }));

  expect(askToJoinTeam).toHaveBeenCalledWith(expect.anything(), "t1", "sunbirds", "Need a setter?");
  expect(await screen.findByText("Requested")).toBeOnTheScreen();
  expect(screen.queryByRole("header", { name: "Ask to join Sunbirds?" })).not.toBeOnTheScreen();
});

it("sends a request without a message", async () => {
  jest.mocked(askToJoinTeam).mockResolvedValue({ id: "r1", status: "PENDING" });
  await show();

  await userEvent.press(screen.getByRole("button", { name: "Ask to join Sunbirds" }));
  await userEvent.press(screen.getByRole("button", { name: "Send request" }));

  expect(askToJoinTeam).toHaveBeenCalledWith(expect.anything(), "t1", "sunbirds", "");
});

it("says why the server refused and fetches the teams again", async () => {
  jest
    .mocked(askToJoinTeam)
    .mockRejectedValue(new ApiError(409, "Sign-ups for this tournament are closed."));
  await show();

  await userEvent.press(screen.getByRole("button", { name: "Ask to join Sunbirds" }));
  await userEvent.press(screen.getByRole("button", { name: "Send request" }));

  expect(await screen.findByText("Sign-ups for this tournament are closed.")).toBeOnTheScreen();
  expect(getRegisteredTeams).toHaveBeenCalledTimes(2);
});

it("closes the sheet without asking", async () => {
  await show();

  await userEvent.press(screen.getByRole("button", { name: "Ask to join Sunbirds" }));
  await userEvent.press(screen.getByRole("button", { name: "Close" }));

  expect(screen.queryByRole("header", { name: "Ask to join Sunbirds?" })).not.toBeOnTheScreen();
  expect(askToJoinTeam).not.toHaveBeenCalled();
});

it("opens a team's page from its name", async () => {
  await show();

  await userEvent.press(screen.getByText("Net Profits"));

  expect(router.push).toHaveBeenCalledWith("/tournaments/t1/teams/netprofits");
});

it("goes to Create a team when none fit", async () => {
  await show();

  await userEvent.press(screen.getByRole("button", { name: "None fit? Create a team" }));

  expect(router.replace).toHaveBeenCalledWith("/tournaments/t1?create=1");
});

it("says so when no team takes requests yet", async () => {
  await show({ ...list, divisions: [{ ...list.divisions[0], teams: [] }] });

  expect(screen.getByText("No teams are taking join requests yet.")).toBeOnTheScreen();
});

it("tells a player who is already on a team", async () => {
  await show({ ...list, myTeamId: "sunbirds" });

  expect(screen.getByText("You're already on a team in this tournament.")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Ask to join Sunbirds" })).not.toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "None fit? Create a team" })).not.toBeOnTheScreen();
});
