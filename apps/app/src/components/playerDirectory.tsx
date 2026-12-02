// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import type { RallyPlayer } from "@/lib/api";
import type { SearchFonts } from "@/lib/search-fonts";
import { PlayerCard } from "@/components/playerCard";
import { searchCopy as copy } from "@/translations/search.en";
import { playerFilterCopy } from "@/translations/player-filters.en";
import type { InterestCategory } from "@/lib/interests";
import {
  emptyPlayerFilters,
  filterPlayers,
  matchingInterestLabels,
  playerFilterCount,
} from "@/lib/player-filters";
import type { PlayerFilters, PlayerSort } from "@/lib/player-filters";
import { interestLabel } from "@/lib/player-preferences";
import type { SavedInterests } from "@/lib/player-preferences";

type Props = {
  players: RallyPlayer[];
  query: string;
  loading: boolean;
  error?: string;
  retry: () => void;
  clearSearch: () => void;
  clearFilters?: () => void;
  fonts: SearchFonts;
  filters?: PlayerFilters;
  sort?: PlayerSort;
  viewerInterests?: SavedInterests;
  // Opens a player's profile, from their name or View profile.
  onOpenPlayer?: (id: string) => void;
};

function Message({
  title,
  detail,
  action,
  onAction,
  loading,
}: {
  title: string;
  detail?: string;
  action?: string;
  onAction?: () => void;
  loading?: boolean;
}) {
  return (
    <View style={styles.message} accessibilityLiveRegion="polite">
      {loading && <ActivityIndicator color="#24402f" />}
      <Text style={styles.title}>{title}</Text>
      {detail && <Text style={styles.detail}>{detail}</Text>}
      {action && (
        <Pressable accessibilityRole="button" onPress={onAction} style={styles.button}>
          <Text style={styles.buttonText}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function PlayerDirectory({
  players,
  query,
  loading,
  error,
  retry,
  clearSearch,
  clearFilters,
  fonts,
  filters = emptyPlayerFilters(),
  sort = "recommended",
  viewerInterests,
  onOpenPlayer,
}: Props) {
  const visible = filterPlayers(players, query, filters, sort, viewerInterests);
  if (loading) return <Message title={copy.loading} loading />;
  if (error) return <Message title={error} action={copy.retry} onAction={retry} />;
  if (players.length === 0) return <Message title={copy.empty} detail={copy.emptyDetail} />;
  if (visible.length === 0)
    return (
      <Message
        title={copy.noMatches}
        detail={playerFilterCopy.noMatchesDetail}
        action={playerFilterCount(filters) > 0 ? playerFilterCopy.clearFilters : copy.clearSearch}
        onAction={playerFilterCount(filters) > 0 ? clearFilters : clearSearch}
      />
    );
  return (
    <View style={styles.list} accessibilityLabel={playerFilterCopy.matchingPlayers(visible.length)}>
      {visible.map((player) => (
        <PlayerCard
          key={player.id}
          player={cardData(player)}
          fonts={fonts}
          onViewProfile={onOpenPlayer}
          highlighted={matchingInterestLabels(player.interests, filters)}
        />
      ))}
      <Text style={[styles.availability, { fontFamily: fonts.regular }]}>
        {copy.actionsUnavailable}
      </Text>
    </View>
  );
}

// The player's interests as labels, in every category, for the card's chips.
function cardData(player: RallyPlayer) {
  const labels = (category: InterestCategory) =>
    (player.interests?.[category] ?? []).map((key) => interestLabel(category, key));
  return {
    ...player,
    formats: labels("formats"),
    positions: labels("positions"),
    clubs: labels("clubs"),
    other: labels("other"),
  };
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  message: {
    paddingVertical: 32,
    paddingHorizontal: 16,
    gap: 12,
    alignItems: "center",
  },
  title: {
    color: "#24402f",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  detail: { color: "#666666", fontSize: 13, textAlign: "center" },
  button: {
    backgroundColor: "#24402f",
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    justifyContent: "center",
  },
  buttonText: { color: "#ffffff", fontSize: 13, fontWeight: "600" },
  availability: {
    color: "#666666",
    fontSize: 11,
    textAlign: "center",
    paddingVertical: 8,
  },
});
