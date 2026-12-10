// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { fireEvent, render, screen, userEvent, within } from "@testing-library/react-native";
import { router } from "expo-router";
import type { User } from "firebase/auth";
import { GameSetupScreen } from "@/components/tournaments/gameSetup/gameSetupScreen";
import { RoundFormatScreen } from "@/components/tournaments/gameSetup/roundFormatScreen";
import { ApiError } from "@/lib/api";
import {
  DEFAULT_ROUND_FORMATS,
  getGameSetup,
  savePlayoffs,
  saveRoundFormat,
  type GameSetup,
} from "@/lib/game-setup";
import { useSession } from "@/lib/session";
import { getOrganizerPage } from "@/lib/tournaments";
import { fakeSession } from "../fake-session";
import { emptySetup, tournament, twoPools } from "../game-setup-fixtures";

// The Playoffs tab and Edit round format (RALLY-81).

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
  savePlayoffs: jest.fn(),
  saveRoundFormat: jest.fn(),
}));

const user = {} as User;
beforeEach(() => {
  jest.mocked(useSession).mockReturnValue(fakeSession({ user }));
  jest.mocked(getOrganizerPage).mockResolvedValue(tournament);
  jest.mocked(router.canGoBack).mockReturnValue(true);
});

const press = (name: string | RegExp) => userEvent.press(screen.getByRole("button", { name }));

const showPlayoffs = async (setup: GameSetup = twoPools()) => {
  jest.mocked(getGameSetup).mockResolvedValue(setup);
  await render(<GameSetupScreen id="t1" divisionId="d1" initialTab="playoffs" />);
  await screen.findByRole("header", { name: "4v4 Co-ed C / C+" });
};

const slots = (match: string) =>
  within(screen.getByTestId("bracket")).getByLabelText(new RegExp(`^${match}`));

describe("Playoffs tab", () => {
  it("shows the defaults: Gold bracket, 8 teams, a third place game", async () => {
    await showPlayoffs();

    expect(screen.getByText("12 teams in 2 pools")).toBeOnTheScreen();
    expect(screen.getByLabelText("Playoff name")).toHaveDisplayValue("Gold bracket");
    expect(screen.getByRole("radio", { name: "8" })).toBeChecked();
    expect(screen.getByRole("switch", { name: "Third place game" })).toHaveProp("value", true);
  });

  it("previews the bracket from the pools, as in the mock-up", async () => {
    await showPlayoffs();

    expect(slots("Quarterfinals match 1:")).toHaveProp(
      "accessibilityLabel",
      "Quarterfinals match 1: A1 against B4",
    );
    expect(slots("Quarterfinals match 2:")).toHaveProp(
      "accessibilityLabel",
      "Quarterfinals match 2: B2 against A3",
    );
    expect(slots("Semifinals match 1:")).toHaveProp(
      "accessibilityLabel",
      "Semifinals match 1: W QF1 against W QF2",
    );
    const bracket = within(screen.getByTestId("bracket"));
    expect(bracket.getByText("QUARTERS")).toBeOnTheScreen();
    expect(bracket.getByText("FINAL")).toBeOnTheScreen();
    expect(bracket.getByText("3RD PLACE")).toBeOnTheScreen();
    expect(bracket.getByText("L SF1")).toBeOnTheScreen();
  });

  it("uses the Pools tab's draft when no pools are saved", async () => {
    await showPlayoffs(emptySetup());

    expect(slots("Quarterfinals match 1:")).toHaveProp(
      "accessibilityLabel",
      "Quarterfinals match 1: A1 against A8",
    );
  });

  it("can't take more teams than are registered", async () => {
    await showPlayoffs();

    expect(screen.getByRole("radio", { name: "16" })).toBeDisabled();
    expect(screen.getByRole("radio", { name: "4" })).toBeEnabled();
  });
});

describe("Playoffs tab teams and rounds", () => {
  it("has no third place game with 2 teams", async () => {
    await showPlayoffs();

    await userEvent.press(screen.getByRole("radio", { name: "2" }));

    const third = screen.getByRole("switch", { name: "Third place game" });
    expect(third).toBeDisabled();
    expect(third).toHaveProp("value", false);
    expect(within(screen.getByTestId("bracket")).queryByText("3RD PLACE")).not.toBeOnTheScreen();
  });

  it("lists the rounds in use with their formats", async () => {
    await showPlayoffs();

    expect(screen.getByText("Quarterfinals · 4 games")).toBeOnTheScreen();
    expect(screen.getByText("Semifinals · 2 games")).toBeOnTheScreen();
    expect(screen.getByText("Finals · 2 games")).toBeOnTheScreen();
    expect(screen.getByText("Best of 3 · 25 pts · no cap")).toBeOnTheScreen();

    await userEvent.press(screen.getByRole("radio", { name: "4" }));
    expect(screen.queryByText(/^Quarterfinals/)).not.toBeOnTheScreen();
    await fireEvent(screen.getByRole("switch", { name: "Third place game" }), "valueChange", false);
    expect(screen.getByText("Finals · 1 game")).toBeOnTheScreen();
  });

  it("opens a round's format with the playoff's name and games", async () => {
    await showPlayoffs();

    await userEvent.press(screen.getByRole("link", { name: "Edit the Quarterfinals format" }));

    expect(router.push).toHaveBeenCalledWith(
      "/tournaments/t1/game-setup/d1/rounds/quarterfinal?playoff=Gold%20bracket&games=4",
    );
  });
});

describe("Playoffs tab saving", () => {
  it("saves the name, team count and third place game", async () => {
    jest.mocked(savePlayoffs).mockResolvedValue(twoPools());
    await showPlayoffs();
    await userEvent.clear(screen.getByLabelText("Playoff name"));
    await userEvent.type(screen.getByLabelText("Playoff name"), "Silver ");
    await userEvent.press(screen.getByRole("radio", { name: "4" }));

    await press("Save");

    expect(savePlayoffs).toHaveBeenCalledWith(user, "t1", "d1", {
      name: "Silver",
      teamCount: 4,
      thirdPlaceGame: true,
    });
    expect(await screen.findByText("Playoffs saved")).toBeOnTheScreen();
  });

  it("keeps the edits and shows the error when saving fails", async () => {
    jest.mocked(savePlayoffs).mockRejectedValue(new ApiError(400, "Only 12 teams are registered."));
    await showPlayoffs();
    await userEvent.press(screen.getByRole("radio", { name: "4" }));

    await press("Save");

    expect(await screen.findByText("Only 12 teams are registered.")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "4" })).toBeChecked();
  });

  it("needs a name", async () => {
    await showPlayoffs();

    await userEvent.clear(screen.getByLabelText("Playoff name"));

    expect(screen.getByText("Give the playoff a name.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });
});

// ---------- Edit round format ----------

const showRound = async (round = "quarterfinal", setup: GameSetup = twoPools()) => {
  jest.mocked(getGameSetup).mockResolvedValue(setup);
  await render(
    <RoundFormatScreen id="t1" divisionId="d1" round={round} playoff="Gold bracket" games={4} />,
  );
};

describe("Edit round format", () => {
  it("shows the round, its playoff and games, and its format", async () => {
    await showRound();

    expect(await screen.findByRole("header", { name: "Quarterfinals" })).toBeOnTheScreen();
    expect(screen.getByText("Gold bracket · 4 games")).toBeOnTheScreen();
    expect(screen.getByText("MATCH FORMAT")).toBeOnTheScreen();
    expect(screen.getByText("3")).toBeOnTheScreen();
  });

  it("saves straight away, then goes back to Playoffs", async () => {
    jest.mocked(saveRoundFormat).mockResolvedValue(twoPools());
    await showRound();
    await screen.findByRole("header", { name: "Quarterfinals" });

    await press("Increase sets per match");
    await press("Save");

    expect(saveRoundFormat).toHaveBeenCalledWith(user, "t1", "d1", "QUARTERFINAL", {
      ...DEFAULT_ROUND_FORMATS.QUARTERFINAL,
      setsPerMatch: 4,
    });
    expect(router.back).toHaveBeenCalled();
  });

  it("back discards the edits without asking", async () => {
    await showRound();
    await screen.findByRole("header", { name: "Quarterfinals" });
    await press("Increase sets per match");

    await press("Back");

    expect(router.back).toHaveBeenCalled();
    expect(saveRoundFormat).not.toHaveBeenCalled();
  });

  it("says when the round doesn't exist", async () => {
    await showRound("eighth-final");

    expect(await screen.findByText("This playoff round couldn't be found.")).toBeOnTheScreen();
  });

  it("shows 'Format saved' on Playoffs once back", async () => {
    jest.mocked(saveRoundFormat).mockResolvedValue(twoPools());
    await showRound();
    await screen.findByRole("header", { name: "Quarterfinals" });
    await press("Save");
    await screen.unmount();

    await showPlayoffs();

    expect(screen.getByText("Format saved")).toBeOnTheScreen();
  });
});
