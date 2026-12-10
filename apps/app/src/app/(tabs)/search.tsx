// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PlayerFilterBar } from "@/components/playerFilterBar";
import { PlayerFiltersSheet } from "@/components/playerFilters";
import { usePlayerFilters } from "@/hooks/usePlayerFilters";
import type { SavedInterests } from "@/lib/player-preferences";
import { PlayerDirectory } from "@/components/playerDirectory";
import { SearchBanner } from "@/components/searchBanner";
import { SearchBar } from "@/components/searchBar";
import { usePlayerResults } from "@/components/search/usePlayerResults";
import { useTournamentFilterState } from "@/components/search/useTournamentFilterState";
import { useTournamentResults } from "@/components/search/useTournamentResults";
import { SegmentedToggle } from "@/components/searchToggle";
import { TournamentDirectory } from "@/components/tournamentDirectory";
import { TournamentFiltersSheet } from "@/components/tournamentFilters";
import { colors } from "@/constants/rallyTheme";
import { tournamentPaths } from "@/lib/organizer-tournaments";
import { playerProfilePath } from "@/lib/player-profile";
import { useSearchFonts } from "@/lib/search-fonts";
import { useSession } from "@/lib/session";
import { filterTournaments, type Tournament } from "@/lib/tournaments";
import { searchCopy as copy } from "@/translations/search.en";

const TABS = [
  { value: "tournaments", label: copy.tabs.tournaments },
  { value: "players", label: copy.tabs.players },
] as const;

type SearchTab = (typeof TABS)[number]["value"];

let lastSelectedTab: SearchTab = "tournaments";

const openTournament = (tournament: Tournament) => router.push(tournamentPaths.page(tournament.id));
// The directory leaves out the viewer, so this is always someone else's profile.
const openPlayer = (id: string) => router.push(playerProfilePath(id));

// The search field, the current mode’s filter button, and the tabs.
function SearchControls({
  tab,
  onSelectTab,
  query,
  onChangeQuery,
  fonts,
  filters,
  playerFilters,
}: {
  tab: SearchTab;
  onSelectTab: (tab: SearchTab) => void;
  query: string;
  onChangeQuery: (query: string) => void;
  fonts: ReturnType<typeof useSearchFonts>;
  filters: ReturnType<typeof useTournamentFilterState>;
  playerFilters: ReturnType<typeof usePlayerFilters>;
}) {
  return (
    <View style={styles.controls}>
      <SearchBar
        value={query}
        onChangeText={onChangeQuery}
        mode={tab}
        fontFamily={fonts.regular}
        onPressFilter={tab === "tournaments" ? filters.openSheet : playerFilters.open}
        activeFilterCount={tab === "tournaments" ? filters.activeCount : playerFilters.count}
      />
      <SegmentedToggle
        options={TABS}
        selected={tab}
        onChange={onSelectTab}
        fontFamily={fonts.semibold}
      />
    </View>
  );
}

// The tournament or player list, depending on the tab.
function SearchResults({
  tab,
  query,
  clearSearch,
  fonts,
  players,
  tournaments,
  filters,
  playerFilters,
  viewerInterests,
}: {
  tab: SearchTab;
  query: string;
  clearSearch: () => void;
  fonts: ReturnType<typeof useSearchFonts>;
  players: ReturnType<typeof usePlayerResults>;
  tournaments: ReturnType<typeof useTournamentResults>;
  filters: ReturnType<typeof useTournamentFilterState>;
  playerFilters: ReturnType<typeof usePlayerFilters>;
  viewerInterests?: SavedInterests;
}) {
  return (
    <>
      {tab === "tournaments" && (
        <TournamentDirectory
          tournaments={tournaments.tournaments}
          query={query}
          filters={filters.applied}
          // The spinner only replaces an empty list; a refresh keeps the results.
          loading={tournaments.loading && tournaments.tournaments.length === 0}
          error={tournaments.error}
          retry={tournaments.retry}
          fonts={fonts}
          clearSearch={clearSearch}
          clearFilters={filters.clearApplied}
          removeFilter={(update) => filters.setApplied(update)}
          onOpen={openTournament}
        />
      )}

      {tab === "players" && (
        <PlayerFilterBar
          filters={playerFilters.filters}
          sort={playerFilters.sort}
          fonts={fonts}
          onRemove={playerFilters.remove}
          onSort={playerFilters.setSort}
        />
      )}
      {tab === "players" && (
        <PlayerDirectory
          filters={playerFilters.filters}
          sort={playerFilters.sort}
          clearFilters={playerFilters.clear}
          viewerInterests={viewerInterests}
          players={players.players}
          query={query}
          loading={players.loading}
          error={players.error}
          retry={players.retry}
          clearSearch={clearSearch}
          fonts={fonts}
          onOpenPlayer={openPlayer}
        />
      )}
    </>
  );
}

export default function SearchScreen() {
  const [query, setQuery] = useState("");
  const fonts = useSearchFonts();
  const [tab, setTab] = useState<SearchTab>(lastSelectedTab);
  const { user, account } = useSession();
  const playerFilters = usePlayerFilters();
  const players = usePlayerResults(tab === "players", user);
  const tournaments = useTournamentResults(tab === "tournaments", user);
  const filters = useTournamentFilterState();

  const selectTab = (nextTab: SearchTab) => {
    lastSelectedTab = nextTab;
    setTab(nextTab);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SearchBanner
          fontFamily={fonts.semibold}
          regularFontFamily={fonts.regular}
          mediumFontFamily={fonts.medium}
        />

        <SearchControls
          tab={tab}
          onSelectTab={selectTab}
          query={query}
          onChangeQuery={setQuery}
          fonts={fonts}
          filters={filters}
          playerFilters={playerFilters}
        />

        <SearchResults
          tab={tab}
          query={query}
          clearSearch={() => setQuery("")}
          fonts={fonts}
          players={players}
          tournaments={tournaments}
          filters={filters}
          playerFilters={playerFilters}
          viewerInterests={account?.interests}
        />
      </ScrollView>
      <PlayerFiltersSheet
        visible={tab === "players" && playerFilters.visible}
        filters={playerFilters.draft}
        onChange={playerFilters.setDraft}
        onClose={playerFilters.close}
        onApply={playerFilters.apply}
        fonts={fonts}
      />
      <TournamentFiltersSheet
        visible={filters.sheetVisible}
        filters={filters.draft}
        resultCount={filterTournaments(tournaments.tournaments, query, filters.draft).length}
        onClose={filters.closeSheet}
        onChange={filters.setDraft}
        onApply={filters.applyDraft}
        onClear={filters.clearDraft}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: {
    padding: 17,
    width: "100%",
    maxWidth: 442,
    alignSelf: "center",
    paddingBottom: 120, // room for the floating nav bar
    gap: 16,
  },
  controls: { gap: 4 },
});
