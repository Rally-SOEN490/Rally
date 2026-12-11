// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { render, screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";
import type { User } from "firebase/auth";
import { RegisteredTeamsScreen } from "@/components/tournaments/teams/registeredTeamsScreen";
import { ApiError, type RallyUser } from "@/lib/api";
import {
  getRegisteredTeams,
  setRegisteredTeamPaid,
  type TeamList,
  type TeamListDivision,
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
  setRegisteredTeamPaid: jest.fn(),
}));

// Co-ed B has 15 spots and two teams: "Sunbirds" (paid) and "Net Profits".
// Women A has 2 spots and no teams yet.
const coed: TeamListDivision = {
  id: "d1",
  name: "6v6 Co-ed B",
  maxTeams: 15,
  teams: [
    {
      id: "team1",
      name: "Sunbirds",
      paid: true,
      paidAt: "2026-12-09T01:55:00.000Z",
      openToJoinRequests: true,
      players: [
        { id: "u1", displayName: "Maya T.", isCaptain: true },
        { id: "u2", displayName: "Léa R.", isCaptain: false },
      ],
    },
    {
      id: "team2",
      name: "Net Profits",
      paid: false,
      openToJoinRequests: false,
      players: [{ id: "u3", displayName: "Alex D.", isCaptain: true }],
    },
  ],
};
const women: TeamListDivision = { id: "d2", name: "4v4 Women A", maxTeams: 2, teams: [] };

const list = (overrides: Partial<TeamList>): TeamList => ({
  tournamentName: "Verdun Winter Cup",
  isOrganizer: true,
  myTeamId: null,
  pendingTeamIds: [],
  divisions: [coed],
  ...overrides,
});

// What anyone but the organizer gets: the same teams, without `paid`.
const forPlayer = list({
  isOrganizer: false,
  divisions: [
    {
      ...coed,
      teams: coed.teams.map(({ paid: _paid, paidAt: _paidAt, ...team }) => team),
    },
  ],
});

const show = async (shown: TeamList) => {
  jest.mocked(getRegisteredTeams).mockResolvedValue(shown);
  await render(<RegisteredTeamsScreen id="t1" />);
  await screen.findByText("Verdun Winter Cup · in order of registration");
};

beforeEach(() => {
  jest.mocked(useSession).mockReturnValue(fakeSession({ user: {} as User }));
  jest.mocked(getRegisteredTeams).mockReset();
  jest.mocked(setRegisteredTeamPaid).mockReset();
  jest.mocked(router.push).mockClear();
  jest.mocked(router.back).mockClear();
  jest.mocked(router.replace).mockClear();
  jest.mocked(router.canGoBack).mockReturnValue(true);
});

it("shows the count, the teams in order of registration and their players", async () => {
  await show(list({}));

  expect(getRegisteredTeams).toHaveBeenCalledWith(expect.anything(), "t1");
  expect(screen.getByRole("header", { name: "Registered teams (2/15)" })).toBeOnTheScreen();
  expect(screen.getByText("Sunbirds")).toBeOnTheScreen();
  expect(screen.getByText("2 players")).toBeOnTheScreen();
  expect(screen.getByText("Léa R.")).toBeOnTheScreen();
  expect(screen.getByText("Net Profits")).toBeOnTheScreen();
  expect(screen.getByText("1 player")).toBeOnTheScreen();
  // Teams are numbered 1 and 2, then the empty spots 3 to 15.
  expect(screen.getByText("1")).toBeOnTheScreen();
  expect(screen.getByText("15")).toBeOnTheScreen();
});

it("marks each team's captain", async () => {
  await show(list({}));

  expect(screen.getByLabelText("Maya T., captain")).toBeOnTheScreen();
  expect(screen.getByLabelText("Alex D., captain")).toBeOnTheScreen();
  expect(screen.queryByLabelText("Léa R., captain")).not.toBeOnTheScreen();
});

it("fills the open spots with Empty spot rows: 2 of 15 leaves 13", async () => {
  await show(list({}));

  expect(screen.getAllByText("Empty spot")).toHaveLength(13);
});

it("shows no empty spots for a full division", async () => {
  await show(list({ divisions: [{ ...coed, maxTeams: 2 }] }));

  expect(screen.getByRole("header", { name: "Registered teams (2/2)" })).toBeOnTheScreen();
  expect(screen.queryByText("Empty spot")).not.toBeOnTheScreen();
});

it("gives each division its own header and count when there are several", async () => {
  await show(list({ divisions: [coed, women] }));

  expect(screen.getByRole("header", { name: "Registered teams (2/17)" })).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "6V6 CO-ED B · 2 / 15" })).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "4V4 WOMEN A · 0 / 2" })).toBeOnTheScreen();
  expect(screen.getAllByText("Empty spot")).toHaveLength(13 + 2);
});

it("shows the organizer which teams have paid", async () => {
  await show(list({}));

  expect(screen.getByText("Paid")).toBeOnTheScreen();
  expect(screen.getByText("Unpaid")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Mark Sunbirds as unpaid" })).toHaveStyle({
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 0,
  });
});

it("lets the organizer mark an unpaid team paid after confirmation", async () => {
  jest.mocked(setRegisteredTeamPaid).mockResolvedValue({
    paid: true,
    paidAt: "2026-12-09T02:00:00.000Z",
  });
  await show(list({}));

  await userEvent.press(screen.getByRole("button", { name: "Mark Net Profits as paid" }));

  expect(screen.getByTestId("paid status sheet")).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Mark “Net Profits” as paid?" })).toBeOnTheScreen();
  expect(setRegisteredTeamPaid).not.toHaveBeenCalled();

  await userEvent.press(screen.getByRole("button", { name: "Mark as paid" }));

  expect(setRegisteredTeamPaid).toHaveBeenCalledWith(expect.anything(), "t1", "team2", true);
  expect(screen.getByRole("button", { name: "Mark Net Profits as unpaid" })).toBeOnTheScreen();
  expect(screen.queryByTestId("paid status sheet")).not.toBeOnTheScreen();
  expect(router.push).not.toHaveBeenCalled();
});

it("lets the organizer cancel a paid-status change", async () => {
  await show(list({}));

  await userEvent.press(screen.getByRole("button", { name: "Mark Net Profits as paid" }));
  await userEvent.press(screen.getByRole("button", { name: "Cancel" }));

  expect(setRegisteredTeamPaid).not.toHaveBeenCalled();
  expect(screen.queryByTestId("paid status sheet")).not.toBeOnTheScreen();
  expect(screen.getByText("Unpaid")).toBeOnTheScreen();
});

it("shows when a paid team was marked paid before offering to undo it", async () => {
  await show(list({}));

  await userEvent.press(screen.getByRole("button", { name: "Mark Sunbirds as unpaid" }));

  expect(screen.getByRole("header", { name: "Mark “Sunbirds” as unpaid?" })).toBeOnTheScreen();
  expect(
    screen.getByText(/It was marked paid on .*Use this if it was marked paid by mistake\./),
  ).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Mark as unpaid" })).toBeOnTheScreen();
});

it("shows anyone else the teams but not who has paid", async () => {
  await show(forPlayer);

  expect(screen.getByText("Sunbirds")).toBeOnTheScreen();
  expect(screen.queryByText("Paid")).not.toBeOnTheScreen();
  expect(screen.queryByText("Unpaid")).not.toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: /Mark .* (paid|unpaid)/ })).not.toBeOnTheScreen();
});

it("opens a team's page", async () => {
  await show(list({}));

  await userEvent.press(screen.getByText("Net Profits"));

  expect(router.push).toHaveBeenCalledWith("/tournaments/t1/teams/team2");
});

it("opens a player's profile from their chip, not the team's page", async () => {
  await show(list({}));

  await userEvent.press(screen.getByText("Léa R."));

  expect(router.push).toHaveBeenCalledTimes(1);
  expect(router.push).toHaveBeenCalledWith("/players/u2");
});

it("opens the viewer's own profile from their chip", async () => {
  jest
    .mocked(useSession)
    .mockReturnValue(fakeSession({ user: {} as User, account: { id: "u3" } as RallyUser }));
  await show(list({}));

  await userEvent.press(screen.getByText("Alex D."));

  expect(router.push).toHaveBeenCalledWith("/profile");
});

it("says so when the tournament has no divisions", async () => {
  await show(list({ divisions: [] }));

  expect(screen.getByRole("header", { name: "Registered teams" })).toBeOnTheScreen();
  expect(screen.getByText("This tournament has no divisions yet.")).toBeOnTheScreen();
});

it("shows a loading message, then the teams", async () => {
  let answer: (shown: TeamList) => void = () => undefined;
  jest.mocked(getRegisteredTeams).mockReturnValue(new Promise((resolve) => (answer = resolve)));
  await render(<RegisteredTeamsScreen id="t1" />);

  expect(screen.getByText("Loading the teams…")).toBeOnTheScreen();

  answer(list({}));
  expect(await screen.findByText("Sunbirds")).toBeOnTheScreen();
});

it("offers to try again after a failure, and loads on retry", async () => {
  jest.mocked(getRegisteredTeams).mockRejectedValueOnce(new ApiError(500, "Server error."));
  jest.mocked(getRegisteredTeams).mockResolvedValueOnce(list({}));
  await render(<RegisteredTeamsScreen id="t1" />);

  await userEvent.press(await screen.findByRole("button", { name: "Try again" }));

  expect(await screen.findByText("Sunbirds")).toBeOnTheScreen();
  expect(getRegisteredTeams).toHaveBeenCalledTimes(2);
});

it("doesn't offer to try again for a tournament that doesn't exist", async () => {
  jest.mocked(getRegisteredTeams).mockRejectedValue(new ApiError(404, "Tournament not found."));
  await render(<RegisteredTeamsScreen id="t1" />);

  expect(await screen.findByText("Tournament not found.")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Try again" })).not.toBeOnTheScreen();
});

it("goes back to the tournament page", async () => {
  await show(list({}));

  await userEvent.press(screen.getByRole("button", { name: "Back to the tournament" }));

  expect(router.back).toHaveBeenCalled();
});

it("opens the tournament page when there's nothing to go back to", async () => {
  jest.mocked(router.canGoBack).mockReturnValue(false);
  await show(list({}));

  await userEvent.press(screen.getByRole("button", { name: "Back to the tournament" }));

  expect(router.replace).toHaveBeenCalledWith("/tournaments/t1");
});
