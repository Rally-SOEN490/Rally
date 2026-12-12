// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import {
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  type ViewStyle,
} from "react-native";
import {
  BRACKET_COLOUR,
  clock,
  dayGrid,
  placeholderLabel,
  poolColour,
  POOL_COLOURS,
  type DivisionSummary,
  type GridRow,
  type Schedule,
  type ScheduledMatch,
} from "@/lib/schedule";
import { dateTile, longDate } from "@/lib/tournament-dates";
import { tournamentCopy } from "@/translations/tournaments.en";
import { scheduleStyles as styles } from "./scheduleStyles";

const copy = tournamentCopy.gameSetup.schedule;

type Names = Map<string, string>;

// Every court column is as wide, whatever its text, so the rows line up. Up to
// 3 courts share the phone's width; more scroll sideways. The 64 and 44 are
// the page and grid padding, and the time column; 6 is the gap between cells.
const MIN_CELL = 96;
const cellWidth = (screen: number, courts: number) =>
  Math.max(MIN_CELL, Math.floor((screen - 64 - 44 - 6 * courts) / Math.max(1, courts)));

// "Sat" for the day chips.
const weekday = (date: string) => dateTile(`${date}T00:00`)?.day ?? date;

// "Saturday, Nov 15" style title: "Sat, Nov 15, 2027" without the year.
export const dayTitle = (date: string) =>
  longDate(`${date}T00:00`)?.replace(/, \d{4}$/, "") ?? date;

export function DayPicker({
  dates,
  selected,
  onSelect,
}: {
  dates: string[];
  selected: string;
  onSelect: (date: string) => void;
}) {
  return (
    <View style={styles.dayRow}>
      <Text style={styles.dayTitle} accessibilityRole="header">
        {dayTitle(selected)}
      </Text>
      <View style={styles.dayChips} accessibilityRole="tablist">
        {dates.map((date) => {
          const on = date === selected;
          return (
            <Pressable
              key={date}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={dayTitle(date)}
              onPress={() => onSelect(date)}
              style={[styles.dayChip, on && styles.dayChipOn]}
            >
              <View style={styles.dayChipInner}>
                <Text style={[styles.dayChipText, on && styles.dayChipTextOn]}>
                  {weekday(date)}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// The code line of a playoff match: "QF1", "🏆 FINAL", "3RD".
const codeLabel = (code: string) =>
  code === "F" ? copy.final : code === "3RD" ? copy.thirdPlace : code;

// The two lines of teams: names when known, else "1st A" or "W QF1".
const teamLines = (match: ScheduledMatch, names: Names): [string, string] =>
  match.teamIds.length === 2
    ? [names.get(match.teamIds[0]) ?? "", names.get(match.teamIds[1]) ?? ""]
    : ((match.placeholders?.map(placeholderLabel) as [string, string]) ?? ["", ""]);

function MatchCell({
  match,
  divisionId,
  poolIds,
  names,
  time,
  size,
}: {
  match: ScheduledMatch;
  divisionId: string;
  poolIds: string[];
  names: Names;
  time: string;
  size: ViewStyle;
}) {
  if (match.divisionId !== divisionId)
    return (
      <View style={[styles.cell, size, styles.cellOther, { borderLeftColor: "#c8ccc5" }]}>
        <Text style={styles.cellRef}>{copy.otherDivision}</Text>
      </View>
    );
  const [home, away] = teamLines(match, names);
  const referee = match.refereeTeamId ? copy.referee(names.get(match.refereeTeamId) ?? "") : null;
  return (
    <View
      accessible
      accessibilityLabel={copy.cellLabel(time, match.court!, `${home} vs ${away}`, referee)}
      style={[styles.cell, size, { borderLeftColor: poolColour(poolIds, match.poolId) }]}
    >
      {match.code && <Text style={styles.cellCode}>{codeLabel(match.code)}</Text>}
      <Text style={styles.cellTeam}>{home}</Text>
      <Text style={styles.cellTeam}>{away}</Text>
      {referee && <Text style={styles.cellRef}>{referee}</Text>}
    </View>
  );
}

function Row({
  row,
  divisionId,
  poolIds,
  names,
  size,
}: {
  row: GridRow;
  divisionId: string;
  poolIds: string[];
  names: Names;
  size: ViewStyle;
}) {
  const time = clock(row.startsAt);
  return (
    <View style={styles.gridRow}>
      <View style={styles.timeCell}>
        <Text style={styles.timeText}>{time}</Text>
      </View>
      {row.courts.map((match, court) =>
        match ? (
          <MatchCell
            key={match.key}
            match={match}
            divisionId={divisionId}
            poolIds={poolIds}
            names={names}
            time={time}
            size={size}
          />
        ) : (
          <View
            key={court}
            style={[styles.cell, size, styles.cellFree]}
            accessibilityLabel={copy.free}
          >
            <Text style={styles.freeText}>+</Text>
          </View>
        ),
      )}
    </View>
  );
}

// One day: courts across, start times down. Wider than the phone with many
// courts, so it scrolls sideways.
export function ScheduleGrid({
  schedule,
  division,
  date,
}: {
  schedule: Schedule;
  division: DivisionSummary;
  date: string;
}) {
  const courts = schedule.courts ?? 0;
  const names: Names = new Map(schedule.teams.map((team) => [team.id, team.name]));
  const poolIds = division.pools.map((pool) => pool.id);
  const rows = dayGrid(schedule.schedule?.matches ?? [], date, courts);
  const width = cellWidth(useWindowDimensions().width, courts);
  const size: ViewStyle = { width, flex: 0 };
  return (
    <ScrollView horizontal contentContainerStyle={{ flexGrow: 1 }}>
      <View style={[styles.grid, { flex: 1 }]} accessibilityLabel={copy.gridLabel(dayTitle(date))}>
        <View style={styles.gridRow}>
          <View style={styles.timeCell} />
          {Array.from({ length: courts }, (_, court) => (
            <Text key={court} style={[styles.courtHead, { width, flex: 0 }]}>
              {copy.court(court + 1)}
            </Text>
          ))}
        </View>
        {rows.map((row) => (
          <Row
            key={row.startsAt}
            row={row}
            divisionId={division.id}
            poolIds={poolIds}
            names={names}
            size={size}
          />
        ))}
      </View>
    </ScrollView>
  );
}

// Pool A, Pool B… with their colours, then the bracket.
export function Legend({ division }: { division: DivisionSummary }) {
  const items = [
    ...division.pools.map((pool, index) => ({
      name: pool.name,
      colour: POOL_COLOURS[index % POOL_COLOURS.length],
    })),
    ...(division.playoff ? [{ name: division.playoff.name, colour: BRACKET_COLOUR }] : []),
  ];
  return (
    <View style={styles.legend}>
      {items.map((item) => (
        <View key={item.name} style={styles.legendItem}>
          <View style={[styles.legendSwatch, { backgroundColor: item.colour }]} />
          <Text style={styles.legendText}>{item.name}</Text>
        </View>
      ))}
    </View>
  );
}
