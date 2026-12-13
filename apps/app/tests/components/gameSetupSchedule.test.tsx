// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import type { User } from "firebase/auth";
import { GameSetupScreen } from "@/components/tournaments/gameSetup/gameSetupScreen";
import { ApiError } from "@/lib/api";
import { getGameSetup } from "@/lib/game-setup";
import { generateSchedule, getSchedule } from "@/lib/schedule";
import { useSession } from "@/lib/session";
import { getOrganizerPage } from "@/lib/tournaments";
import { fakeSession } from "../fake-session";
import { emptySetup, tournament } from "../game-setup-fixtures";
import { generated, notGenerated } from "../schedule-fixtures";

// The Schedule tab (RALLY-83): options, Generate and the proposed grid.

jest.mock("expo-router", () => {
  const { useEffect } = jest.requireActual("react");
  return {
    router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() },
    useNavigation: () => ({ dispatch: jest.fn() }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});
jest.mock("expo-router/react-navigation", () => ({ usePreventRemove: jest.fn() }));
jest.mock("@/lib/session", () => ({ useSession: jest.fn() }));
jest.mock("@/lib/tournaments", () => ({
  ...jest.requireActual("@/lib/tournaments"),
  getOrganizerPage: jest.fn(),
}));
jest.mock("@/lib/game-setup", () => ({
  ...jest.requireActual("@/lib/game-setup"),
  getGameSetup: jest.fn(),
}));
jest.mock("@/lib/schedule", () => ({
  ...jest.requireActual("@/lib/schedule"),
  getSchedule: jest.fn(),
  generateSchedule: jest.fn(),
}));

beforeEach(() => {
  jest.mocked(useSession).mockReturnValue(fakeSession({ user: {} as User }));
  jest.mocked(getOrganizerPage).mockResolvedValue(tournament);
  jest.mocked(getGameSetup).mockResolvedValue(emptySetup());
  jest.mocked(getSchedule).mockResolvedValue(notGenerated());
  jest.mocked(generateSchedule).mockReset();
});

const openSchedule = async () => {
  await render(<GameSetupScreen id="t1" divisionId="d1" initialTab="schedule" />);
  await screen.findByText("WHAT WILL BE SCHEDULED");
};

it("shows what will be scheduled and the options before generating", async () => {
  await openSchedule();

  expect(screen.getByText("Nothing scheduled yet")).toBeOnTheScreen();
  expect(screen.getByText("Pool play · 4 pools of 3")).toBeOnTheScreen();
  expect(screen.getByText("12 matches")).toBeOnTheScreen();
  expect(screen.getByText("Gold bracket · top 8 + 3rd place")).toBeOnTheScreen();
  expect(screen.getByText("8 matches")).toBeOnTheScreen();
  expect(screen.getByText("Mon Nov 15")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Mon Nov 15 start time" })).toHaveAccessibilityValue({
    text: "9:00 AM",
  });
  expect(screen.getByRole("button", { name: "Mon Nov 15 end time" })).toHaveAccessibilityValue({
    text: "6:00 PM",
  });
  expect(screen.getByRole("switch", { name: "Teams referee" })).toBeChecked();
  expect(screen.getByText("Max matches per team per day")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Generate schedule" })).toBeEnabled();
});

it("generates with the options picked and shows the proposed grid", async () => {
  jest.mocked(generateSchedule).mockResolvedValue(generated());
  await openSchedule();

  fireEvent(screen.getByRole("switch", { name: "Teams referee" }), "valueChange", false);
  await userEvent.press(screen.getByRole("button", { name: "Fewer matches a day" }));
  await userEvent.press(screen.getByRole("button", { name: "Generate schedule" }));

  expect(generateSchedule).toHaveBeenCalledWith({}, "t1", {
    ...notGenerated().options,
    teamReferees: false,
    maxMatchesPerDay: 2,
  });
  expect(
    await screen.findByText("Proposed schedule · Draft · players can't see it yet"),
  ).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Mon, Nov 15" })).toBeOnTheScreen();
  expect(
    screen.getByLabelText("9:00, court 1: Net Profits vs Block Party, Ref Sunbirds"),
  ).toBeOnTheScreen();
  expect(screen.getByText("1st A")).toBeOnTheScreen();
  expect(screen.getByText("2nd D")).toBeOnTheScreen();
  expect(screen.getByText("Other division")).toBeOnTheScreen();
  expect(screen.getByText("No problems · Max 3 matches a day ✓")).toBeOnTheScreen();
  expect(screen.getByText("All 5 matches fit")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Generate again" })).toBeOnTheScreen();
});

it("shows the next day's grid", async () => {
  jest.mocked(getSchedule).mockResolvedValue(generated());
  await render(<GameSetupScreen id="t1" divisionId="d1" initialTab="schedule" />);
  await screen.findByText("Proposed schedule · Draft · players can't see it yet");

  await userEvent.press(screen.getByRole("tab", { name: "Tue, Nov 16" }));

  expect(screen.getByRole("header", { name: "Tue, Nov 16" })).toBeOnTheScreen();
  expect(screen.getByText("🏆 FINAL")).toBeOnTheScreen();
  expect(screen.getByText("W SF1")).toBeOnTheScreen();
});

it("says which matches don't fit", async () => {
  const schedule = generated();
  schedule.schedule!.matches = schedule.schedule!.matches.map((match) =>
    match.code === "F"
      ? {
          ...match,
          court: null,
          startsAt: null,
          endsAt: null,
          unscheduledReason: "It doesn't fit in the tournament's days.",
        }
      : match,
  );
  jest.mocked(getSchedule).mockResolvedValue(schedule);
  await render(<GameSetupScreen id="t1" divisionId="d1" initialTab="schedule" />);

  expect(await screen.findByText("1 match doesn't fit")).toBeOnTheScreen();
});

it("warns when the pools changed since Generate", async () => {
  jest.mocked(getSchedule).mockResolvedValue(generated({ outOfDate: true }));
  await render(<GameSetupScreen id="t1" divisionId="d1" initialTab="schedule" />);

  expect(
    await screen.findByText("Pools or playoffs changed since this was generated. Generate again."),
  ).toBeOnTheScreen();
});

it("can't generate before the division's pools are saved", async () => {
  await render(<GameSetupScreen id="t1" divisionId="d2" initialTab="schedule" />);
  await screen.findByText("WHAT WILL BE SCHEDULED");

  expect(
    screen.getByText("Save this division's pools and assign its teams first."),
  ).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Generate schedule" })).toBeDisabled();
});

it("keeps the options when Generate fails", async () => {
  jest
    .mocked(generateSchedule)
    .mockRejectedValue(
      new ApiError(409, "Set the number of courts in the tournament's details first."),
    );
  await openSchedule();
  fireEvent(screen.getByRole("switch", { name: "Teams referee" }), "valueChange", false);
  await userEvent.press(screen.getByRole("button", { name: "Generate schedule" }));

  expect(
    await screen.findByText("Set the number of courts in the tournament's details first."),
  ).toBeOnTheScreen();
  expect(screen.getByRole("switch", { name: "Teams referee" })).not.toBeChecked();
});

it("offers to try again when the schedule doesn't load", async () => {
  jest.mocked(getSchedule).mockRejectedValueOnce(new ApiError(500, "Something went wrong."));
  await render(<GameSetupScreen id="t1" divisionId="d1" initialTab="schedule" />);
  await userEvent.press(await screen.findByRole("button", { name: "Try again" }));

  expect(await screen.findByText("WHAT WILL BE SCHEDULED")).toBeOnTheScreen();
});

it("adds and removes days, and generates with them", async () => {
  jest.mocked(generateSchedule).mockResolvedValue(generated());
  await openSchedule();

  await userEvent.press(screen.getByRole("button", { name: "Add a day" }));
  expect(screen.getByText("Wed Nov 17")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Remove Mon Nov 15" }));
  expect(screen.queryByText("Mon Nov 15")).not.toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Generate schedule" }));

  expect(generateSchedule).toHaveBeenCalledWith({}, "t1", {
    ...notGenerated().options,
    days: [
      { startsAt: "2027-11-16T09:00", endsAt: "2027-11-16T14:00" },
      { startsAt: "2027-11-17T09:00", endsAt: "2027-11-17T14:00" },
    ],
  });
});

it("keeps the last day", async () => {
  jest.mocked(getSchedule).mockResolvedValue({
    ...notGenerated(),
    options: { ...notGenerated().options, days: [notGenerated().options.days[0]] },
  });
  await openSchedule();

  expect(screen.queryByRole("button", { name: "Remove Mon Nov 15" })).not.toBeOnTheScreen();
});

it("can't generate with a day that ends before it starts", async () => {
  jest.mocked(getSchedule).mockResolvedValue({
    ...notGenerated(),
    options: {
      ...notGenerated().options,
      days: [{ startsAt: "2027-11-15T18:00", endsAt: "2027-11-15T09:00" }],
    },
  });
  await openSchedule();

  expect(screen.getByText("Each day must end after it starts.")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Generate schedule" })).toBeDisabled();
});

it("says cross-pool divisions can't be scheduled yet", async () => {
  const schedule = notGenerated();
  schedule.divisions[0] = { ...schedule.divisions[0], ready: false, notReadyReason: "CROSS_POOL" };
  jest.mocked(getSchedule).mockResolvedValue(schedule);
  await openSchedule();

  expect(
    screen.getByText("Cross-pool matches can't be scheduled yet. Use normal pools for now."),
  ).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Generate schedule" })).toBeDisabled();
});
