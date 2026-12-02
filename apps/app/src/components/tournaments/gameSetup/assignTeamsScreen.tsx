// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { router } from "expo-router";
import { useState } from "react";
import { AccessibilityInfo, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { apiErrorMessage } from "@/lib/api";
import {
  dropTeam,
  findTeam,
  poolSpots,
  saveAssignment,
  startingSeeds,
  swapIntoPool,
  type GameSetup,
  type SeedLists,
  type Slot,
} from "@/lib/game-setup";
import { tournamentPaths } from "@/lib/organizer-tournaments";
import { useSession } from "@/lib/session";
import { tournamentCopy } from "@/translations/tournaments.en";
import { BackButton, PageStatus } from "../page/loadPage";
import { pageStyles } from "../page/pageStyles";
import { useLeaveConfirmation } from "../useLeaveConfirmation";
import { formStyles as styles } from "./formStyles";
import { BarButton, ChoiceSheet, ErrorLine, ScreenTitle, useSavedNotice } from "./parts";
import { FloatingRow, TeamRow, type RowAction } from "./teamRow";
import { useDivisionSetup } from "./useDivisionSetup";
import { useTeamDrag, type DragState, type TeamDragController } from "./useTeamDrag";

const copy = tournamentCopy.gameSetup;

// Applies a row's action: move up, move down, or swap into another pool.
const applyAction = (lists: SeedLists, from: Slot, action: RowAction): SeedLists => {
  if (action === "moveUp") return dropTeam(lists, from, { ...from, index: from.index - 1 });
  if (action === "moveDown") return dropTeam(lists, from, { ...from, index: from.index + 1 });
  return swapIntoPool(lists, from, Number(action.slice("swap:".length)));
};

type EditorProps = {
  id: string;
  divisionId: string;
  setup: GameSetup;
  onSaved: (setup: GameSetup) => void;
};

// The teams in each pool, and saving them. `moved` says something changed
// since the screen opened or the last save.
function useAssignment({ id, divisionId, setup, onSaved }: EditorProps) {
  const { user } = useSession();
  const [lists, setLists] = useState(() => startingSeeds(setup));
  const [moved, setMoved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saved = useSavedNotice();
  const pools = setup.pools.pools;

  // Moves a team, then tells screen readers where it is now.
  const change = (next: SeedLists, teamId: string) => {
    setLists(next);
    setMoved(true);
    const at = findTeam(next, teamId);
    const team = setup.teams.find(({ id: candidate }) => candidate === teamId)?.name ?? "";
    AccessibilityInfo.announceForAccessibility(
      copy.assign.moved(team, at.index + 1, pools[at.pool].name),
    );
  };

  const save = async () => {
    if (!user) return;
    setSaving(true);
    setError(null);
    try {
      const body = pools.map((pool, index) => ({ poolId: pool.id!, teamIds: lists[index] }));
      onSaved(await saveAssignment(user, id, divisionId, body));
      setMoved(false);
      saved.show(copy.assign.saved);
    } catch (failure) {
      setError(apiErrorMessage(failure));
    } finally {
      setSaving(false);
    }
  };
  return { lists, moved, change, save, saving, error, notice: saved.notice };
}

// One pool: its green header, then its teams by seed.
type PoolTeamsProps = {
  setup: GameSetup;
  poolIndex: number;
  lists: SeedLists;
  drag: DragState;
  controller: TeamDragController;
  registerRow: (slot: Slot, view: View | null) => void;
  onAction: (from: Slot, teamId: string, action: RowAction) => void;
};

// A pool's green header: its name, format and size.
function PoolHead({ setup, poolIndex }: Pick<PoolTeamsProps, "setup" | "poolIndex">) {
  const pool = setup.pools.pools[poolIndex];
  return (
    <>
      <View style={styles.poolHead}>
        <Text style={styles.poolHeadName} accessibilityRole="header">
          {pool.name}
        </Text>
        <Text style={styles.poolHeadDetail}>
          {copy.assign.poolDetail(copy.pools.formats[setup.pools.format], pool.teamCount)}
        </Text>
      </View>
      <View style={styles.columns} importantForAccessibility="no-hide-descendants">
        <Text style={[styles.columnLabel, styles.seedColumn]}>{copy.assign.seed}</Text>
        <Text style={styles.columnLabel}>{copy.assign.team}</Text>
      </View>
    </>
  );
}

function PoolTeams(props: PoolTeamsProps) {
  const { setup, poolIndex, lists, drag, controller, registerRow, onAction } = props;
  const pools = setup.pools.pools;
  const pool = pools[poolIndex];
  const names = new Map(setup.teams.map((team) => [team.id, team.name]));
  const otherPools = pools
    .map((other, index) => ({ index, name: other.name }))
    .filter(({ index }) => index !== poolIndex);
  const isAt = (slot: Slot | null | undefined, index: number) =>
    slot?.pool === poolIndex && slot.index === index;
  return (
    <View style={styles.poolList}>
      <PoolHead setup={setup} poolIndex={poolIndex} />
      {lists[poolIndex].map((teamId, index) => (
        <TeamRow
          key={teamId}
          pool={poolIndex}
          index={index}
          team={names.get(teamId) ?? ""}
          poolName={pool.name}
          poolSize={lists[poolIndex].length}
          otherPools={otherPools}
          divided={index > 0}
          state={isAt(drag?.from, index) ? "source" : isAt(drag?.target, index) ? "target" : "idle"}
          controller={controller}
          registerRow={registerRow}
          onAction={(action) => onAction({ pool: poolIndex, index }, teamId, action)}
        />
      ))}
    </View>
  );
}

// Asks before leaving with moves not saved (B8).
function LeaveSheet({
  question,
}: {
  question: ReturnType<typeof useLeaveConfirmation>["question"];
}) {
  if (!question.asking) return null;
  return (
    <ChoiceSheet
      testID="leave-sheet"
      icon="warning"
      tone="warning"
      title={copy.leaveSheet.title}
      message={copy.leaveSheet.message}
      confirmLabel={copy.leaveSheet.leave}
      cancelLabel={copy.leaveSheet.keep}
      onConfirm={question.leave}
      onCancel={question.keepEditing}
      danger
    />
  );
}

function AssignTeamsEditor(props: EditorProps) {
  const { id, divisionId, setup } = props;
  const { lists, moved, change, save, saving, error, notice } = useAssignment(props);
  const leave = useLeaveConfirmation(moved, copy.leaveSheet.message);
  const { drag, controller, ghostTop, screenRef, scrollRef, onScroll, registerRow } = useTeamDrag(
    (from, to) => change(dropTeam(lists, from, to), lists[from.pool][from.index]),
  );
  const dragged = drag && lists[drag.from.pool][drag.from.index];
  return (
    <SafeAreaView edges={["top"]} style={pageStyles.screen} ref={screenRef}>
      <ScrollView
        ref={scrollRef}
        onScroll={(event) => onScroll(event.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
        scrollEnabled={!drag}
        contentContainerStyle={pageStyles.content}
      >
        <BackButton fallback={tournamentPaths.divisionSetup(id, divisionId)} />
        <ScreenTitle
          title={copy.assign.title}
          subtitle={copy.assign.subtitle(setup.division.name, setup.division.registeredTeams)}
        />
        {setup.assignment && !setup.assignment.complete && (
          <Text style={styles.summary}>{copy.assign.newDraft}</Text>
        )}
        {setup.pools.pools.map((pool, poolIndex) => (
          <PoolTeams
            key={pool.id}
            {...{ setup, poolIndex, lists, drag, controller, registerRow }}
            onAction={(from, teamId, action) => change(applyAction(lists, from, action), teamId)}
          />
        ))}
      </ScrollView>
      <ErrorLine error={error} />
      <SafeAreaView edges={["bottom"]} style={styles.bar}>
        <BarButton label={copy.assign.save} onPress={() => void save()} busy={saving} />
      </SafeAreaView>
      {drag && dragged && (
        <FloatingRow
          top={ghostTop}
          team={setup.teams.find((team) => team.id === dragged)?.name ?? ""}
          seed={drag.from.index + 1}
        />
      )}
      {notice}
      <LeaveSheet question={leave.question} />
    </SafeAreaView>
  );
}

// Opened directly (a web link) when the saved pools don't fit the teams: says
// so, with a way back to Pools (B10).
function NotReady({ id, divisionId }: { id: string; divisionId: string }) {
  const pools = tournamentPaths.divisionSetup(id, divisionId);
  return (
    <SafeAreaView style={pageStyles.screen}>
      <View style={{ padding: 16 }}>
        <BackButton fallback={pools} />
      </View>
      <View style={pageStyles.center}>
        <Text style={pageStyles.error}>{copy.assign.notReady}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace(pools)}
          style={pageStyles.secondaryButton}
        >
          <Text style={pageStyles.secondaryText}>{copy.assign.backToPools}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

// Assign teams (RALLY-79): every registered team in a pool, ordered by seed,
// by dragging or with the accessibility actions. Save keeps the screen open.
export function AssignTeamsScreen({ id, divisionId }: { id: string; divisionId: string }) {
  const { loaded, retry, setSetup } = useDivisionSetup(id, divisionId);
  const fallback = tournamentPaths.divisionSetup(id, divisionId);
  if (loaded.kind !== "ready")
    return (
      <PageStatus
        loaded={loaded}
        retry={retry}
        fallback={fallback}
        statusCopy={{ loading: copy.loading, retry: copy.retry }}
      />
    );
  const { setup } = loaded.page;
  if (!setup)
    return (
      <PageStatus
        loaded={{ kind: "failed", message: copy.divisionNotFound, canRetry: false }}
        retry={retry}
        fallback={tournamentPaths.gameSetup(id)}
      />
    );
  const ready =
    setup.pools.saved && poolSpots(setup.pools.pools, setup.division.registeredTeams) === 0;
  if (!ready) return <NotReady id={id} divisionId={divisionId} />;
  return <AssignTeamsEditor id={id} divisionId={divisionId} setup={setup} onSaved={setSetup} />;
}
