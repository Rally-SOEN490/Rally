// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { render, screen, userEvent } from "@testing-library/react-native";
import { PlayerCard, type PlayerCardData } from "@/components/playerCard";

const player: PlayerCardData = {
  id: "player-1",
  displayName: "John Smith",
  lookingForTeam: false,
};

it("renders real identity and unknown metadata without fabricated statistics", async () => {
  await render(<PlayerCard player={player} />);
  expect(screen.getByText("John Smith")).toBeOnTheScreen();
  expect(screen.getByText("JS")).toBeOnTheScreen();
  expect(screen.getByText("Interested In")).toBeOnTheScreen();
  expect(screen.queryByText("Position not set")).not.toBeOnTheScreen();
  expect(screen.getByText("Preferences not available yet")).toBeOnTheScreen();
  expect(screen.getByLabelText("Matches: Not available yet")).toBeOnTheScreen();
  expect(screen.queryByText("C+")).not.toBeOnTheScreen();
});

it("keeps unavailable actions disabled rather than pretending they succeeded", async () => {
  await render(<PlayerCard player={player} />);
  expect(screen.getByRole("button", { name: "View profile: John Smith" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Message: John Smith" })).toBeDisabled();
});

it("passes the selected stable player ID to supported actions", async () => {
  const view = jest.fn();
  const message = jest.fn();
  await render(<PlayerCard player={player} onViewProfile={view} onMessage={message} />);
  await userEvent.press(screen.getByRole("button", { name: "View profile: John Smith" }));
  await userEvent.press(screen.getByRole("button", { name: "Message: John Smith" }));
  expect(view).toHaveBeenCalledWith("player-1");
  expect(message).toHaveBeenCalledWith("player-1");
});

it("links the player's name to their profile when the card can open it", async () => {
  const view = jest.fn();
  await render(<PlayerCard player={player} onViewProfile={view} />);
  await userEvent.press(screen.getByRole("link", { name: "John Smith" }));
  expect(view).toHaveBeenCalledWith("player-1");
});

it("leaves the name as plain text when profiles can't be opened", async () => {
  await render(<PlayerCard player={player} />);
  expect(screen.getByText("John Smith")).toBeOnTheScreen();
  expect(screen.queryByRole("link")).not.toBeOnTheScreen();
});

it("shows supplied preferences and distinguishes zero statistics from unknown", async () => {
  await render(
    <PlayerCard
      player={{
        ...player,
        positions: ["Setter", "Outside"],
        stats: { matches: 0, wins: 2, topFour: 0 },
      }}
    />,
  );
  expect(screen.getByText("Setter")).toBeOnTheScreen();
  expect(screen.getByLabelText("Matches: 0")).toBeOnTheScreen();
  expect(screen.getByLabelText("Wins: 2")).toBeOnTheScreen();
  expect(screen.getByLabelText("Top 4: 0")).toBeOnTheScreen();
  expect(screen.getByLabelText("Events: Not available yet")).toBeOnTheScreen();
});

it("reveals overflow preferences and closes the accessible dialog", async () => {
  const formats = ["Grass 4s", "Beach", "Indoors 6s", "Nine-man", "Co-ed"];
  await render(<PlayerCard player={{ ...player, formats }} />);
  expect(screen.getByText("+1 more")).toBeOnTheScreen();
  expect(screen.queryByText("Co-ed")).not.toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Show all interests" }));
  expect(screen.getByText("Co-ed")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByText("Co-ed")).not.toBeOnTheScreen();
});

it("handles whitespace, a single Unicode name, and the availability flag", async () => {
  await render(
    <PlayerCard player={{ ...player, displayName: "  Élodie  ", lookingForTeam: true }} />,
  );
  expect(screen.getByText("É")).toBeOnTheScreen();
  expect(screen.getByText("Élodie")).toBeOnTheScreen();
  expect(screen.getByText("Looking for a team")).toBeOnTheScreen();
});

it("includes positions in interest overflow without dropping data", async () => {
  await render(
    <PlayerCard
      player={{
        ...player,
        formats: ["Grass 4s", "Co-ed", "Beach", "Indoors 6s"],
        positions: ["Setter"],
      }}
    />,
  );
  expect(screen.getByText("Grass 4s")).toBeOnTheScreen();
  expect(screen.getByText("Setter")).toBeOnTheScreen();
  expect(screen.getByText("Co-ed")).toBeOnTheScreen();
  expect(screen.getByText("Beach")).toBeOnTheScreen();
  expect(screen.queryByText("Indoors 6s")).not.toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Show all interests" }));
  expect(screen.getByText("Indoors 6s")).toBeOnTheScreen();
});

// Léa's seven interests, as the directory passes them.
const lea: PlayerCardData = {
  ...player,
  formats: ["Beach 2s", "Indoor 6s"],
  positions: ["Outside", "Setter"],
  clubs: ["CKVC"],
  other: ["Co-ed", "Tournaments"],
};

it("shows clubs and other interests too, counting them in +N more", async () => {
  await render(<PlayerCard player={lea} />);

  for (const shown of ["Beach 2s", "Outside", "Setter", "Indoor 6s"])
    expect(screen.getByText(shown)).toBeOnTheScreen();
  expect(screen.getByText("+3 more")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Show all interests" }));
  for (const extra of ["Co-ed", "Tournaments", "CKVC"])
    expect(screen.getByText(extra)).toBeOnTheScreen();
});

it("highlights every chip the filters match and moves them to the front", async () => {
  await render(<PlayerCard player={lea} highlighted={["Indoor 6s", "Setter", "Co-ed"]} />);

  expect(screen.getByLabelText("Indoor 6s, matches your filters")).toBeOnTheScreen();
  expect(screen.getByLabelText("Setter, matches your filters")).toBeOnTheScreen();
  // Co-ed was hidden behind +N more; matching brings it into the first four.
  expect(screen.getByLabelText("Co-ed, matches your filters")).toBeOnTheScreen();
  expect(screen.getByLabelText("Beach 2s")).toBeOnTheScreen();
  expect(screen.queryByText("Outside")).not.toBeOnTheScreen();
  expect(screen.getByText("+3 more")).toBeOnTheScreen();
});

it("highlights nothing without filters", async () => {
  await render(<PlayerCard player={lea} />);

  expect(screen.queryByLabelText(/matches your filters/)).not.toBeOnTheScreen();
});

it("treats invalid and missing metric values as unknown", async () => {
  await render(
    <PlayerCard player={{ ...player, stats: { matches: -1, wins: 1.5, topFour: NaN } }} />,
  );
  for (const metric of ["Matches", "Wins", "Top 4", "Events"]) {
    expect(screen.getByLabelText(`${metric}: Not available yet`)).toBeOnTheScreen();
  }
});
