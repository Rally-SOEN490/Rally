// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { apiErrorMessage } from "@/lib/api";
import {
  addPool,
  changePool,
  hasPoolProblems,
  poolsChangeAssignment,
  poolsDraftChanged,
  poolSpots,
  removePool,
  savePools,
  toPoolsBody,
  validatePools,
  type GameSetup,
  type PoolFormat,
  type PoolsDraft,
  type PoolsProblems,
} from "@/lib/game-setup";
import { tournamentPaths } from "@/lib/organizer-tournaments";
import { useSession } from "@/lib/session";
import { tournamentCopy } from "@/translations/tournaments.en";
import { ConfirmDialog } from "../confirmDialog";
import { pageStyles } from "../page/pageStyles";
import { GREEN, styles as setupStyles } from "../styles";
import { formStyles as styles, OK, WARN } from "./formStyles";
import { BarButton, ChoiceSheet, ErrorLine, TooFewTeams, type SavedNotice } from "./parts";
import { PoolCard } from "./poolCard";

const copy = tournamentCopy.gameSetup;

// "All 12 teams have a spot in a pool", or how many spots to add or remove.
function SpotsHint({ draft, registeredTeams }: { draft: PoolsDraft; registeredTeams: number }) {
  const extra = poolSpots(draft.pools, registeredTeams);
  const spots = registeredTeams + extra;
  const fits = extra === 0;
  const text = fits
    ? copy.pools.allPlaced(registeredTeams)
    : extra > 0
      ? copy.pools.removeSpots(spots, registeredTeams, extra)
      : copy.pools.addSpots(spots, registeredTeams, -extra);
  return (
    <View style={styles.hint} accessibilityLiveRegion="polite">
      <Ionicons
        name={fits ? "checkmark-circle" : "alert-circle"}
        size={18}
        color={fits ? OK : WARN}
      />
      <Text style={fits ? styles.hintOk : styles.hintWarn}>{text}</Text>
    </View>
  );
}

// The format sheet (3b): switching one pool's format switches every pool.
function FormatSheet({
  draft,
  to,
  onConfirm,
  onCancel,
}: {
  draft: PoolsDraft;
  to: PoolFormat;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const sheet = copy.formatSheet;
  const target = copy.pools.formats[to];
  const others = draft.pools.length - 1;
  return (
    <ChoiceSheet
      testID="format-sheet"
      icon="swap-horizontal"
      tone="green"
      title={sheet.title(target)}
      message={
        others === 1 ? sheet.oneOther(draft.pools[1].name, target) : sheet.others(others, target)
      }
      confirmLabel={sheet.confirm}
      cancelLabel={sheet.keep(copy.pools.formats[draft.format])}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

type Props = {
  id: string;
  divisionId: string;
  setup: GameSetup;
  draft: PoolsDraft;
  setDraft: (draft: PoolsDraft) => void;
  // Called with what the server saved.
  onSaved: (setup: GameSetup) => void;
  // The screen's header, toggle and division name, scrolled with the pools.
  header: ReactNode;
  // "Pools saved", shown by the screen.
  saved: SavedNotice;
};

// Saving the pools: Save, or Assign teams, which saves unsaved pools first.
// A save that would clear a complete assignment asks first (A14).
function usePoolsSave({ id, divisionId, setup, draft, onSaved, saved }: Props) {
  const { user } = useSession();
  // Set while "Change the pools?" is open; true to go on to Assign teams.
  const [confirmClear, setConfirmClear] = useState<{ thenAssign: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savedPools = setup.pools.saved
    ? setup.pools.pools.map((pool) => ({ id: pool.id!, teamCount: pool.teamCount }))
    : [];
  const clearsAssignment =
    !!setup.assignment?.complete && poolsChangeAssignment(savedPools, draft.pools);
  const assign = () => router.push(tournamentPaths.assignTeams(id, divisionId));

  const save = async (thenAssign: boolean) => {
    if (!user) return;
    setConfirmClear(null);
    setSaving(true);
    setError(null);
    try {
      onSaved(await savePools(user, id, divisionId, toPoolsBody(draft)));
      if (thenAssign) assign();
      else saved.show(copy.pools.saved);
    } catch (failure) {
      // What they typed stays; only the error shows.
      setError(apiErrorMessage(failure));
    } finally {
      setSaving(false);
    }
  };

  const onSave = (thenAssign: boolean) => {
    // Assign teams works on saved pools, so unsaved ones (even the defaults) are saved first.
    if (thenAssign && !poolsDraftChanged(draft, setup) && setup.pools.saved) return assign();
    if (clearsAssignment) return setConfirmClear({ thenAssign });
    void save(thenAssign);
  };

  const dialog = (
    <ConfirmDialog
      visible={confirmClear !== null}
      title={copy.clearAssignment.title}
      message={copy.clearAssignment.message}
      cancelLabel={copy.clearAssignment.cancel}
      confirmLabel={copy.clearAssignment.confirm}
      onCancel={() => setConfirmClear(null)}
      onConfirm={() => void save(confirmClear?.thenAssign ?? false)}
      danger
    />
  );
  return { onSave, saving, error, dialog };
}

function AddPoolButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={copy.pools.addPool}
      onPress={onPress}
      style={setupStyles.dashedButton}
    >
      <Ionicons name="add" size={20} color={GREEN} />
      <Text style={setupStyles.secondaryText}>{copy.pools.addPool}</Text>
    </Pressable>
  );
}

// Save (about 40%) and Assign teams (about 60%), side by side (A9).
function PoolsBar({
  canSave,
  canAssign,
  saving,
  onSave,
}: {
  canSave: boolean;
  canAssign: boolean;
  saving: boolean;
  onSave: (thenAssign: boolean) => void;
}) {
  return (
    <SafeAreaView edges={["bottom"]} style={styles.bar}>
      <BarButton
        kind="secondary"
        label={copy.pools.save}
        onPress={() => canSave && onSave(false)}
        busy={saving}
        disabled={!canSave}
      />
      <BarButton
        wide
        label={copy.pools.assignTeams}
        icon="arrow-forward"
        onPress={() => onSave(true)}
        disabled={!canAssign || saving}
      />
    </SafeAreaView>
  );
}

// The pools as cards, Add pool, and whether their sizes fit the teams.
function PoolList({
  draft,
  setDraft,
  registeredTeams,
  problems,
  onFormat,
}: {
  draft: PoolsDraft;
  setDraft: (draft: PoolsDraft) => void;
  registeredTeams: number;
  problems: PoolsProblems;
  onFormat: (format: PoolFormat) => void;
}) {
  const [expanded, setExpanded] = useState(0);
  const several = draft.pools.length > 1;
  const onDelete = (index: number) => {
    setDraft(removePool(draft, index));
    setExpanded((current) => (current > index ? current - 1 : current === index ? 0 : current));
  };
  return (
    <>
      {problems.pools.includes("crossPoolNeedsTwoPools") && (
        <Text style={styles.fieldError}>{copy.pools.crossPoolNeedsTwo}</Text>
      )}
      {draft.pools.map((pool, index) => (
        <PoolCard
          key={pool.key}
          pool={pool}
          format={draft.format}
          expanded={expanded === index}
          canDelete={several}
          canCrossPool={several}
          registeredTeams={registeredTeams}
          nameProblem={problems.byPool[index]?.name}
          onToggle={() => setExpanded(expanded === index ? -1 : index)}
          onDelete={() => onDelete(index)}
          onChange={(changes) => setDraft(changePool(draft, index, changes))}
          onFormat={onFormat}
        />
      ))}
      <AddPoolButton
        onPress={() => {
          setDraft(addPool(draft, registeredTeams));
          setExpanded(draft.pools.length);
        }}
      />
      <SpotsHint draft={draft} registeredTeams={registeredTeams} />
    </>
  );
}

// The Pools tab (RALLY-79): a division's pools, their format and match
// formats. Nothing is saved until Save or Assign teams.
export function PoolsTab(props: Props) {
  const { setup, draft, setDraft, header, saved } = props;
  const registeredTeams = setup.division.registeredTeams;
  const [switchTo, setSwitchTo] = useState<PoolFormat | null>(null);
  const { onSave, saving, error, dialog } = usePoolsSave(props);
  if (registeredTeams < 2) return <TooFewTeams header={header} message={copy.pools.needTeams} />;

  const problems = validatePools(draft.format, draft.pools, registeredTeams);
  const invalid = hasPoolProblems(problems);
  const fits = poolSpots(draft.pools, registeredTeams) === 0;
  return (
    <>
      <SafeAreaView edges={["top"]} style={pageStyles.screen}>
        <ScrollView contentContainerStyle={pageStyles.content} keyboardShouldPersistTaps="handled">
          {header}
          <PoolList
            draft={draft}
            setDraft={setDraft}
            registeredTeams={registeredTeams}
            problems={problems}
            // With one pool there is nothing else to switch (F3).
            onFormat={(format) =>
              draft.pools.length > 1 ? setSwitchTo(format) : setDraft({ ...draft, format })
            }
          />
        </ScrollView>
        <ErrorLine error={error} />
        <PoolsBar canSave={!invalid} canAssign={fits && !invalid} saving={saving} onSave={onSave} />
        {saved.notice}
      </SafeAreaView>
      {switchTo && (
        <FormatSheet
          draft={draft}
          to={switchTo}
          onConfirm={() => {
            setDraft({ ...draft, format: switchTo });
            setSwitchTo(null);
          }}
          onCancel={() => setSwitchTo(null)}
        />
      )}
      {dialog}
    </>
  );
}
