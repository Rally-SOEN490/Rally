// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { apiErrorMessage } from "@/lib/api";
import {
  GAME_SETUP_LIMITS,
  PLAYOFF_TEAM_COUNTS,
  ROUND_SLUGS,
  formatSummary,
  playoffRounds,
  savePlayoffs,
  thirdPlaceAllowed,
  validatePlayoff,
  type GameSetup,
  type PlayoffDraft,
  type RoundKind,
} from "@/lib/game-setup";
import { tournamentPaths } from "@/lib/organizer-tournaments";
import { useSession } from "@/lib/session";
import { tournamentCopy } from "@/translations/tournaments.en";
import { pageStyles } from "../page/pageStyles";
import { GREEN, styles as setupStyles } from "../styles";
import { BracketPreview } from "./bracketPreview";
import { formStyles as styles } from "./formStyles";
import { BarButton, ErrorLine, TooFewTeams, type SavedNotice } from "./parts";

const copy = tournamentCopy.gameSetup;

type DraftProps = { draft: PlayoffDraft; setDraft: (draft: PlayoffDraft) => void };

// 2, 4, 8 or 16. Options above the registered teams are off.
function TeamCountChoice({
  draft,
  setDraft,
  registeredTeams,
}: DraftProps & { registeredTeams: number }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{copy.playoffs.teamsToPlayoffs}</Text>
      <View style={setupStyles.segmented} accessibilityRole="radiogroup">
        {PLAYOFF_TEAM_COUNTS.map((count) => {
          const on = count === draft.teamCount;
          const disabled = count > registeredTeams;
          return (
            <Pressable
              key={count}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled }}
              disabled={disabled}
              onPress={() =>
                setDraft({
                  ...draft,
                  teamCount: count,
                  // With 2 teams there are no semifinal losers.
                  thirdPlaceGame: draft.thirdPlaceGame && thirdPlaceAllowed(count),
                })
              }
              style={[
                setupStyles.segment,
                on && setupStyles.segmentOn,
                disabled && setupStyles.disabled,
              ]}
            >
              <Text style={[setupStyles.segmentText, on && setupStyles.segmentTextOn]}>
                {count}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// Off, and dimmed, with 2 teams.
function ThirdPlaceSwitch({ draft, setDraft }: DraftProps) {
  const canThird = thirdPlaceAllowed(draft.teamCount);
  return (
    <View style={[styles.switchRow, !canThird && setupStyles.disabled]}>
      <View style={{ flexShrink: 1 }}>
        <Text style={styles.switchTitle}>{copy.playoffs.thirdPlace}</Text>
        <Text style={styles.switchDetail}>{copy.playoffs.thirdPlaceDetail}</Text>
      </View>
      <Switch
        accessibilityLabel={copy.playoffs.thirdPlace}
        value={draft.thirdPlaceGame && canThird}
        disabled={!canThird}
        accessibilityState={{ disabled: !canThird }}
        onValueChange={(thirdPlaceGame) => setDraft({ ...draft, thirdPlaceGame })}
        trackColor={{ true: GREEN }}
      />
    </View>
  );
}

function SettingsCard({
  draft,
  setDraft,
  registeredTeams,
  nameProblem,
}: DraftProps & { registeredTeams: number; nameProblem?: "nameBlank" | "nameTooLong" }) {
  return (
    <View style={styles.card}>
      <View style={styles.field}>
        <Text style={styles.label}>{copy.playoffs.name}</Text>
        <TextInput
          accessibilityLabel={copy.playoffs.name}
          value={draft.name}
          maxLength={GAME_SETUP_LIMITS.playoffNameMaxLength}
          onChangeText={(name) => setDraft({ ...draft, name })}
          style={setupStyles.input}
        />
        {!!nameProblem && (
          <Text style={styles.fieldError}>{copy.playoffs.problems[nameProblem]}</Text>
        )}
      </View>
      <TeamCountChoice draft={draft} setDraft={setDraft} registeredTeams={registeredTeams} />
      <ThirdPlaceSwitch draft={draft} setDraft={setDraft} />
    </View>
  );
}

// "Quarterfinals · 4 games", its format, and Edit format.
function RoundList({
  id,
  divisionId,
  setup,
  draft,
}: {
  id: string;
  divisionId: string;
  setup: GameSetup;
  draft: PlayoffDraft;
}) {
  const rounds = playoffRounds(draft.teamCount, draft.thirdPlaceGame);
  const edit = (kind: RoundKind, games: number) =>
    router.push(
      tournamentPaths.roundFormat(id, divisionId, ROUND_SLUGS[kind], {
        playoff: draft.name.trim(),
        games,
      }),
    );
  return (
    <View style={styles.roundList}>
      {rounds.map(({ kind, games }, index) => (
        <View key={kind} style={[styles.roundRow, index > 0 && styles.roundRowDivided]}>
          <View style={pageStyles.rowText}>
            <Text style={styles.roundName}>{copy.playoffs.roundRow(copy.rounds[kind], games)}</Text>
            <Text style={styles.summary}>{formatSummary(setup.playoffs.rounds[kind])}</Text>
          </View>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={copy.playoffs.editFormatLabel(copy.rounds[kind])}
            onPress={() => edit(kind, games)}
            hitSlop={8}
          >
            <Text style={styles.link}>{copy.playoffs.editFormat}</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

type Props = {
  id: string;
  divisionId: string;
  setup: GameSetup;
  draft: PlayoffDraft;
  setDraft: (draft: PlayoffDraft) => void;
  onSaved: (setup: GameSetup) => void;
  // The pools' sizes for the bracket's placeholders: the saved ones, or the
  // Pools tab's draft when none are saved.
  poolSizes: number[];
  header: ReactNode;
  // "Playoffs saved" and "Format saved", shown by the screen.
  saved: SavedNotice;
};

// Saving the name, team count and third place game.
function usePlayoffSave({ id, divisionId, draft, onSaved, saved }: Props) {
  const { user } = useSession();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (!user) return;
    setSaving(true);
    setError(null);
    try {
      onSaved(await savePlayoffs(user, id, divisionId, { ...draft, name: draft.name.trim() }));
      saved.show(copy.playoffs.saved);
    } catch (failure) {
      setError(apiErrorMessage(failure));
    } finally {
      setSaving(false);
    }
  };
  return { save, saving, error };
}

// The Playoffs tab (RALLY-81): the playoff's name, how many teams qualify, the
// third place game, a preview of the bracket and each round's match format.
export function PlayoffsTab(props: Props) {
  const { id, divisionId, setup, draft, setDraft, poolSizes, header, saved } = props;
  const { save, saving, error } = usePlayoffSave(props);
  const registeredTeams = setup.division.registeredTeams;
  if (registeredTeams < 2) return <TooFewTeams header={header} message={copy.playoffs.needTeams} />;

  const problems = validatePlayoff(draft, registeredTeams);
  const valid = Object.keys(problems).length === 0;
  return (
    <SafeAreaView edges={["top"]} style={pageStyles.screen}>
      <ScrollView contentContainerStyle={pageStyles.content} keyboardShouldPersistTaps="handled">
        {header}
        <SettingsCard
          draft={draft}
          setDraft={setDraft}
          registeredTeams={registeredTeams}
          nameProblem={problems.name as "nameBlank" | "nameTooLong" | undefined}
        />
        <Text style={styles.sectionLabel}>{copy.playoffs.bracket}</Text>
        <BracketPreview
          poolSizes={poolSizes}
          teamCount={draft.teamCount}
          thirdPlace={draft.thirdPlaceGame}
        />
        <Text style={styles.sectionLabel}>{copy.playoffs.formatByRound}</Text>
        <RoundList id={id} divisionId={divisionId} setup={setup} draft={draft} />
      </ScrollView>
      <ErrorLine error={error} />
      <SafeAreaView edges={["bottom"]} style={styles.bar}>
        <BarButton
          label={copy.playoffs.save}
          onPress={() => valid && void save()}
          busy={saving}
          disabled={!valid}
        />
      </SafeAreaView>
      {saved.notice}
    </SafeAreaView>
  );
}
