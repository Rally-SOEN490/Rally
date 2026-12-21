// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import type { User } from "firebase/auth";
import { GameSetupScreen } from "@/components/tournaments/gameSetup/gameSetupScreen";
import { ApiError } from "@/lib/api";
import { getGameSetup } from "@/lib/game-setup";
import {
  applyChange,
  generateSchedule,
  getSchedule,
  previewChange,
  publishSchedule,
  type ScheduleProblem,
} from "@/lib/schedule";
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
  previewChange: jest.fn(),
  applyChange: jest.fn(),
  publishSchedule: jest.fn(),
}));

beforeEach(() => {
  jest.mocked(useSession).mockReturnValue(fakeSession({ user: {} as User }));
  jest.mocked(getOrganizerPage).mockResolvedValue(tournament);
  jest.mocked(getGameSetup).mockResolvedValue(emptySetup());
  jest.mocked(getSchedule).mockResolvedValue(notGenerated());
  jest.mocked(generateSchedule).mockReset();
  jest.mocked(previewChange).mockReset();
  jest.mocked(applyChange).mockReset();
  jest.mocked(publishSchedule).mockReset();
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

// ---------- Editing (RALLY-216) ----------

const clash: ScheduleProblem = {
  severity: "ERROR",
  code: "TEAM_PLAYS_TWICE",
  matchKeys: ["pool:team2:team3", "pool:team8:team9"],
  teamIds: ["team2"],
  message: "A team plays two matches at once.",
};

const openProposed = async () => {
  jest.mocked(getSchedule).mockResolvedValue(generated());
  await render(<GameSetupScreen id="t1" divisionId="d1" initialTab="schedule" />);
  await screen.findByText("Proposed schedule · Draft · players can't see it yet");
};

const tapNetProfits = () =>
  userEvent.press(
    screen.getByRole("button", {
      name: "9:00, court 1: Net Profits vs Block Party, Ref Sunbirds",
    }),
  );

it("tapping a match opens the move sheet on its court and time", async () => {
  await openProposed();
  await tapNetProfits();

  expect(screen.getByRole("header", { name: "Move Net Profits – Block Party" })).toBeOnTheScreen();
  expect(screen.getByRole("radio", { name: "Court 1" })).toBeChecked();
  expect(screen.getByRole("radio", { name: "Day Mon, Nov 15" })).toBeChecked();
  // Nothing changed yet: nothing to check or move.
  expect(previewChange).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Move" })).toBeDisabled();
});

it("shows the problem in words before the move is applied", async () => {
  jest.mocked(previewChange).mockResolvedValue({ newProblems: [clash] });
  await openProposed();
  await tapNetProfits();
  await userEvent.press(screen.getByRole("radio", { name: "Court 2" }));

  expect(previewChange).toHaveBeenCalledWith({}, "t1", {
    kind: "MOVE",
    matchKey: "pool:team2:team3",
    court: 2,
    startsAt: "2027-11-15T09:00",
  });
  expect(
    await screen.findByText(
      "Net Profits already plays then: Set to Kill – Free Ballers on Court 2.",
    ),
  ).toBeOnTheScreen();
  expect(applyChange).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Move anyway" })).toBeEnabled();
});

it("moves the match and shows the saved schedule", async () => {
  jest.mocked(previewChange).mockResolvedValue({ newProblems: [] });
  const moved = generated();
  moved.schedule!.matches = moved.schedule!.matches.map((m) =>
    m.key === "pool:team2:team3" ? { ...m, court: 3, startsAt: "2027-11-15T12:20" } : m,
  );
  jest.mocked(applyChange).mockResolvedValue({ ...moved, newProblems: [] });
  await openProposed();
  await tapNetProfits();
  await userEvent.press(screen.getByRole("radio", { name: "Court 3" }));
  expect(await screen.findByText("No problems with this change.")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Move" }));

  expect(applyChange).toHaveBeenCalledWith({}, "t1", {
    kind: "MOVE",
    matchKey: "pool:team2:team3",
    court: 3,
    startsAt: "2027-11-15T09:00",
  });
  expect(await screen.findByText("Moved Net Profits – Block Party.")).toBeOnTheScreen();
  expect(screen.queryByTestId("schedule-edit-sheet")).not.toBeOnTheScreen();
  expect(
    screen.getByRole("button", {
      name: "12:20, court 3: Net Profits vs Block Party, Ref Sunbirds",
    }),
  ).toBeOnTheScreen();
});

it("keeps the sheet open when the move fails", async () => {
  jest.mocked(previewChange).mockResolvedValue({ newProblems: [] });
  jest
    .mocked(applyChange)
    .mockRejectedValue(new ApiError(409, "This match is locked. Unlock it to change it."));
  await openProposed();
  await tapNetProfits();
  await userEvent.press(screen.getByRole("radio", { name: "Court 3" }));
  await screen.findByText("No problems with this change.");
  await userEvent.press(screen.getByRole("button", { name: "Move" }));

  expect(
    await screen.findByText("This match is locked. Unlock it to change it."),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("schedule-edit-sheet")).toBeOnTheScreen();
});

it("cancel closes the sheet without saving", async () => {
  await openProposed();
  await tapNetProfits();
  await userEvent.press(screen.getByRole("button", { name: "Cancel" }));

  expect(screen.queryByTestId("schedule-edit-sheet")).not.toBeOnTheScreen();
  expect(applyChange).not.toHaveBeenCalled();
});

it("lists the draft's problems in words", async () => {
  jest.mocked(getSchedule).mockResolvedValue(generated({ problems: [clash] }));
  await render(<GameSetupScreen id="t1" divisionId="d1" initialTab="schedule" />);
  await userEvent.press(await screen.findByRole("button", { name: "1 problem" }));

  expect(
    screen.getByText("Net Profits already plays then: Set to Kill – Free Ballers on Court 2."),
  ).toBeOnTheScreen();
  expect(
    screen.getByText("Errors block publishing. Warnings only need a check."),
  ).toBeOnTheScreen();
});

it("places a match that didn't fit", async () => {
  const schedule = generated();
  schedule.schedule!.matches = schedule.schedule!.matches.map((m) =>
    m.code === "F"
      ? { ...m, court: null, startsAt: null, endsAt: null, unscheduledReason: "It doesn't fit." }
      : m,
  );
  jest.mocked(getSchedule).mockResolvedValue(schedule);
  jest.mocked(previewChange).mockResolvedValue({ newProblems: [] });
  await render(<GameSetupScreen id="t1" divisionId="d1" initialTab="schedule" />);
  await userEvent.press(await screen.findByRole("button", { name: "Place the final" }));

  expect(screen.getByRole("header", { name: "Move the final" })).toBeOnTheScreen();
  expect(screen.getByText("NOT SCHEDULED · 1")).toBeOnTheScreen();
  // It goes to the first day's start on court 1 unless the organizer picks.
  expect(previewChange).toHaveBeenCalledWith({}, "t1", {
    kind: "MOVE",
    matchKey: "d1:F",
    court: 1,
    startsAt: "2027-11-15T09:00",
  });
  expect(await screen.findByText("No problems with this change.")).toBeOnTheScreen();
});

// ---------- Tools and Undo (RALLY-306) ----------

const pickTool = (name: string) => userEvent.press(screen.getByRole("radio", { name }));
const cell = (name: string) => screen.getByRole("button", { name });
const NET_PROFITS = "9:00, court 1: Net Profits vs Block Party, Ref Sunbirds";
const SET_TO_KILL = "9:00, court 2: Set to Kill vs Free Ballers, Ref Spike Lee";

it("swaps two matches when nothing breaks, then undoes it", async () => {
  jest.mocked(previewChange).mockResolvedValue({ newProblems: [] });
  jest.mocked(applyChange).mockResolvedValue({ ...generated(), newProblems: [] });
  await openProposed();
  await pickTool("Swap");
  expect(screen.getByText("Tap two matches to swap them.")).toBeOnTheScreen();
  await userEvent.press(cell(NET_PROFITS));
  expect(
    screen.getByText("Swap Net Profits – Block Party with… tap another match."),
  ).toBeOnTheScreen();
  await userEvent.press(cell(SET_TO_KILL));

  const swap = { kind: "SWAP", matchKey: "pool:team2:team3", otherKey: "pool:team8:team9" };
  expect(previewChange).toHaveBeenCalledWith({}, "t1", swap);
  expect(applyChange).toHaveBeenCalledWith({}, "t1", swap);
  expect(
    await screen.findByText("Swapped Net Profits – Block Party and Set to Kill – Free Ballers."),
  ).toBeOnTheScreen();

  await userEvent.press(screen.getByRole("button", { name: "Undo" }));
  expect(applyChange).toHaveBeenLastCalledWith({}, "t1", swap);
});

it("asks before a swap that breaks a rule", async () => {
  jest.mocked(previewChange).mockResolvedValue({ newProblems: [clash] });
  await openProposed();
  await pickTool("Swap");
  await userEvent.press(cell(NET_PROFITS));
  await userEvent.press(cell(SET_TO_KILL));

  expect(
    await screen.findByRole("header", {
      name: "Swap Net Profits – Block Party and Set to Kill – Free Ballers?",
    }),
  ).toBeOnTheScreen();
  expect(applyChange).not.toHaveBeenCalled();
  jest.mocked(applyChange).mockResolvedValue({ ...generated(), newProblems: [clash] });
  await userEvent.press(screen.getByRole("button", { name: "Swap anyway" }));
  expect(applyChange).toHaveBeenCalled();
});

it("locks a match with one tap, and Undo unlocks it", async () => {
  jest.mocked(applyChange).mockResolvedValue({ ...generated(), newProblems: [] });
  await openProposed();
  await pickTool("🔒 Lock");
  await userEvent.press(cell(NET_PROFITS));

  const lock = { kind: "LOCK", matchKey: "pool:team2:team3", locked: true };
  expect(applyChange).toHaveBeenCalledWith({}, "t1", lock);
  expect(await screen.findByText("Locked Net Profits – Block Party.")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Undo" }));
  expect(applyChange).toHaveBeenLastCalledWith({}, "t1", { ...lock, locked: false });
});

it("removes a match, and Undo puts it back where it was", async () => {
  jest.mocked(applyChange).mockResolvedValue({ ...generated(), newProblems: [] });
  await openProposed();
  await pickTool("Remove");
  await userEvent.press(cell(NET_PROFITS));

  expect(applyChange).toHaveBeenCalledWith({}, "t1", {
    kind: "REMOVE",
    matchKey: "pool:team2:team3",
  });
  expect(await screen.findByText("Net Profits – Block Party is off the grid.")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Undo" }));
  expect(applyChange).toHaveBeenLastCalledWith({}, "t1", {
    kind: "MOVE",
    matchKey: "pool:team2:team3",
    court: 1,
    startsAt: "2027-11-15T09:00",
  });
});

it("Undo after a move puts the match back", async () => {
  jest.mocked(previewChange).mockResolvedValue({ newProblems: [] });
  jest.mocked(applyChange).mockResolvedValue({ ...generated(), newProblems: [] });
  await openProposed();
  await tapNetProfits();
  await userEvent.press(screen.getByRole("radio", { name: "Court 3" }));
  await screen.findByText("No problems with this change.");
  await userEvent.press(screen.getByRole("button", { name: "Move" }));
  await userEvent.press(await screen.findByRole("button", { name: "Undo" }));

  expect(applyChange).toHaveBeenLastCalledWith({}, "t1", {
    kind: "MOVE",
    matchKey: "pool:team2:team3",
    court: 1,
    startsAt: "2027-11-15T09:00",
  });
});

it("shows why a tool's change failed", async () => {
  jest
    .mocked(applyChange)
    .mockRejectedValue(new ApiError(409, "This match is locked. Unlock it to change it."));
  await openProposed();
  await pickTool("Remove");
  await userEvent.press(cell(NET_PROFITS));

  expect(
    await screen.findByText("This match is locked. Unlock it to change it."),
  ).toBeOnTheScreen();
});

// ---------- Publish (RALLY-217) ----------

const warning: ScheduleProblem = {
  severity: "WARNING",
  code: "OVER_DAILY_LIMIT",
  matchKeys: ["pool:team2:team3"],
  teamIds: ["team2"],
  message: "A team plays more than 3 matches in one day.",
};

it("publishes from the summary, and then says what players see", async () => {
  jest.mocked(publishSchedule).mockResolvedValue({
    ...generated(),
    published: { version: 1, publishedAt: "2027-11-01T12:00:00.000Z", upToDate: true },
  });
  await openProposed();
  await userEvent.press(screen.getByRole("button", { name: "Publish" }));

  expect(screen.getByRole("header", { name: "Publish the schedule" })).toBeOnTheScreen();
  expect(screen.getByText("Ready to publish. 6 matches on 3 courts.")).toBeOnTheScreen();
  expect(screen.getByText("Players see the schedule")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Publish schedule" }));

  expect(publishSchedule).toHaveBeenCalledWith({}, "t1", false);
  expect(await screen.findByText("Schedule published")).toBeOnTheScreen();
  expect(screen.getByText("Published · version 1 · players see this")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Publish again" })).toBeOnTheScreen();
});

it("lists the warnings and publishes anyway once checked", async () => {
  jest.mocked(getSchedule).mockResolvedValue(generated({ problems: [warning] }));
  jest.mocked(publishSchedule).mockResolvedValue(generated());
  await render(<GameSetupScreen id="t1" divisionId="d1" initialTab="schedule" />);
  await userEvent.press(await screen.findByRole("button", { name: "Publish" }));

  expect(screen.getByText("1 warning to check")).toBeOnTheScreen();
  expect(screen.getByText("Net Profits plays more than 3 matches that day.")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Publish anyway" }));
  expect(publishSchedule).toHaveBeenCalledWith({}, "t1", true);
});

it("can't publish with errors, and says why", async () => {
  jest.mocked(getSchedule).mockResolvedValue(generated({ problems: [clash] }));
  await render(<GameSetupScreen id="t1" divisionId="d1" initialTab="schedule" />);

  expect(await screen.findByRole("button", { name: "Publish" })).toBeDisabled();
  expect(
    screen.getByText(
      "Fix the errors before publishing. Tap the problems under the grid to see them.",
    ),
  ).toBeOnTheScreen();
});

it("can't publish while a match is off the grid", async () => {
  const schedule = generated();
  schedule.schedule!.matches = schedule.schedule!.matches.map((m) =>
    m.code === "F"
      ? { ...m, court: null, startsAt: null, endsAt: null, unscheduledReason: "x" }
      : m,
  );
  jest.mocked(getSchedule).mockResolvedValue(schedule);
  await render(<GameSetupScreen id="t1" divisionId="d1" initialTab="schedule" />);

  expect(await screen.findByRole("button", { name: "Publish" })).toBeDisabled();
  expect(screen.getByText("Place every match on the grid before publishing.")).toBeOnTheScreen();
});

it("says when the draft has changes players don't see yet", async () => {
  jest.mocked(getSchedule).mockResolvedValue({
    ...generated(),
    published: { version: 2, publishedAt: "2027-11-01T12:00:00.000Z", upToDate: false },
  });
  await render(<GameSetupScreen id="t1" divisionId="d1" initialTab="schedule" />);

  expect(
    await screen.findByText("Draft · changes since version 2 aren't published yet"),
  ).toBeOnTheScreen();
});

it("shows the server's reason when publishing is refused", async () => {
  jest
    .mocked(publishSchedule)
    .mockRejectedValue(new ApiError(409, "Fix the schedule's errors before publishing."));
  await openProposed();
  await userEvent.press(screen.getByRole("button", { name: "Publish" }));
  await userEvent.press(screen.getByRole("button", { name: "Publish schedule" }));

  expect(await screen.findByText("Fix the schedule's errors before publishing.")).toBeOnTheScreen();
  expect(screen.getByTestId("schedule-publish-sheet")).toBeOnTheScreen();
});
