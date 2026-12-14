// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { fireEvent, render, userEvent, within } from "@testing-library/react-native";
import { router } from "expo-router";
import { TournamentDayScreen } from "@/components/tournaments/day/tournamentDayScreen";
import { useSession } from "@/lib/session";
import { fakeSession } from "../fake-session";

jest.mock("expo-router", () => ({
  router: { back: jest.fn() },
}));

jest.mock("@/lib/session", () => ({ useSession: jest.fn() }));

const renderScreen = async (role?: "ORGANIZER" | "ADMIN") => {
  jest
    .mocked(useSession)
    .mockReturnValue(fakeSession({ account: role ? ({ role } as never) : null }));
  return render(<TournamentDayScreen id="demo" />);
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe("tournament day scoreboard", () => {
  it("shows pool selectors and filters matches when another pool is selected", async () => {
    const view = await renderScreen();

    expect(view.getAllByText("Pools")[0]).toBeOnTheScreen();
    expect(view.getByRole("button", { name: "Pool A, 4 matches" })).toBeSelected();
    expect(view.getAllByText("Block Party")[0]).toBeOnTheScreen();

    await userEvent.press(view.getByRole("button", { name: "Pool B, 4 matches" }));

    expect(view.getByRole("button", { name: "Pool B, 4 matches" })).toBeSelected();
    expect(view.getAllByText("Side Out")[0]).toBeOnTheScreen();
    expect(view.queryByText("Block Party")).not.toBeOnTheScreen();
  });

  it("switches between pools, standings, and bracket tabs", async () => {
    const view = await renderScreen();

    await userEvent.press(view.getByRole("tab", { name: "Standings" }));
    expect(view.getByText("Pool standings")).toBeOnTheScreen();
    expect(view.getByText("Block Party")).toBeOnTheScreen();

    await userEvent.press(view.getByRole("tab", { name: "Bracket" }));
    expect(view.getByText("8-team playoff · seeded from pools")).toBeOnTheScreen();
    expect(view.getByText("CHAMPIONSHIP")).toBeOnTheScreen();
  });

  it("allows organizers to configure score-entry checkboxes", async () => {
    const view = await renderScreen("ORGANIZER");

    await userEvent.press(view.getByRole("button", { name: "Score entry settings" }));
    const sheet = view.getByText("Who can enter scores?").parent!;
    expect(view.getByRole("checkbox", { name: "Captains" })).not.toBeChecked();
    expect(
      view.getByRole("checkbox", { name: "Require confirmation from opposite team" }),
    ).toBeDisabled();

    await userEvent.press(view.getByRole("checkbox", { name: "Captains" }));
    expect(
      view.getByRole("checkbox", { name: "Require confirmation from opposite team" }),
    ).toBeEnabled();
    await userEvent.press(
      view.getByRole("checkbox", { name: "Require confirmation from opposite team" }),
    );

    await userEvent.press(within(sheet).getByRole("button", { name: "Done" }));
    expect(view.queryByText("Who can enter scores?")).not.toBeOnTheScreen();
  });

  it("supports entering, correcting, forfeiting, and reviewing a score", async () => {
    const view = await renderScreen("ADMIN");

    await userEvent.press(view.getAllByRole("button", { name: "Modify" })[0]);
    await userEvent.press(view.getByRole("button", { name: "Save score" }));

    await userEvent.press(view.getAllByRole("button", { name: "Edited" })[0]);
    expect(view.getByText("SCORE HISTORY")).toBeOnTheScreen();
    await userEvent.press(view.getByRole("button", { name: "Done" }));

    await userEvent.press(view.getAllByRole("button", { name: "Forfeit" })[0]);
    expect(view.getByText("Forfeit - Block Party win")).toBeOnTheScreen();
  });

  it("allows organizers to enter a bracket score", async () => {
    const view = await renderScreen("ORGANIZER");

    await userEvent.press(view.getByRole("tab", { name: "Bracket" }));
    await userEvent.press(view.getByRole("button", { name: "QF 1 score entry" }));
    await userEvent.type(view.getByLabelText("Block Party set 1"), "25");
    await userEvent.type(view.getByLabelText("Quad Squad set 1"), "18");
    await userEvent.type(view.getByLabelText("Block Party set 2"), "25");
    await userEvent.type(view.getByLabelText("Quad Squad set 2"), "20");
    await userEvent.press(view.getByRole("button", { name: "Save score" }));
    expect(view.getByText("QF 1")).toBeOnTheScreen();
  });

  it("hides score controls from players and supports closing the tournament", async () => {
    const view = await renderScreen();

    expect(view.queryByRole("button", { name: "Score entry settings" })).not.toBeOnTheScreen();
    expect(view.queryByRole("button", { name: "Modify" })).not.toBeOnTheScreen();

    await userEvent.press(view.getByRole("button", { name: "Close tournament" }));
    expect(view.getByText("Publish final results?")).toBeOnTheScreen();
    await userEvent.press(view.getByRole("button", { name: "Not now" }));
    expect(view.queryByText("Publish final results?")).not.toBeOnTheScreen();

    await userEvent.press(view.getByRole("button", { name: "Close tournament" }));
    const closeSheet = view.getByText("Publish final results?").parent!;
    await userEvent.press(within(closeSheet).getByRole("button", { name: "Close tournament" }));
    expect(view.getByText("Tournament finished")).toBeOnTheScreen();
    await userEvent.press(view.getByRole("button", { name: "Pools" }));
    expect(view.getByText("Final results")).toBeOnTheScreen();
  });

  it("navigates back from the scoreboard", async () => {
    const view = await renderScreen();
    fireEvent.press(view.getByRole("button", { name: "Back" }));
    expect(router.back).toHaveBeenCalled();
  });
});
