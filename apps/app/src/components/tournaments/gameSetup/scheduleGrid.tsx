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
  dateOf,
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
import { GestureDetector } from "react-native-gesture-handler";
import { scheduleCopy } from "@/translations/schedule.en";
import { cellKey, type ScheduleDrag } from "./scheduleDrag";
import type { Target } from "./scheduleEdit";
import { scheduleStyles as styles } from "./scheduleStyles";

const copy = scheduleCopy;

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

// "Sat Nov 15" from a day's start.
export const dayLabel = (time: string) => dayTitle(dateOf(time)).replace(",", "");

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

// What every cell of a day's grid needs.
type GridContext = {
  divisionId: string;
  poolIds: string[];
  names: Names;
  size: ViewStyle;
  // Editing (RALLY-216): tap a match, or hold and drag it to another cell.
  drag?: ScheduleDrag;
  onSelect?: (match: ScheduledMatch) => void;
  // The first match picked for a swap (RALLY-306).
  selected?: string | null;
};

// Another division's match: it takes the court, so it shows, dimmed.
function OtherDivisionCell({ target, ctx }: { target: Target; ctx: GridContext }) {
  return (
    <View
      ref={(view) => ctx.drag?.register(target, view)}
      style={[styles.cell, ctx.size, styles.cellOther, { borderLeftColor: "#c8ccc5" }]}
    >
      <Text style={styles.cellRef}>{copy.otherDivision}</Text>
    </View>
  );
}

// The pool's colour on the left; locked, dragged and drop target looks.
const cellStyle = (match: ScheduledMatch, { poolIds, size, drag, selected }: GridContext) => [
  styles.cell,
  size,
  { borderLeftColor: poolColour(poolIds, match.poolId) },
  match.locked && styles.cellLocked,
  drag?.dragging === match.key && styles.cellDragging,
  drag?.over === cellKey({ court: match.court!, startsAt: match.startsAt! }) && styles.cellOver,
  selected === match.key && styles.cellOver,
];

function MatchCell({
  match,
  time,
  ctx,
}: {
  match: ScheduledMatch;
  time: string;
  ctx: GridContext;
}) {
  const { drag, onSelect, names } = ctx;
  const target = { court: match.court!, startsAt: match.startsAt! };
  if (match.divisionId !== ctx.divisionId) return <OtherDivisionCell target={target} ctx={ctx} />;
  const [home, away] = teamLines(match, names);
  const referee = match.refereeTeamId ? copy.referee(names.get(match.refereeTeamId) ?? "") : null;
  const cell = (
    <Pressable
      ref={(view) => drag?.register(target, view)}
      accessibilityRole={onSelect ? "button" : undefined}
      accessibilityLabel={copy.cellLabel(time, match.court!, `${home} vs ${away}`, referee)}
      disabled={!onSelect}
      onPress={() => onSelect?.(match)}
      style={cellStyle(match, ctx)}
    >
      {match.code && <Text style={styles.cellCode}>{codeLabel(match.code)}</Text>}
      <Text style={styles.cellTeam}>
        {home}
        {match.locked ? " 🔒" : ""}
      </Text>
      <Text style={styles.cellTeam}>{away}</Text>
      {referee && <Text style={styles.cellRef}>{referee}</Text>}
    </Pressable>
  );
  return drag && !match.locked ? (
    <GestureDetector gesture={drag.gesture(match)}>{cell}</GestureDetector>
  ) : (
    cell
  );
}

function FreeCell({ target, ctx }: { target: Target; ctx: GridContext }) {
  return (
    <View
      ref={(view) => ctx.drag?.register(target, view)}
      style={[
        styles.cell,
        ctx.size,
        styles.cellFree,
        ctx.drag?.over === cellKey(target) && styles.cellOver,
      ]}
      accessibilityLabel={copy.free}
    >
      <Text style={styles.freeText}>+</Text>
    </View>
  );
}

function Row({ row, ctx }: { row: GridRow; ctx: GridContext }) {
  const time = clock(row.startsAt);
  return (
    <View style={styles.gridRow}>
      <View style={styles.timeCell}>
        <Text style={styles.timeText}>{time}</Text>
      </View>
      {row.courts.map((match, court) =>
        match ? (
          <MatchCell key={match.key} match={match} time={time} ctx={ctx} />
        ) : (
          <FreeCell key={court} target={{ court: court + 1, startsAt: row.startsAt }} ctx={ctx} />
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
  drag,
  onSelect,
  selected,
}: {
  schedule: Schedule;
  division: DivisionSummary;
  date: string;
  drag?: ScheduleDrag;
  onSelect?: (match: ScheduledMatch) => void;
  selected?: string | null;
}) {
  const courts = schedule.courts ?? 0;
  const rows = dayGrid(schedule.schedule?.matches ?? [], date, courts);
  const width = cellWidth(useWindowDimensions().width, courts);
  const ctx: GridContext = {
    divisionId: division.id,
    poolIds: division.pools.map((pool) => pool.id),
    names: new Map(schedule.teams.map((team) => [team.id, team.name])),
    size: { width, flex: 0 },
    drag,
    onSelect,
    selected,
  };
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
          <Row key={row.startsAt} row={row} ctx={ctx} />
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
