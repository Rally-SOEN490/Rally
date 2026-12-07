// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SegmentedToggle } from "@/components/searchToggle";
import {
  playoffDraftChanged,
  poolsDraftChanged,
  toPlayoffDraft,
  toPoolsDraft,
  type GameSetup,
} from "@/lib/game-setup";
import { tournamentPaths } from "@/lib/organizer-tournaments";
import type { OrganizerPage } from "@/lib/tournaments";
import { tournamentCopy } from "@/translations/tournaments.en";
import { BackButton, PageStatus } from "../page/loadPage";
import { pageStyles } from "../page/pageStyles";
import { GREEN } from "../styles";
import { useLeaveConfirmation } from "../useLeaveConfirmation";
import { useSavedNotice } from "./parts";
import { PlayoffsTab } from "./playoffsTab";
import { PoolsTab } from "./poolsTab";
import { takePendingNotice } from "./roundFormatScreen";
import { gameSetupStyles as styles } from "./styles";
import { useDivisionSetup } from "./useDivisionSetup";

const copy = tournamentCopy.gameSetup;

export const GAME_SETUP_TABS = ["pools", "playoffs", "schedule"] as const;
export type GameSetupTab = (typeof GAME_SETUP_TABS)[number];

const TAB_OPTIONS = GAME_SETUP_TABS.map((tab) => ({ value: tab, label: copy.tabs[tab] }));

// Holds the Schedule tab's place until its story is built.
function ComingSoonTab() {
  const { title, message } = copy.soon.schedule;
  return (
    <View style={styles.soonCard} accessibilityLiveRegion="polite">
      <View style={styles.soonIcon}>
        <Ionicons name="calendar-outline" size={26} color={GREEN} />
      </View>
      <Text style={styles.soonTitle}>{title}</Text>
      <Text style={styles.soonMessage}>{message}</Text>
    </View>
  );
}

// Back to where it was opened from. Opened directly, as from a link on the
// web, it goes to the list of divisions, or to the tournament's page when
// there is no list to show.
const backFallback = ({ id, divisions }: Pick<OrganizerPage, "id" | "divisions">) =>
  divisions.length > 1 ? tournamentPaths.gameSetup(id) : tournamentPaths.page(id);

// The screen's top: back, title, the tabs, then the division and `detail`.
function Header({
  page,
  setup,
  tab,
  onTab,
  detail,
}: {
  page: OrganizerPage;
  setup: GameSetup;
  tab: GameSetupTab;
  onTab: (tab: GameSetupTab) => void;
  detail: string;
}) {
  return (
    <>
      <View style={styles.header}>
        <BackButton fallback={backFallback(page)} />
        <View style={styles.headerText}>
          <Text style={styles.headerTitle} accessibilityRole="header">
            {copy.title}
          </Text>
          <Text style={styles.headerDetail} numberOfLines={1}>
            {page.name}
          </Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>
      <SegmentedToggle options={TAB_OPTIONS} selected={tab} onChange={onTab} size="large" />
      <View>
        <Text style={styles.divisionTitle} accessibilityRole="header">
          {setup.division.name}
        </Text>
        <Text style={styles.divisionDetail}>{detail}</Text>
      </View>
    </>
  );
}

// Back from Assign teams or Edit format: fetches the Game set up again, keeping
// the tabs' unsaved edits (D5), and shows "Format saved" if it was.
function useBackInView(refresh: () => Promise<void>, show: (notice: string) => void) {
  const shown = useRef(false);
  const showRef = useRef(show);
  useEffect(() => {
    showRef.current = show;
  });
  useFocusEffect(
    useCallback(() => {
      if (shown.current) void refresh();
      shown.current = true;
      const notice = takePendingNotice();
      if (notice) showRef.current(notice);
    }, [refresh]),
  );
}

type TabsProps = {
  id: string;
  divisionId: string;
  page: OrganizerPage;
  setup: GameSetup;
  setSetup: (setup: GameSetup) => void;
  refresh: () => Promise<void>;
  initialTab: GameSetupTab;
};

function GameSetupTabs({ id, divisionId, page, setup, setSetup, refresh, initialTab }: TabsProps) {
  const [tab, setTab] = useState<GameSetupTab>(initialTab);
  // Each tab's unsaved edits live here, so switching tabs keeps them (S1).
  const [poolsDraft, setPoolsDraft] = useState(() => toPoolsDraft(setup));
  const [playoffDraft, setPlayoffDraft] = useState(() => toPlayoffDraft(setup));
  const saved = useSavedNotice();
  const changed = poolsDraftChanged(poolsDraft, setup) || playoffDraftChanged(playoffDraft, setup);
  const leave = useLeaveConfirmation(changed, copy.unsavedMessage);
  useBackInView(refresh, saved.show);

  const registered = setup.division.registeredTeams;
  const pools = setup.pools.saved ? setup.pools.pools : poolsDraft.pools;
  const header = (detail: string) => (
    <Header page={page} setup={setup} tab={tab} onTab={setTab} detail={detail} />
  );
  const shared = { id, divisionId, setup, saved };
  return (
    <>
      {tab === "pools" && (
        <PoolsTab
          {...shared}
          draft={poolsDraft}
          setDraft={setPoolsDraft}
          onSaved={(result) => {
            setSetup(result);
            setPoolsDraft(toPoolsDraft(result));
          }}
          header={header(copy.teamsRegistered(registered))}
        />
      )}
      {tab === "playoffs" && (
        <PlayoffsTab
          {...shared}
          draft={playoffDraft}
          setDraft={setPlayoffDraft}
          onSaved={(result) => {
            setSetup(result);
            setPlayoffDraft(toPlayoffDraft(result));
          }}
          poolSizes={pools.map(({ teamCount }) => teamCount)}
          header={header(copy.playoffs.subtitle(registered, pools.length))}
        />
      )}
      {tab === "schedule" && <ScheduleTab header={header(copy.teamsRegistered(registered))} />}
      {leave.dialog}
    </>
  );
}

function ScheduleTab({ header }: { header: ReactNode }) {
  return (
    <SafeAreaView edges={["top"]} style={pageStyles.screen}>
      <ScrollView contentContainerStyle={pageStyles.content}>
        {header}
        <ComingSoonTab />
      </ScrollView>
    </SafeAreaView>
  );
}

// One division's Game set up (RALLY-281): its pools (RALLY-79), playoffs
// (RALLY-81) and schedule, one tab each. It opens on Pools, or on the tab
// in the address (?tab=playoffs).
export function GameSetupScreen({
  id,
  divisionId,
  initialTab = "pools",
}: {
  id: string;
  divisionId: string;
  initialTab?: GameSetupTab;
}) {
  const { loaded, retry, setSetup, refresh } = useDivisionSetup(id, divisionId);
  if (loaded.kind !== "ready")
    return (
      <PageStatus
        loaded={loaded}
        retry={retry}
        fallback={tournamentPaths.page(id)}
        statusCopy={{ loading: copy.loading, retry: copy.retry }}
      />
    );

  const { page, setup } = loaded.page;
  if (!setup)
    return (
      <PageStatus
        loaded={{ kind: "failed", message: copy.divisionNotFound, canRetry: false }}
        retry={retry}
        fallback={backFallback(page)}
      />
    );
  return (
    <GameSetupTabs
      id={id}
      divisionId={divisionId}
      page={page}
      setup={setup}
      setSetup={setSetup}
      refresh={refresh}
      initialTab={initialTab}
    />
  );
}
