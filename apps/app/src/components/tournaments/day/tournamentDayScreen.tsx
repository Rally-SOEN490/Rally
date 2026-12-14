// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  calculateStandings,
  createMockTournamentDay,
  ENTRY_MODE_LABELS,
  formatScore,
  isMatchComplete,
  matchWinner,
  type EntryMode,
  type MockMatch,
  type TournamentDay,
  validateSetScore,
  validateScore,
} from "@/lib/tournament-day";
import { colors, radii } from "@/constants/rallyTheme";
import { useSession } from "@/lib/session";

type Tab = "pools" | "standings" | "bracket";
const BRACKET_HEIGHT = 560;

const ENTRY_MODE_BANNER_LABELS: Record<EntryMode, string> = {
  staff: "Organizer + staff",
  teams: "Team members",
  captains: "Captains",
  captains_confirm: "Opposite team confirmation",
  referee: "Refereeing team",
};

const entryModeLabel = (modes: EntryMode[]) => {
  const labels = modes
    .filter((mode) => mode !== "captains_confirm")
    .map((mode) => ENTRY_MODE_BANNER_LABELS[mode]);
  if (modes.includes("captains_confirm")) labels.push("Opposite team confirmation required");
  return labels.join(" · ");
};

const teamName = (day: TournamentDay, id: string) =>
  day.teams.find((team) => team.id === id)?.name ?? id;

function Button({
  label,
  onPress,
  primary = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.primaryButton : styles.secondaryButton,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text style={primary ? styles.primaryButtonText : styles.secondaryButtonText}>{label}</Text>
    </Pressable>
  );
}

function ScoreModal({
  day,
  match,
  onClose,
  onSave,
}: {
  day: TournamentDay;
  match: MockMatch;
  onClose: () => void;
  onSave: (sets: [number, number][], reason: string) => void;
}) {
  const [sets, setSets] = useState<[number, number][]>([
    ...match.sets,
    ...Array.from({ length: Math.max(0, 3 - match.sets.length) }, () => [0, 0] as [number, number]),
  ]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const save = () => {
    const completedSets = sets.filter(([home, away]) => home > 0 || away > 0);
    if (completedSets.length === 0) {
      setError("Enter a score for at least one set.");
      return;
    }
    for (const [index, set] of completedSets.entries()) {
      const result = validateSetScore(set, index, day.format);
      if (!result.valid) {
        setError(result.message);
        return;
      }
    }
    if (isMatchComplete(completedSets)) {
      const result = validateScore(completedSets, day.format);
      if (!result.valid) {
        setError(result.message);
        return;
      }
    }
    if (match.edited && !reason.trim()) {
      setError("Give a reason for correcting this score.");
      return;
    }
    onSave(completedSets, reason.trim() || "Score entered");
  };
  return (
    <Modal animationType="slide" transparent visible onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetEyebrow}>
            {match.edited ? "CORRECT A SCORE" : "ENTER A SCORE"}
          </Text>
          <Text style={styles.sheetTitle}>
            {teamName(day, match.teamIds[0])} vs {teamName(day, match.teamIds[1])}
          </Text>
          <Text style={styles.muted}>
            Best of {day.format.bestOf} · Court {match.court}
          </Text>
          {sets.map(([home, away], index) => (
            <View style={styles.scoreRow} key={index}>
              <Text style={styles.setLabel}>SET {index + 1}</Text>
              <TextInput
                accessibilityLabel={`${teamName(day, match.teamIds[0])} set ${index + 1}`}
                keyboardType="number-pad"
                onChangeText={(value) =>
                  setSets((current) =>
                    current.map((set, setIndex) =>
                      setIndex === index ? [Number(value) || 0, set[1]] : set,
                    ),
                  )
                }
                style={styles.scoreInput}
                value={home === 0 ? "" : String(home)}
              />
              <Text style={styles.scoreDash}>–</Text>
              <TextInput
                accessibilityLabel={`${teamName(day, match.teamIds[1])} set ${index + 1}`}
                keyboardType="number-pad"
                onChangeText={(value) =>
                  setSets((current) =>
                    current.map((set, setIndex) =>
                      setIndex === index ? [set[0], Number(value) || 0] : set,
                    ),
                  )
                }
                style={styles.scoreInput}
                value={away === 0 ? "" : String(away)}
              />
            </View>
          ))}
          {match.edited && (
            <TextInput
              accessibilityLabel="Reason for the change"
              onChangeText={setReason}
              placeholder="Reason for the change"
              style={styles.reasonInput}
              value={reason}
            />
          )}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.actionRow}>
            <Button label="Cancel" onPress={onClose} />
            <Button
              label={match.edited ? "Save correction" : "Save score"}
              onPress={save}
              primary
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function HistoryModal({
  match,
  day,
  onClose,
}: {
  match: MockMatch;
  day: TournamentDay;
  onClose: () => void;
}) {
  return (
    <Modal animationType="slide" transparent visible onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.sheet}>
          <Text style={styles.sheetEyebrow}>SCORE HISTORY</Text>
          <Text style={styles.sheetTitle}>
            {teamName(day, match.teamIds[0])} vs {teamName(day, match.teamIds[1])}
          </Text>
          {match.history.length === 0 ? (
            <Text style={styles.muted}>No corrections have been made.</Text>
          ) : (
            match.history.map((revision, index) => (
              <View style={styles.historyRow} key={`${revision.changedAt}-${index}`}>
                <Text style={styles.historyScore}>{formatScore(revision.sets)}</Text>
                <Text style={styles.muted}>
                  {revision.reason} · {revision.changedBy} · {revision.changedAt}
                </Text>
              </View>
            ))
          )}
          <View style={styles.historyRow}>
            <Text style={styles.historyScore}>
              {match.status === "forfeit"
                ? `Forfeit - ${teamName(day, match.teamIds[0])} win`
                : formatScore(match.sets)}
            </Text>
            <Text style={styles.muted}>Current result · {match.enteredBy}</Text>
          </View>
          <Button label="Done" onPress={onClose} primary />
        </View>
      </View>
    </Modal>
  );
}

function SettingsModal({
  mode,
  onClose,
  onChange,
}: {
  mode: EntryMode[];
  onClose: () => void;
  onChange: (mode: EntryMode[]) => void;
}) {
  const baseModes: EntryMode[] = ["staff", "teams", "captains", "referee"];
  const confirmationRequired = mode.includes("captains_confirm");
  const toggleMode = (option: EntryMode) => {
    const next = mode.includes(option)
      ? mode.filter((current) => current !== option && current !== "captains_confirm")
      : [...mode, option];
    onChange(next.length > 0 ? next : ["staff"]);
  };
  return (
    <Modal animationType="slide" transparent visible onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.sheet}>
          <Text style={styles.sheetEyebrow}>SCORE ENTRY</Text>
          <Text style={styles.sheetTitle}>Who can enter scores?</Text>
          {baseModes.map((option) => (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: mode.includes(option) }}
              key={option}
              onPress={() => toggleMode(option)}
              style={styles.optionRow}
            >
              <View style={[styles.checkbox, mode.includes(option) && styles.checkboxChecked]}>
                {mode.includes(option) ? (
                  <Ionicons name="checkmark" size={14} color={colors.white} />
                ) : null}
              </View>
              <Text style={styles.optionText}>{ENTRY_MODE_LABELS[option]}</Text>
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{
              checked: confirmationRequired,
              disabled: !mode.includes("captains"),
            }}
            disabled={!mode.includes("captains")}
            onPress={() =>
              onChange(
                confirmationRequired
                  ? mode.filter((current) => current !== "captains_confirm")
                  : [...mode, "captains_confirm"],
              )
            }
            style={[styles.optionRow, !mode.includes("captains") && styles.optionDisabled]}
          >
            <View style={[styles.checkbox, confirmationRequired && styles.checkboxChecked]}>
              {confirmationRequired ? (
                <Ionicons name="checkmark" size={14} color={colors.white} />
              ) : null}
            </View>
            <Text style={styles.optionText}>Require confirmation from opposite team</Text>
          </Pressable>
          <Text style={styles.muted}>Organizer and staff can always enter or correct scores.</Text>
          <Button label="Done" onPress={onClose} primary />
        </View>
      </View>
    </Modal>
  );
}

function MatchCard({
  day,
  match,
  canModifyScores,
  onEdit,
  onForfeit,
  onHistory,
}: {
  day: TournamentDay;
  match: MockMatch;
  canModifyScores: boolean;
  onEdit: () => void;
  onForfeit: () => void;
  onHistory: () => void;
}) {
  const winner = matchWinner(match);
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.eyebrow}>
          {match.round} · Court {match.court}
        </Text>
        {match.edited ? (
          <Pressable accessibilityRole="button" onPress={onHistory}>
            <Text style={styles.edited}>Edited</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.teamScoreRow}>
        <Text style={[styles.teamName, winner === match.teamIds[0] && styles.winner]}>
          {teamName(day, match.teamIds[0])}
        </Text>
        <Text style={styles.score}>
          {match.status === "forfeit"
            ? `Forfeit - ${teamName(day, match.teamIds[0])} win`
            : formatScore(match.sets)}
        </Text>
      </View>
      <View style={styles.teamScoreRow}>
        <Text style={[styles.teamName, winner === match.teamIds[1] && styles.winner]}>
          {teamName(day, match.teamIds[1])}
        </Text>
        <Text style={styles.status}>{match.status === "forfeit" ? "Forfeit" : "Final"}</Text>
      </View>
      {canModifyScores ? (
        <View style={styles.cardActions}>
          <Button label="Modify" onPress={onEdit} />
          <Button label="Forfeit" onPress={onForfeit} />
        </View>
      ) : null}
    </View>
  );
}

function HeroHeader({
  day,
  onSettings,
  showSettings,
}: {
  day: TournamentDay;
  onSettings: () => void;
  showSettings: boolean;
}) {
  return (
    <View style={styles.hero}>
      <View style={styles.heroBall} />
      <View style={styles.heroTopRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={styles.heroIconButton}
        >
          <Ionicons name="chevron-back" size={22} color={colors.white} />
        </Pressable>
        {showSettings ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Score entry settings"
            onPress={onSettings}
            style={styles.heroIconButton}
          >
            <Ionicons name="settings-outline" size={20} color={colors.white} />
          </Pressable>
        ) : (
          <View style={styles.heroIconButton} />
        )}
      </View>
      <Text style={styles.heroEyebrow}>TOURNAMENT SCOREBOARD</Text>
      <Text style={styles.heroTitle}>{day.name}</Text>
      <Text style={styles.heroDetail}>
        {day.division} · {day.location}
      </Text>
    </View>
  );
}

function FinishedContent({
  day,
  standings,
  onMatches,
}: {
  day: TournamentDay;
  standings: ReturnType<typeof calculateStandings>;
  onMatches: () => void;
}) {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.finishedTopRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={22} color={colors.forest} />
        </Pressable>
        <View style={styles.finishedSettings}>
          <Ionicons name="settings-outline" size={20} color={colors.textMuted} />
        </View>
      </View>
      <Text style={styles.finishedTitle}>{day.name}</Text>
      <Text style={styles.finishedBy}>by {day.organizer}</Text>
      <View style={styles.infoCard}>
        <View style={styles.infoRow}>
          <View style={styles.infoIcon}>
            <Ionicons name="calendar-outline" size={18} color={colors.forest} />
          </View>
          <View>
            <Text style={styles.infoTitle}>Sat, Nov 15, 2026</Text>
            <Text style={styles.muted}>8:30 AM – 6:30 PM</Text>
          </View>
        </View>
        <View style={styles.infoRow}>
          <View style={styles.infoIcon}>
            <Ionicons name="location-outline" size={18} color={colors.forest} />
          </View>
          <Text style={styles.infoTitle}>{day.location}</Text>
        </View>
        <View style={styles.infoRow}>
          <View style={styles.infoIcon}>
            <Ionicons name="ellipse" size={16} color={colors.forest} />
          </View>
          <Text style={styles.infoTitle}>{day.division} · $240 / team</Text>
        </View>
      </View>
      <View style={styles.finishedStatus}>
        <View style={styles.openDot} />
        <Text style={styles.infoTitle}>Tournament finished</Text>
        <Text style={styles.muted}>· Closed Nov 15, 6:12 PM</Text>
      </View>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Final results</Text>
        <Text style={styles.muted}>{day.division}</Text>
      </View>
      <View style={styles.resultsCard}>
        {standings.slice(0, 3).map((standing, index) => (
          <View style={[styles.resultRow, index === 0 && styles.firstResult]} key={standing.id}>
            <Text style={styles.resultRank}>{index + 1}</Text>
            <Text style={styles.teamName}>{standing.name}</Text>
          </View>
        ))}
      </View>
      <Button label="Pools" onPress={onMatches} primary />
      <Text style={styles.lockedMessage}>Scores can no longer be changed</Text>
      <Button label="Registered teams" onPress={() => undefined} />
    </ScrollView>
  );
}

function BracketGame({
  label,
  teams,
  match,
  canModifyScores,
  onEnterScore,
  entryRule,
  showConnector = false,
}: {
  label: string;
  teams: [string, string];
  match: MockMatch;
  canModifyScores: boolean;
  onEnterScore: () => void;
  entryRule: string;
  showConnector?: boolean;
}) {
  const winner = match.status === "accepted" ? matchWinner(match) : null;
  const content = (
    <>
      <Text style={styles.bracketLabel}>{label}</Text>
      {teams.map((team, index) => (
        <View style={styles.bracketTeam} key={`${label}-${index}`}>
          <Text
            style={[
              styles.bracketTeamText,
              winner === match.teamIds[index] && styles.bracketTeamTextWinner,
            ]}
          >
            {team}
          </Text>
          <View style={styles.bracketScoreGrid}>
            {[0, 1, 2].map((setIndex) => {
              const score = match.sets[setIndex]?.[index];
              const isWinner = winner === match.teamIds[index];
              return (
                <View
                  key={`${label}-${index}-${setIndex}`}
                  style={[styles.bracketScoreBox, isWinner && styles.bracketScoreBoxWinner]}
                >
                  <Text
                    style={[styles.bracketScoreText, isWinner && styles.bracketScoreTextWinner]}
                  >
                    {score === undefined || score === 0 ? "–" : score}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      ))}
      {showConnector ? <View style={styles.bracketGameOutputLine} /> : null}
    </>
  );
  if (!canModifyScores) return <View style={styles.bracketMatchCard}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} score entry`}
      accessibilityHint={entryRule}
      onPress={onEnterScore}
      style={({ pressed }) => [styles.bracketMatchCard, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

function BracketConnector({ targetCount }: { targetCount: number }) {
  const slotHeight = BRACKET_HEIGHT / (targetCount * 2);
  return (
    <View style={styles.bracketConnectorColumn}>
      {Array.from({ length: targetCount }, (_, index) => {
        const firstCenter = index * slotHeight * 2 + slotHeight / 2;
        const targetCenter = firstCenter + slotHeight / 2;
        return (
          <View key={index}>
            <View
              style={[styles.bracketConnectorLine, { top: targetCenter, width: 12, left: 12 }]}
            />
            <View style={[styles.bracketConnectorStem, { top: firstCenter, height: slotHeight }]} />
          </View>
        );
      })}
    </View>
  );
}

function createBracketMatches(
  standings: ReturnType<typeof calculateStandings>,
  scores: Record<string, [number, number][]>,
): MockMatch[] {
  const teamId = (index: number) => standings[index]?.id ?? `seed-${index + 1}`;
  const winnerOf = (id: string, teamIds: [string, string], fallback: string) => {
    const savedSets = scores[id];
    if (!savedSets || !isMatchComplete(savedSets)) return fallback;
    return matchWinner({ teamIds, sets: savedSets }) ?? fallback;
  };
  const createMatch = (id: string, teamIds: [string, string]): MockMatch => {
    const savedSets = scores[id] ?? [];
    return {
      id,
      pool: "Bracket",
      round: "Bracket",
      court: 0,
      teamIds,
      sets: [savedSets[0] ?? [0, 0], savedSets[1] ?? [0, 0], savedSets[2] ?? [0, 0]],
      status: isMatchComplete(savedSets) ? "accepted" : "pending",
      enteredBy: "Marc-Antoine",
      edited: false,
      history: [],
    };
  };
  const quarterfinalIds: [string, string][] = [
    [teamId(0), teamId(7)],
    [teamId(3), teamId(4)],
    [teamId(1), teamId(6)],
    [teamId(2), teamId(5)],
  ];
  const semifinalIds: [string, string][] = [
    [
      winnerOf("bracket-qf-1", quarterfinalIds[0], "winner-qf-1"),
      winnerOf("bracket-qf-2", quarterfinalIds[1], "winner-qf-2"),
    ],
    [
      winnerOf("bracket-qf-3", quarterfinalIds[2], "winner-qf-3"),
      winnerOf("bracket-qf-4", quarterfinalIds[3], "winner-qf-4"),
    ],
  ];
  const finalIds: [string, string] = [
    winnerOf("bracket-sf-1", semifinalIds[0], "winner-sf-1"),
    winnerOf("bracket-sf-2", semifinalIds[1], "winner-sf-2"),
  ];
  return [
    ...quarterfinalIds.map((teamIds, index) => createMatch(`bracket-qf-${index + 1}`, teamIds)),
    ...semifinalIds.map((teamIds, index) => createMatch(`bracket-sf-${index + 1}`, teamIds)),
    createMatch("bracket-final", finalIds),
  ];
}

function BracketContent({
  standings,
  bracketMatches,
  entryMode,
  canModifyScores,
  onEdit,
}: {
  standings: ReturnType<typeof calculateStandings>;
  bracketMatches: MockMatch[];
  entryMode: EntryMode[];
  canModifyScores: boolean;
  onEdit: (match: MockMatch) => void;
}) {
  const quarterfinals = [
    [0, 7],
    [3, 4],
    [1, 6],
    [2, 5],
  ];
  const teamLabel = (index: number) =>
    standings[index] ? `${standings[index].rank}. ${standings[index].name}` : "TBD";
  const bracketMatch = (id: string) => bracketMatches.find((match) => match.id === id)!;
  const teamLabelById = (id: string, fallback: string) => {
    const team = standings.find((standing) => standing.id === id);
    return team ? `${team.rank}. ${team.name}` : fallback;
  };
  const renderRound = (
    games: {
      label: string;
      teams: [string, string];
      match: MockMatch;
    }[],
    connect = true,
  ) => (
    <View style={styles.bracketRound}>
      {games.map((game) => (
        <View
          key={game.label}
          style={[styles.bracketSlot, { height: BRACKET_HEIGHT / games.length }]}
        >
          <BracketGame
            {...game}
            entryRule={entryModeLabel(entryMode)}
            canModifyScores={canModifyScores}
            onEnterScore={() => onEdit(game.match)}
            showConnector={connect}
          />
        </View>
      ))}
    </View>
  );

  return (
    <View style={styles.bracketViewport}>
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <ScrollView
          contentContainerStyle={styles.bracketScrollContent}
          nestedScrollEnabled
          showsVerticalScrollIndicator
          style={styles.bracketVerticalScroll}
        >
          <View style={styles.bracketCanvas}>
            <View style={styles.bracketColumn}>
              <Text style={styles.bracketColumnTitle}>Quarterfinals · 8 teams</Text>
              {renderRound(
                quarterfinals.map(([first, second], index) => ({
                  label: `QF ${index + 1}`,
                  teams: [teamLabel(first), teamLabel(second)],
                  match: bracketMatch(`bracket-qf-${index + 1}`),
                })),
              )}
            </View>
            <BracketConnector targetCount={2} />
            <View style={styles.bracketColumn}>
              <Text style={styles.bracketColumnTitle}>Semifinals</Text>
              {renderRound(
                [1, 2].map((index) => {
                  const match = bracketMatch(`bracket-sf-${index}`);
                  return {
                    label: `SF ${index}`,
                    teams: [
                      teamLabelById(match.teamIds[0], "-"),
                      teamLabelById(match.teamIds[1], "-"),
                    ],
                    match,
                  };
                }),
              )}
            </View>
            <BracketConnector targetCount={1} />
            <View style={styles.bracketColumn}>
              <Text style={styles.bracketColumnTitle}>Final</Text>
              {renderRound(
                [
                  (() => {
                    const match = bracketMatch("bracket-final");
                    return {
                      label: "CHAMPIONSHIP",
                      teams: [
                        teamLabelById(match.teamIds[0], "-"),
                        teamLabelById(match.teamIds[1], "-"),
                      ],
                      match,
                    };
                  })(),
                ],
                false,
              )}
            </View>
          </View>
        </ScrollView>
      </ScrollView>
    </View>
  );
}

export function TournamentDayScreen({ id }: { id: string }) {
  const { width } = useWindowDimensions();
  const { account } = useSession();
  const canModifyScores = account?.role === "ORGANIZER" || account?.role === "ADMIN";
  const [day, setDay] = useState(() => createMockTournamentDay(id));
  const [bracketScores, setBracketScores] = useState<Record<string, [number, number][]>>({});
  const [tab, setTab] = useState<Tab>("pools");
  const [finishedScreen, setFinishedScreen] = useState(false);
  const [scoreMatch, setScoreMatch] = useState<MockMatch | null>(null);
  const [historyMatch, setHistoryMatch] = useState<MockMatch | null>(null);
  const [selectedPool, setSelectedPool] = useState("Pool A");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const standings = useMemo(() => calculateStandings(day), [day]);
  const bracketMatches = useMemo(
    () => createBracketMatches(standings, bracketScores),
    [bracketScores, standings],
  );
  const pools = useMemo(() => [...new Set(day.matches.map((match) => match.pool))], [day.matches]);
  const activePool = pools.includes(selectedPool) ? selectedPool : pools[0];
  const poolMatches = useMemo(
    () => day.matches.filter((match) => match.pool === activePool),
    [activePool, day.matches],
  );
  const poolRounds = useMemo(
    () => [...new Set(poolMatches.map((match) => match.round))],
    [poolMatches],
  );

  const saveScore = (match: MockMatch, sets: [number, number][], reason: string) => {
    if (match.id.startsWith("bracket-")) {
      setBracketScores((current) => ({ ...current, [match.id]: sets }));
      setScoreMatch(null);
      return;
    }
    setDay((current) => ({
      ...current,
      matches: current.matches.map((item) =>
        item.id === match.id
          ? {
              ...item,
              sets,
              status:
                !isMatchComplete(sets) || current.entryMode.includes("captains_confirm")
                  ? "pending"
                  : "accepted",
              edited: item.edited || item.sets.length > 0,
              history:
                item.sets.length > 0
                  ? [
                      ...item.history,
                      { sets: item.sets, changedBy: "Marc-Antoine", changedAt: "2:05 PM", reason },
                    ]
                  : item.history,
            }
          : item,
      ),
    }));
    setScoreMatch(null);
  };

  const forfeitMatch = (match: MockMatch) =>
    setDay((current) => ({
      ...current,
      matches: current.matches.map((item) =>
        item.id === match.id
          ? {
              ...item,
              status: "forfeit",
              edited: true,
              history: [
                ...item.history,
                {
                  sets: item.sets,
                  changedBy: "Marc-Antoine",
                  changedAt: "2:10 PM",
                  reason: "Recorded forfeit",
                },
              ],
            }
          : item,
      ),
    }));

  if (day.closed && finishedScreen)
    return (
      <SafeAreaView edges={["top"]} style={styles.screen}>
        <FinishedContent
          day={day}
          standings={standings}
          onMatches={() => setFinishedScreen(false)}
        />
      </SafeAreaView>
    );

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <HeroHeader
          day={day}
          onSettings={() => setSettingsOpen(true)}
          showSettings={canModifyScores}
        />
        <View style={styles.tabs}>
          {(["pools", "standings", "bracket"] as Tab[]).map((item) => (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === item }}
              key={item}
              onPress={() => setTab(item)}
              style={[styles.tab, tab === item && styles.selectedTab]}
            >
              <Text style={[styles.tabText, tab === item && styles.selectedTabText]}>
                {item[0].toUpperCase() + item.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>

        {tab === "pools" && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{day.closed ? "Final results" : "Pools"}</Text>
              <View style={styles.poolSelectorRow}>
                {pools.map((pool, index) => {
                  const isSelected = pool === activePool;
                  const matchCount = day.matches.filter((match) => match.pool === pool).length;
                  return (
                    <Pressable
                      accessibilityLabel={`${pool}, ${matchCount} matches`}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      key={pool}
                      onPress={() => setSelectedPool(pool)}
                      style={[styles.poolSquare, isSelected && styles.selectedPoolSquare]}
                    >
                      <Text
                        style={[styles.poolSquareNumber, isSelected && styles.selectedPoolText]}
                      >
                        {index + 1}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            {poolRounds.length > 1 && (
              <View
                accessibilityHint="Swipe horizontally to view other pool rounds"
                style={styles.poolSwipeHint}
              >
                <Ionicons color={colors.textMuted} name="chevron-back" size={16} />
                <Text style={styles.muted}>Swipe to view rounds</Text>
                <Ionicons color={colors.textMuted} name="chevron-forward" size={16} />
              </View>
            )}
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.poolCarousel}
            >
              {poolRounds.map((round, index) => (
                <View
                  key={round}
                  style={[styles.poolRoundPage, { width: Math.max(width - 32, 300) }]}
                >
                  <View style={styles.poolRoundHeader}>
                    <Text style={styles.sectionTitle}>{round}</Text>
                    <Text style={styles.muted}>
                      Round {index + 1} of {poolRounds.length}
                    </Text>
                  </View>
                  {poolMatches
                    .filter((match) => match.round === round)
                    .map((match) => (
                      <MatchCard
                        canModifyScores={canModifyScores}
                        day={day}
                        key={match.id}
                        match={match}
                        onEdit={() => setScoreMatch(match)}
                        onForfeit={() => forfeitMatch(match)}
                        onHistory={() => setHistoryMatch(match)}
                      />
                    ))}
                </View>
              ))}
            </ScrollView>
          </>
        )}

        {tab === "standings" && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Pool standings</Text>
              <Text style={styles.muted}>Updates from accepted scores</Text>
            </View>
            <View style={styles.card}>
              <View style={styles.tableHeader}>
                <Text style={styles.rank}>#</Text>
                <Text style={styles.tableTeam}>TEAM</Text>
                <Text style={styles.stat}>W-L</Text>
                <Text style={styles.stat}>SETS</Text>
                <Text style={styles.stat}>PTS</Text>
              </View>
              {standings.map((standing) => (
                <View style={styles.tableRow} key={standing.id}>
                  <Text style={styles.rank}>{standing.rank}</Text>
                  <View style={styles.tableTeam}>
                    <Text style={styles.teamName}>{standing.name}</Text>
                    <Text style={styles.tieReason}>Tie-break: {standing.tieBreakReason}</Text>
                  </View>
                  <Text style={styles.stat}>
                    {standing.wins}-{standing.losses}
                  </Text>
                  <Text style={styles.stat}>
                    {standing.setsWon}-{standing.setsLost}
                  </Text>
                  <Text style={styles.stat}>{standing.pointsFor}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {tab === "bracket" && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Bracket</Text>
              <Text style={styles.muted}>8-team playoff · seeded from pools</Text>
            </View>
            <BracketContent
              bracketMatches={bracketMatches}
              canModifyScores={canModifyScores}
              entryMode={day.entryMode}
              onEdit={setScoreMatch}
              standings={standings}
            />
          </>
        )}

        {!day.closed && (
          <View style={styles.closeCard}>
            <Text style={styles.cardTitle}>Ready to finish?</Text>
            <Text style={styles.muted}>
              Closing publishes placements and locks score changes for players.
            </Text>
            <Button label="Close tournament" onPress={() => setCloseOpen(true)} primary />
          </View>
        )}
      </ScrollView>

      {scoreMatch && (
        <ScoreModal
          day={day}
          match={scoreMatch}
          onClose={() => setScoreMatch(null)}
          onSave={(sets, reason) => saveScore(scoreMatch, sets, reason)}
        />
      )}
      {historyMatch && (
        <HistoryModal day={day} match={historyMatch} onClose={() => setHistoryMatch(null)} />
      )}
      {settingsOpen && (
        <SettingsModal
          mode={day.entryMode}
          onClose={() => setSettingsOpen(false)}
          onChange={(entryMode) => setDay((current) => ({ ...current, entryMode }))}
        />
      )}
      <Modal
        animationType="fade"
        transparent
        visible={closeOpen}
        onRequestClose={() => setCloseOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetEyebrow}>CLOSE TOURNAMENT</Text>
            <Text style={styles.sheetTitle}>Publish final results?</Text>
            <Text style={styles.muted}>
              Scores can no longer be changed after closing. Players will see the final placements.
            </Text>
            <View style={styles.actionRow}>
              <Button label="Not now" onPress={() => setCloseOpen(false)} />
              <Button
                label="Close tournament"
                primary
                onPress={() => {
                  setDay((current) => ({ ...current, closed: true }));
                  setFinishedScreen(true);
                  setCloseOpen(false);
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 14, paddingBottom: 36 },
  hero: {
    backgroundColor: colors.forest,
    borderRadius: 28,
    minHeight: 224,
    padding: 16,
    justifyContent: "flex-end",
    overflow: "hidden",
    gap: 3,
  },
  heroBall: {
    position: "absolute",
    width: 250,
    height: 250,
    borderRadius: 125,
    borderWidth: 2,
    borderColor: "rgba(127,163,122,0.28)",
    right: -44,
    top: 24,
  },
  heroTopRow: {
    position: "absolute",
    top: 16,
    left: 16,
    right: 16,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  heroIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroEyebrow: { color: colors.lime, fontWeight: "800", fontSize: 12, letterSpacing: 0.6 },
  heroTitle: { color: colors.white, fontSize: 30, fontWeight: "900" },
  heroDetail: { color: "rgba(255,255,255,0.78)", fontSize: 14 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  headerText: { flex: 1, gap: 2 },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: { color: colors.lime, fontWeight: "800", fontSize: 12, letterSpacing: 0.6 },
  title: { color: colors.forest, fontSize: 30, fontWeight: "800" },
  muted: { color: colors.textMuted, fontSize: 13 },
  openDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lime },
  tabs: { flexDirection: "row", backgroundColor: "#d9d9d3", borderRadius: 14, padding: 4 },
  tab: { flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 11 },
  selectedTab: { backgroundColor: colors.forest },
  tabText: { color: colors.textMuted, fontWeight: "700" },
  selectedTabText: { color: colors.white },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontSize: 20, fontWeight: "800", color: colors.forest },
  poolSelectorRow: { flexDirection: "row", gap: 6 },
  poolSquare: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    justifyContent: "center",
    alignItems: "center",
  },
  selectedPoolSquare: { backgroundColor: colors.forest, borderColor: colors.forest },
  poolSquareNumber: { color: colors.forest, fontSize: 14, fontWeight: "900" },
  selectedPoolText: { color: colors.white },
  poolCarousel: { gap: 16 },
  poolRoundPage: { gap: 10 },
  poolRoundHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  poolSwipeHint: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  card: { backgroundColor: colors.white, borderRadius: radii.card, padding: 16, gap: 10 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between" },
  cardTitle: { color: colors.forest, fontSize: 17, fontWeight: "800" },
  teamScoreRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  teamName: { color: colors.forest, fontSize: 16, fontWeight: "700", flex: 1 },
  winner: { fontWeight: "900" },
  score: { color: colors.forest, fontWeight: "700" },
  status: { color: colors.textMuted, fontSize: 13 },
  edited: { color: "#b06a00", fontWeight: "700" },
  cardActions: {
    flexDirection: "row",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  button: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radii.button,
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  primaryButton: { backgroundColor: colors.forest },
  secondaryButton: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  primaryButtonText: { color: colors.white, fontWeight: "800" },
  secondaryButtonText: { color: colors.forest, fontWeight: "700" },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.75 },
  tableHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#ecebe6",
    gap: 6,
  },
  rank: { width: 24, color: colors.textMuted, fontWeight: "800" },
  tableTeam: { flex: 1 },
  stat: { width: 44, color: colors.forest, fontSize: 12, textAlign: "right" },
  tieReason: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  rule: { color: colors.forest, fontSize: 14 },
  bracketViewport: {
    height: 440,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    overflow: "hidden",
  },
  bracketScrollContent: { padding: 16 },
  bracketVerticalScroll: { height: 440 },
  bracketCanvas: {
    minHeight: 580,
    flexDirection: "row",
    alignItems: "stretch",
    gap: 0,
  },
  bracketColumn: { width: 190 },
  bracketColumnTitle: {
    color: colors.forest,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 12,
  },
  bracketHint: { color: colors.textMuted, fontSize: 12, marginBottom: 8 },
  bracketRound: {
    height: BRACKET_HEIGHT,
  },
  bracketSlot: {
    justifyContent: "center",
  },
  bracketMatchCard: {
    position: "relative",
    gap: 2,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 4,
  },
  bracketGameOutputLine: {
    position: "absolute",
    right: -12,
    top: "50%",
    width: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  bracketConnectorColumn: {
    width: 24,
    height: BRACKET_HEIGHT,
    marginTop: 28,
    position: "relative",
  },
  bracketConnectorLine: {
    position: "absolute",
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  bracketConnectorStem: {
    position: "absolute",
    left: 12,
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
  },
  bracketLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  bracketTeam: {
    minHeight: 30,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  bracketTeamText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: "700",
    flexShrink: 1,
  },
  bracketTeamTextWinner: { color: "#4f8f50", fontWeight: "900" },
  bracketScoreGrid: { flexDirection: "row", gap: 3 },
  bracketScoreBox: {
    width: 22,
    height: 22,
    borderRadius: 4,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  bracketScoreBoxWinner: { backgroundColor: "#d8efd1" },
  bracketScoreText: { color: colors.textMuted, fontSize: 11, fontWeight: "800" },
  bracketScoreTextWinner: { color: colors.forest },
  closeCard: { backgroundColor: "#e1eedf", borderRadius: radii.card, padding: 16, gap: 10 },
  finishedTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  finishedSettings: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#d8d8d2",
    alignItems: "center",
    justifyContent: "center",
  },
  finishedTitle: { color: colors.textPrimary, fontSize: 30, fontWeight: "900" },
  finishedBy: { color: colors.textMuted, fontSize: 14, marginTop: -8 },
  infoCard: { backgroundColor: colors.white, borderRadius: 20, overflow: "hidden" },
  infoRow: {
    minHeight: 64,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#ecebe6",
  },
  infoIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#eef0e8",
    alignItems: "center",
    justifyContent: "center",
  },
  infoTitle: { color: colors.forest, fontSize: 15, fontWeight: "700" },
  finishedStatus: { flexDirection: "row", alignItems: "center", gap: 6 },
  resultsCard: { backgroundColor: colors.white, borderRadius: 20, overflow: "hidden" },
  resultRow: {
    minHeight: 56,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#ecebe6",
  },
  firstResult: { backgroundColor: "#e1f0e2" },
  resultRank: { width: 22, color: colors.forest, fontWeight: "900", fontSize: 16 },
  lockedMessage: { color: colors.textMuted, textAlign: "center", marginTop: -6 },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.42)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 12,
  },
  sheetHandle: {
    width: 42,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
    alignSelf: "center",
  },
  sheetEyebrow: { color: colors.forest, fontWeight: "800", fontSize: 12, letterSpacing: 0.6 },
  sheetTitle: { color: colors.forest, fontSize: 24, fontWeight: "800" },
  scoreRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  setLabel: { width: 48, color: colors.textMuted, fontSize: 12, fontWeight: "700" },
  scoreInput: {
    width: 64,
    height: 52,
    borderWidth: 1.5,
    borderColor: colors.forest,
    borderRadius: 12,
    backgroundColor: colors.white,
    textAlign: "center",
    color: colors.forest,
    fontSize: 22,
    fontWeight: "800",
  },
  scoreDash: { color: colors.forest, fontSize: 22 },
  reasonInput: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 14,
    color: colors.forest,
  },
  error: { color: "#a33b2d", fontWeight: "600" },
  actionRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  historyRow: { backgroundColor: colors.white, borderRadius: 12, padding: 12, gap: 4 },
  historyScore: { color: colors.forest, fontSize: 17, fontWeight: "800" },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 14,
  },
  optionText: { color: colors.forest, fontWeight: "700", flex: 1 },
  optionDisabled: { opacity: 0.45 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: { backgroundColor: colors.forest, borderColor: colors.forest },
});
