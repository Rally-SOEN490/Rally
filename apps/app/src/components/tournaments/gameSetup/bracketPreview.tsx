// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { ScrollView, Text, View } from "react-native";
import {
  bracketPreview,
  type PreviewColumn,
  type PreviewMatch,
  type RoundKind,
} from "@/lib/game-setup";
import { tournamentCopy } from "@/translations/tournaments.en";
import { formStyles as styles } from "./formStyles";

const copy = tournamentCopy.gameSetup;

function Match({ match, label }: { match: PreviewMatch; label: string }) {
  const top = match.top ?? copy.playoffs.unknownSeed;
  const bottom = match.bottom ?? copy.playoffs.unknownSeed;
  return (
    <View style={styles.match} accessible accessibilityLabel={label}>
      <Text style={styles.matchSlot}>{top}</Text>
      <Text style={[styles.matchSlot, styles.matchSlotDivided]}>{bottom}</Text>
    </View>
  );
}

const matchLabel = (kind: RoundKind, index: number, match: PreviewMatch) =>
  copy.playoffs.matchLabel(
    copy.rounds[kind],
    index + 1,
    match.top ?? copy.playoffs.unknownSeed,
    match.bottom ?? copy.playoffs.unknownSeed,
  );

// The final, with a trophy, and the third place game when it is on.
function FinalsColumn({ column }: { column: PreviewColumn }) {
  const third = column.thirdPlace;
  return (
    <View style={styles.bracketFinals}>
      <View>
        <View style={styles.finalLabel}>
          <Ionicons name="trophy" size={13} color="#b08a1e" />
          <Text style={styles.finalText}>{copy.playoffs.final}</Text>
        </View>
        <Match match={column.matches[0]} label={matchLabel(column.kind, 0, column.matches[0])} />
      </View>
      {third && (
        <View>
          <View style={styles.finalLabel}>
            <Text style={styles.thirdText}>{copy.playoffs.thirdPlaceLabel}</Text>
          </View>
          <Match
            match={third}
            label={`${copy.playoffs.thirdPlaceLabel}: ${third.top} / ${third.bottom}`}
          />
        </View>
      )}
    </View>
  );
}

// The bracket as a preview (C3): one column per round, placeholders like "A1"
// from the pool ranks, then "W QF1". With 16 teams it scrolls sideways.
export function BracketPreview({
  poolSizes,
  teamCount,
  thirdPlace,
}: {
  poolSizes: number[];
  teamCount: number;
  thirdPlace: boolean;
}) {
  const columns = bracketPreview(poolSizes, teamCount, thirdPlace);
  return (
    <ScrollView
      horizontal
      testID="bracket"
      style={styles.bracket}
      contentContainerStyle={styles.bracketColumns}
    >
      {columns.map((column) => (
        <View key={column.kind} style={styles.bracketColumn}>
          <Text style={styles.bracketColumnTitle}>{copy.playoffs.columns[column.kind]}</Text>
          {column.kind === "FINAL" ? (
            <FinalsColumn column={column} />
          ) : (
            <View style={styles.bracketMatches}>
              {column.matches.map((match, index) => (
                <Match key={index} match={match} label={matchLabel(column.kind, index, match)} />
              ))}
            </View>
          )}
        </View>
      ))}
    </ScrollView>
  );
}
