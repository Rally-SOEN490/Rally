// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { act, fireEvent, render, screen, userEvent, within } from "@testing-library/react-native";
import { router } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import type { User } from "firebase/auth";
import { AssignTeamsScreen } from "@/components/tournaments/gameSetup/assignTeamsScreen";
import { GameSetupScreen } from "@/components/tournaments/gameSetup/gameSetupScreen";
import { ApiError } from "@/lib/api";
import {
  DEFAULT_POOL_FORMAT,
  getGameSetup,
  saveAssignment,
  savePools,
  type GameSetup,
} from "@/lib/game-setup";
import { useSession } from "@/lib/session";
import { getOrganizerPage } from "@/lib/tournaments";
import { fakeSession } from "../fake-session";
import { emptySetup, TEAM_NAMES, tournament, twoPools } from "../game-setup-fixtures";

// The Pools tab and Assign teams (RALLY-79).

jest.mock("expo-router", () => {
  const { useEffect } = jest.requireActual("react");
  return {
    router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() },
    useNavigation: () => ({ dispatch: mockDispatch }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});
const mockDispatch = jest.fn();
jest.mock("expo-router/react-navigation", () => ({ usePreventRemove: jest.fn() }));
// Reanimated and its worklets run on a native thread; these stand in for them.
jest.mock("react-native-worklets", () => jest.requireActual("react-native-worklets/src/mock"));
jest.mock("react-native-reanimated", () => jest.requireActual("react-native-reanimated/mock"));
jest.mock("@/lib/session", () => ({ useSession: jest.fn() }));
jest.mock("@/lib/tournaments", () => ({
  ...jest.requireActual("@/lib/tournaments"),
  getOrganizerPage: jest.fn(),
}));
jest.mock("@/lib/game-setup", () => ({
  ...jest.requireActual("@/lib/game-setup"),
  getGameSetup: jest.fn(),
  savePools: jest.fn(),
  saveAssignment: jest.fn(),
}));

const user = {} as User;
beforeEach(() => {
  jest.mocked(useSession).mockReturnValue(fakeSession({ user }));
  jest.mocked(getOrganizerPage).mockResolvedValue(tournament);
  jest.mocked(router.canGoBack).mockReturnValue(true);
});

const press = (name: string | RegExp) => userEvent.press(screen.getByRole("button", { name }));

const showPools = async (setup: GameSetup = emptySetup()) => {
  jest.mocked(getGameSetup).mockResolvedValue(setup);
  await render(<GameSetupScreen id="t1" divisionId="d1" />);
  await screen.findByRole("header", { name: "4v4 Co-ed C / C+" });
};

// ---------- Pools tab ----------

describe("Pools tab", () => {
  it("starts with one pool holding every team, with the default match format", async () => {
    await showPools();

    expect(screen.getByText("POOL A")).toBeOnTheScreen();
    expect(screen.getByLabelText("Pool name")).toHaveDisplayValue("Pool A");
    expect(screen.getByText("MATCH FORMAT")).toBeOnTheScreen();
    expect(screen.getByText("20 min")).toBeOnTheScreen();
    expect(screen.getByText("Auto · 25 pts")).toBeOnTheScreen();
    expect(screen.getByText("30 s")).toBeOnTheScreen();
    expect(screen.getByText("All 12 teams have a spot in a pool")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Assign teams" })).toBeEnabled();
    // One pool: no trash button, and Cross-pool is off.
    expect(screen.queryByRole("button", { name: "Delete Pool A" })).not.toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Cross-pool" })).toBeDisabled();
  });

  it("adds a pool with the next letter, then deletes it", async () => {
    await showPools();

    await press("Add pool");
    expect(screen.getByText("POOL B")).toBeOnTheScreen();
    // Pool A collapses to its summary.
    expect(screen.getByText("Normal · 12 teams · 2 sets to 25, cap 27")).toBeOnTheScreen();
    expect(screen.getByText("Pools have 14 spots for 12 teams. Remove 2.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Assign teams" })).toBeDisabled();

    await press("Delete Pool B");
    expect(screen.queryByText("POOL B")).not.toBeOnTheScreen();
    expect(screen.getByText("All 12 teams have a spot in a pool")).toBeOnTheScreen();
  });

  it("says how many spots are missing", async () => {
    await showPools();

    await press("Decrease teams");
    await press("Decrease teams");

    expect(screen.getByText("Pools have 10 spots for 12 teams. Add 2 more.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Assign teams" })).toBeDisabled();
  });
});

describe("Pools tab match format", () => {
  it("steppers stop at their limits and move the cap with the points", async () => {
    await showPools();

    expect(screen.getByRole("button", { name: "Increase teams" })).toBeDisabled();
    await press("Increase points to win");
    await press("Increase points to win");
    // 27 points reached the cap of 27, so it moved to 29.
    expect(screen.getByText("29")).toBeOnTheScreen();

    await fireEvent(screen.getByRole("switch", { name: "Point cap" }), "valueChange", false);
    expect(screen.getByRole("button", { name: "Increase point cap" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Decrease point cap" })).toBeDisabled();
  });

  it("switching one pool's format asks, then switches every pool", async () => {
    // Pool A starts expanded.
    await showPools(twoPools(false));

    await userEvent.press(screen.getByRole("radio", { name: "Cross-pool" }));
    const sheet = screen.getByTestId("format-sheet");
    expect(within(sheet).getByText("Switch all pools to Cross-pool?")).toBeOnTheScreen();
    expect(
      within(sheet).getByText(
        "Every pool in a division uses the same format. Pool B will also switch to Cross-pool.",
      ),
    ).toBeOnTheScreen();

    await userEvent.press(within(sheet).getByRole("button", { name: "Keep Normal" }));
    expect(screen.getByRole("radio", { name: "Normal" })).toBeChecked();

    await userEvent.press(screen.getByRole("radio", { name: "Cross-pool" }));
    await userEvent.press(screen.getByRole("button", { name: "Switch all pools" }));
    expect(screen.getByRole("radio", { name: "Cross-pool" })).toBeChecked();
    expect(screen.getByText("Cross-pool · 6 teams · 2 sets to 25, cap 27")).toBeOnTheScreen();
  });

  it("saves the whole draft and says so", async () => {
    jest.mocked(savePools).mockResolvedValue(twoPools(false));
    await showPools();
    await press("Add pool");
    await userEvent.press(screen.getByText("POOL A"));
    for (let i = 0; i < 6; i++) await press("Decrease teams");
    await userEvent.press(screen.getByText("POOL B"));
    for (let i = 0; i < 4; i++) await press("Increase teams");

    await press("Save");

    expect(savePools).toHaveBeenCalledWith(user, "t1", "d1", {
      format: "NORMAL",
      pools: [
        { name: "Pool A", teamCount: 6, matchFormat: DEFAULT_POOL_FORMAT },
        { name: "Pool B", teamCount: 6, matchFormat: DEFAULT_POOL_FORMAT },
      ],
    });
    expect(await screen.findByText("Pools saved")).toBeOnTheScreen();
  });
});

describe("Pools tab saving", () => {
  it("blocks a blank or duplicate name", async () => {
    await showPools(twoPools(false));
    await userEvent.press(screen.getByText("POOL B"));
    const name = screen.getByLabelText("Pool name");

    await userEvent.clear(name);
    expect(screen.getByText("Give this pool a name.")).toBeOnTheScreen();
    await userEvent.type(name, "pool a");
    expect(screen.getByText("Another pool already has this name.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("keeps what was typed and shows the error when saving fails", async () => {
    jest.mocked(savePools).mockRejectedValue(new ApiError(503, "Can't reach the Rally server."));
    await showPools();
    await userEvent.clear(screen.getByLabelText("Pool name"));
    await userEvent.type(screen.getByLabelText("Pool name"), "Gold");

    await press("Save");

    expect(await screen.findByText("Can't reach the Rally server.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Pool name")).toHaveDisplayValue("Gold");
    expect(screen.queryByText("Pools saved")).not.toBeOnTheScreen();
  });

  it("asks before a save that clears the team assignments", async () => {
    jest.mocked(savePools).mockResolvedValue(twoPools(false));
    await showPools(twoPools());
    await press("Decrease teams");
    await userEvent.press(screen.getByText("POOL B"));
    await press("Increase teams");

    await press("Save");
    expect(screen.getByText("Change the pools?")).toBeOnTheScreen();
    await press("Cancel");
    expect(savePools).not.toHaveBeenCalled();

    await press("Save");
    await press("Save and clear");
    expect(savePools).toHaveBeenCalled();
  });

  it("a rename keeps the assignment, so it saves without asking", async () => {
    jest.mocked(savePools).mockResolvedValue(twoPools());
    await showPools(twoPools());
    await userEvent.type(screen.getByLabelText("Pool name"), "!");

    await press("Save");

    expect(screen.queryByText("Change the pools?")).not.toBeOnTheScreen();
    expect(savePools).toHaveBeenCalled();
  });
});

describe("Pools tab to Assign teams", () => {
  it("Assign teams saves unsaved pools first, then opens", async () => {
    jest.mocked(savePools).mockResolvedValue(twoPools(false));
    await showPools();

    await press("Assign teams");

    expect(savePools).toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith("/tournaments/t1/game-setup/d1/assign");
  });

  it("Assign teams opens straight away when the pools are saved", async () => {
    await showPools(twoPools());

    await press("Assign teams");

    expect(savePools).not.toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith("/tournaments/t1/game-setup/d1/assign");
  });

  it("stays on Pools when saving before Assign teams fails", async () => {
    jest
      .mocked(savePools)
      .mockRejectedValue(new ApiError(400, "Pool A: A pool needs at least 2 teams."));
    await showPools();

    await press("Assign teams");

    expect(await screen.findByText("Pool A: A pool needs at least 2 teams.")).toBeOnTheScreen();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("asks before leaving the division with unsaved pools", async () => {
    await showPools();
    expect(jest.mocked(usePreventRemove).mock.lastCall![0]).toBe(false);

    await press("Add pool");

    expect(jest.mocked(usePreventRemove).mock.lastCall![0]).toBe(true);
  });
});

// ---------- Assign teams ----------

const showAssign = async (setup: GameSetup = twoPools()) => {
  jest.mocked(getGameSetup).mockResolvedValue(setup);
  await render(<AssignTeamsScreen id="t1" divisionId="d1" />);
  await screen.findByRole("header", { name: "Assign teams" });
};

const row = (team: string) => screen.getByLabelText(new RegExp(`^${team}, seed`));
const doAction = (team: string, actionName: string) =>
  fireEvent(row(team), "accessibilityAction", { nativeEvent: { actionName } });

describe("Assign teams", () => {
  it("shows the saved assignment, pool by pool", async () => {
    await showAssign();

    expect(screen.getByText("4v4 Co-ed C / C+ · 12 teams")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Pool A" })).toBeOnTheScreen();
    expect(screen.getAllByText("Normal · 6 teams")).toHaveLength(2);
    expect(screen.getByLabelText("Sunbirds, seed 1 in Pool A")).toBeOnTheScreen();
    expect(screen.getByLabelText("Spike Lee, seed 1 in Pool B")).toBeOnTheScreen();
    expect(screen.queryByText(/Teams changed since/)).not.toBeOnTheScreen();
  });

  it("starts from a snake distribution when nothing is assigned", async () => {
    await showAssign(twoPools(false));

    // Teams 1, 4, 5… in Pool A; 2, 3, 6… in Pool B.
    expect(screen.getByLabelText(`${TEAM_NAMES[0]}, seed 1 in Pool A`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`${TEAM_NAMES[1]}, seed 1 in Pool B`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`${TEAM_NAMES[2]}, seed 2 in Pool B`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`${TEAM_NAMES[3]}, seed 2 in Pool A`)).toBeOnTheScreen();
  });

  it("says when the teams changed since the last save", async () => {
    await showAssign(twoPools(true, false));

    expect(
      screen.getByText("Teams changed since the last save, so this is a new draft."),
    ).toBeOnTheScreen();
  });

  it("moves teams with the accessibility actions, renumbering the seeds", async () => {
    await showAssign();

    await doAction("Sunbirds", "moveDown");
    expect(screen.getByLabelText("Sunbirds, seed 2 in Pool A")).toBeOnTheScreen();
    expect(screen.getByLabelText("Net Profits, seed 1 in Pool A")).toBeOnTheScreen();

    await doAction("Sunbirds", "swap:1");
    expect(screen.getByLabelText("Sunbirds, seed 2 in Pool B")).toBeOnTheScreen();
    expect(screen.getByLabelText("Set to Kill, seed 2 in Pool A")).toBeOnTheScreen();
  });
});

describe("Assign teams moves", () => {
  it("offers only the moves that make sense", async () => {
    await showAssign();

    const names = (team: string) =>
      (row(team).props.accessibilityActions as { label: string }[]).map(({ label }) => label);
    expect(names("Sunbirds")).toEqual(["Move down", "Swap into Pool B"]);
    expect(names("Side Out")).toEqual(["Move up", "Swap into Pool B"]);
  });

  it("saves every pool's teams in seed order", async () => {
    jest.mocked(saveAssignment).mockResolvedValue(twoPools());
    await showAssign();
    await doAction("Dinkers", "moveUp");

    await press("Save");

    expect(saveAssignment).toHaveBeenCalledWith(user, "t1", "d1", [
      { poolId: "pA", teamIds: ["team1", "team2", "team3", "team4", "team5", "team6"] },
      { poolId: "pB", teamIds: ["team7", "team8", "team9", "team10", "team12", "team11"] },
    ]);
    expect(await screen.findByText("Teams saved")).toBeOnTheScreen();
    expect(jest.mocked(usePreventRemove).mock.lastCall![0]).toBe(false);
  });
});

describe("Assign teams saving", () => {
  it("asks before leaving only when something moved", async () => {
    await showAssign();
    expect(jest.mocked(usePreventRemove).mock.lastCall![0]).toBe(false);

    await doAction("Sunbirds", "moveDown");
    expect(jest.mocked(usePreventRemove).mock.lastCall![0]).toBe(true);

    // The back arrow, Android's back button or a swipe: the navigator asks first.
    const tryToLeave = () =>
      act(() =>
        jest.mocked(usePreventRemove).mock.lastCall![1]({
          data: { action: { type: "GO_BACK" } },
        } as never),
      );
    await tryToLeave();
    const sheet = screen.getByTestId("leave-sheet");
    expect(within(sheet).getByText("Leave without saving?")).toBeOnTheScreen();

    await userEvent.press(within(sheet).getByRole("button", { name: "Keep editing" }));
    expect(screen.queryByTestId("leave-sheet")).not.toBeOnTheScreen();
    expect(mockDispatch).not.toHaveBeenCalled();

    await tryToLeave();
    await press("Leave without saving");
    expect(mockDispatch).toHaveBeenCalledWith({ type: "GO_BACK" });
  });

  it("can't be used before the pools fit the teams", async () => {
    const setup = twoPools(false);
    jest.mocked(getGameSetup).mockResolvedValue({
      ...setup,
      pools: { ...setup.pools, pools: [{ ...setup.pools.pools[0], teamCount: 4 }] },
    });
    await render(<AssignTeamsScreen id="t1" divisionId="d1" />);

    expect(
      await screen.findByText(
        "Save pools whose sizes add up to the registered teams before assigning teams.",
      ),
    ).toBeOnTheScreen();
    await press("Back to Pools");
    expect(router.replace).toHaveBeenCalledWith("/tournaments/t1/game-setup/d1");
  });
});
