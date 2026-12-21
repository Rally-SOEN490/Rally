// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { useState, type ComponentProps } from "react";
import { Pressable, Text, View } from "react-native";
import {
  clock,
  dateOf,
  matchLabel,
  restoreOf,
  span,
  type DivisionSummary,
  type ScheduleChange,
  type Schedule,
  type ScheduledMatch,
} from "@/lib/schedule";
import { scheduleCopy } from "@/translations/schedule.en";
import { formStyles } from "./formStyles";
import { useScheduleDrag } from "./scheduleDrag";
import { EditSheet, type Target } from "./scheduleEdit";
import { DayPicker, Legend, ScheduleGrid, dayLabel } from "./scheduleGrid";
import { ProblemsPanel } from "./scheduleProblems";
import { SwapSheet, ToolBar, UndoToast, useTools, type Tools } from "./scheduleTools";
import { ErrorLine } from "./parts";
import { scheduleStyles as styles } from "./scheduleStyles";

// The proposed schedule (RALLY-83): a grid per day, its problems, the matches
// that didn't fit, and whether everything fits. Tap or drag a match to change
// it (RALLY-216).

const copy = scheduleCopy;

// "Pools Sat 9:00 – 12:20. Playoffs Sun 9:00 – 11:20."
const spanLine = (phase: string, matches: ScheduledMatch[]) => {
  const range = span(matches);
  if (!range) return null;
  const day = dayLabel(range.startsAt).split(" ")[0];
  const end =
    dateOf(range.endsAt) === dateOf(range.startsAt)
      ? clock(range.endsAt)
      : `${dayLabel(range.endsAt).split(" ")[0]} ${clock(range.endsAt)}`;
  return copy.phaseSpan(phase, day, clock(range.startsAt), end);
};

// After Generate: whether every match of this division fits, and when it plays.
function FitCard({ matches }: { matches: ScheduledMatch[] }) {
  const missing = matches.filter((match) => match.unscheduledReason !== null);
  const lines = [
    spanLine(
      copy.pools,
      matches.filter((match) => match.phase === "POOL"),
    ),
    spanLine(
      copy.playoffs,
      matches.filter((match) => match.phase === "PLAYOFF"),
    ),
  ].filter(Boolean);
  const fits = missing.length === 0;
  return (
    <View style={[styles.fitCard, !fits && styles.fitCardWarn]} accessibilityLiveRegion="polite">
      <Text style={styles.fitTitle}>
        {fits ? copy.allFit(matches.length) : copy.someDontFit(missing.length)}
      </Text>
      <Text style={[styles.fitDetail, !fits && styles.fitDetailWarn]}>
        {fits ? lines.join(". ") : copy.dontFitHint}
      </Text>
    </View>
  );
}

// Matches that didn't fit: tap one to place it (RALLY-216).
function NotScheduled({
  matches,
  names,
  onSelect,
}: {
  matches: ScheduledMatch[];
  names: Map<string, string>;
  onSelect: (match: ScheduledMatch) => void;
}) {
  if (matches.length === 0) return null;
  return (
    <View style={formStyles.card}>
      <Text style={formStyles.eyebrow}>{copy.notScheduled(matches.length)}</Text>
      {matches.map((match) => (
        <Pressable
          key={match.key}
          accessibilityRole="button"
          accessibilityLabel={copy.placeMatch(matchLabel(match, names))}
          onPress={() => onSelect(match)}
          style={[styles.row, styles.rowDivided]}
        >
          <Text style={styles.rowLabel}>{matchLabel(match, names)}</Text>
          <Text style={formStyles.link}>{copy.place}</Text>
        </Pressable>
      ))}
    </View>
  );
}

type Editing = { match: ScheduledMatch; initial: Target } | null;

// The match being moved and where it would go: from a tap (where it is, or
// the first day for a match that didn't fit) or a drop.
function useEditing(schedule: Schedule) {
  const [editing, setEditing] = useState<Editing>(null);
  const drag = useScheduleDrag((match, initial) => setEditing({ match, initial }));
  const firstDay = schedule.options.days[0]?.startsAt ?? "";
  const select = (match: ScheduledMatch) =>
    setEditing({
      match,
      initial: { court: match.court ?? 1, startsAt: match.startsAt ?? firstDay },
    });
  return { editing, setEditing, drag, select };
}

const swapTitle = (change: ScheduleChange, schedule: Schedule) => {
  const label = (key: string) => {
    const match = schedule.schedule!.matches.find((m) => m.key === key);
    return match ? matchLabel(match, namesOf(schedule)) : "";
  };
  return change.kind === "SWAP"
    ? copy.swapTitle(label(change.matchKey), label(change.otherKey))
    : "";
};

// The line under the day: what tapping a match does now.
const hintOf = (tools: Tools, schedule: Schedule) => {
  if (tools.tool === "SWAP" && tools.first)
    return copy.pickSecond(matchLabel(tools.first, namesOf(schedule)));
  return copy.toolHints[tools.tool];
};

const namesOf = (schedule: Schedule) => new Map(schedule.teams.map((team) => [team.id, team.name]));

// Under the legend, like the mockups: the last change with Undo, or why a
// change failed.
function ChangeFeedback({ tools }: { tools: Tools }) {
  if (tools.error) return <ErrorLine error={tools.error} />;
  if (!tools.done) return null;
  const { undo } = tools.done;
  return (
    <UndoToast
      done={tools.done}
      onHide={() => tools.setDone(null)}
      onUndo={() => void tools.apply(undo, false)}
    />
  );
}

// The move sheet (RALLY-216) and the swap sheet (RALLY-306), when open.
function Sheets({
  id,
  schedule,
  editing,
  close,
  tools,
  onChanged,
}: {
  id: string;
  schedule: Schedule;
  editing: Editing;
  close: () => void;
  tools: Tools;
  onChanged: (schedule: Schedule) => void;
}) {
  const moved = (next: Schedule, match: ScheduledMatch) => {
    close();
    onChanged(next);
    tools.setDone({
      message: copy.done.MOVE(matchLabel(match, namesOf(schedule))),
      undo: restoreOf(match),
    });
  };
  const { pending } = tools;
  return (
    <>
      {editing && (
        <EditSheet
          id={id}
          schedule={schedule}
          {...editing}
          onCancel={close}
          onApplied={(next) => moved(next, editing.match)}
        />
      )}
      {pending && (
        <SwapSheet
          title={swapTitle(pending.change, schedule)}
          problems={pending.problems}
          schedule={schedule}
          onCancel={() => tools.setPending(null)}
          onConfirm={() => {
            tools.setPending(null);
            void tools.apply(pending.change);
          }}
        />
      )}
    </>
  );
}

// One day: its chips, the grid and the legend.
function DayView({
  dates,
  date,
  setDate,
  grid,
  tools,
}: {
  dates: string[];
  date: string;
  setDate: (date: string) => void;
  grid: Omit<ComponentProps<typeof ScheduleGrid>, "date">;
  tools: Tools;
}) {
  return (
    <>
      <DayPicker dates={dates} selected={date} onSelect={setDate} />
      <ToolBar tool={tools.tool} setTool={tools.pick} />
      <Text style={styles.toolHint} accessibilityLiveRegion="polite">
        {hintOf(tools, grid.schedule)}
      </Text>
      <ScheduleGrid {...grid} date={date} />
      <Legend division={grid.division} />
      <ChangeFeedback tools={tools} />
    </>
  );
}

// The grid of the day picked, with its day chips and legend. Tap a match or
// drag it to change it.
// The dates the division plays, in order.
const datesOf = (matches: ScheduledMatch[]) =>
  [...new Set(matches.flatMap((m) => (m.startsAt ? [dateOf(m.startsAt)] : [])))].sort((a, b) =>
    a.localeCompare(b),
  );

export function Proposed({
  id,
  schedule,
  division,
  onChanged,
}: {
  id: string;
  schedule: Schedule;
  division: DivisionSummary;
  onChanged: (schedule: Schedule) => void;
}) {
  const mine = schedule.schedule!.matches.filter((match) => match.divisionId === division.id);
  const dates = datesOf(mine);
  const [date, setDate] = useState(dates[0] ?? "");
  const { editing, setEditing, drag, select } = useEditing(schedule);
  const tools = useTools(id, schedule, onChanged);
  const moving = tools.tool === "MOVE";
  const grid = {
    schedule,
    division,
    drag: moving ? drag : undefined,
    onSelect: moving ? select : tools.tap,
    selected: tools.first?.key ?? null,
  };
  const shown = dates.includes(date) ? date : (dates[0] ?? "");
  return (
    <>
      {shown !== "" && (
        <DayView dates={dates} date={shown} setDate={setDate} grid={grid} tools={tools} />
      )}
      <ProblemsPanel schedule={schedule} mine={mine} />
      <NotScheduled
        matches={mine.filter((match) => match.startsAt === null)}
        names={namesOf(schedule)}
        onSelect={select}
      />
      <FitCard matches={mine} />
      <Sheets
        id={id}
        schedule={schedule}
        editing={editing}
        close={() => setEditing(null)}
        tools={tools}
        onChanged={onChanged}
      />
    </>
  );
}
