// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { interestCategories } from "@/lib/interests";
import {
  getInterestTags,
  getSharedInterestKeys,
  interestLabel,
  interestTags,
} from "@/lib/player-preferences";
import type { InterestKey, PositionKey, SavedInterests } from "@/lib/player-preferences";

export type PlayerFilters = {
  positions: PositionKey[];
  interests: InterestKey[];
};
export type PlayerSort = "recommended" | "name";
export type SearchablePlayer = {
  id: string;
  displayName: string;
  interests?: SavedInterests;
};
export const emptyPlayerFilters = (): PlayerFilters => ({
  positions: [],
  interests: [],
});
export const playerFilterCount = (filters: PlayerFilters) =>
  filters.positions.length + filters.interests.length;
export const clonePlayerFilters = (filters: PlayerFilters): PlayerFilters => ({
  positions: [...filters.positions],
  interests: [...filters.interests],
});
export function togglePlayerFilter<T>(values: T[], value: T): T[] {
  return values.includes(value)
    ? values.filter((current) => current !== value)
    : [...values, value];
}

function matchesPlayer(player: SearchablePlayer, query: string, filters: PlayerFilters) {
  const textMatches = !query || player.displayName.toLocaleLowerCase().includes(query);
  return (
    textMatches &&
    (filters.positions.length === 0 ||
      filters.positions.some((value) => player.interests?.positions.includes(value))) &&
    (filters.interests.length === 0 ||
      filters.interests.some((value) => getInterestTags(player.interests).has(value)))
  );
}

// The labels of the player's interests that the applied filters match, so the
// card can highlight them: a chosen position, a format with a chosen surface or
// team size, and Co-ed for Mixed.
export function matchingInterestLabels(
  interests: SavedInterests | undefined,
  filters: PlayerFilters,
): string[] {
  return interestCategories.flatMap((category) =>
    (interests?.[category] ?? [])
      .filter((key) =>
        category === "positions"
          ? filters.positions.includes(key as PositionKey)
          : interestTags(category, key).some((tag) => filters.interests.includes(tag)),
      )
      .map((key) => interestLabel(category, key)),
  );
}

function sharedInterestCount(player: SearchablePlayer, viewerKeys: Set<string>) {
  return [...getSharedInterestKeys(player.interests)].filter((key) => viewerKeys.has(key)).length;
}

// Work on a new array so sorting never reorders the loaded directory or another tab's data.
export function filterPlayers<T extends SearchablePlayer>(
  players: readonly T[],
  query: string,
  filters: PlayerFilters,
  sort: PlayerSort = "recommended",
  viewerInterests?: SavedInterests,
): T[] {
  const normalized = query.trim().toLocaleLowerCase();
  const viewerKeys = getSharedInterestKeys(viewerInterests);
  return players
    .filter((player) => matchesPlayer(player, normalized, filters))
    .sort((left, right) => {
      const relevance =
        sort === "recommended"
          ? sharedInterestCount(right, viewerKeys) - sharedInterestCount(left, viewerKeys)
          : 0;
      return (
        relevance ||
        left.displayName.localeCompare(right.displayName, undefined, { sensitivity: "base" }) ||
        left.id.localeCompare(right.id)
      );
    });
}
