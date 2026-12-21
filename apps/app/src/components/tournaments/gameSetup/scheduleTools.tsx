// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { apiErrorMessage } from "@/lib/api";
import {
  applyChange,
  matchLabel,
  previewChange,
  undoOf,
  type Schedule,
  type ScheduleChange,
  type ScheduledMatch,
  type ScheduleProblem,
} from "@/lib/schedule";
import { useSession } from "@/lib/session";
import { scheduleCopy as copy } from "@/translations/schedule.en";
import { SheetFrame } from "../page/sheetFrame";
import { formStyles } from "./formStyles";
import { BarButton } from "./parts";
import { ProblemList } from "./scheduleProblems";
import { scheduleStyles as styles } from "./scheduleStyles";

// The tools above the grid (RALLY-306): pick one, then tap a match. Move opens
// the edit sheet (RALLY-216); Swap takes two taps; Lock and Remove act at
// once. Every change shows a toast with Undo.

export const TOOLS = ["MOVE", "SWAP", "LOCK", "REMOVE"] as const;
export type Tool = (typeof TOOLS)[number];

export function ToolBar({ tool, setTool }: { tool: Tool; setTool: (tool: Tool) => void }) {
  return (
    <View style={styles.tools} accessibilityRole="radiogroup" accessibilityLabel={copy.toolsLabel}>
      {TOOLS.map((option) => {
        const on = option === tool;
        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => setTool(option)}
            style={[styles.tool, on && styles.toolOn]}
          >
            <Text style={[styles.toolText, on && styles.toolTextOn]}>{copy.tools[option]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const TOAST_MS = 6000;

export type Done = { message: string; undo: ScheduleChange };

// "Swapped the final and the 3rd place game. Undo", for a few seconds.
export function UndoToast({
  done,
  onUndo,
  onHide,
}: {
  done: Done;
  onUndo: () => void;
  onHide: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onHide, TOAST_MS);
    return () => clearTimeout(timer);
  }, [done, onHide]);
  return (
    <View style={styles.toast} accessibilityLiveRegion="polite">
      <Text style={styles.toastText}>{done.message}</Text>
      <Pressable accessibilityRole="button" onPress={onUndo} hitSlop={8}>
        <Text style={styles.toastUndo}>{copy.undo}</Text>
      </Pressable>
    </View>
  );
}

// Swap with problems: shown before applying, like a move's edit sheet.
export function SwapSheet({
  title,
  problems,
  schedule,
  onConfirm,
  onCancel,
}: {
  title: string;
  problems: ScheduleProblem[];
  schedule: Schedule;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <SheetFrame testID="schedule-swap-sheet" onClose={onCancel}>
      <View style={formStyles.sheet}>
        <View style={formStyles.sheetGrabber} />
        <Text style={formStyles.sheetTitle} accessibilityRole="header">
          {title}
        </Text>
        <ProblemList problems={problems} schedule={schedule} />
        <View style={{ gap: 8 }}>
          <BarButton label={copy.swapAnyway} onPress={onConfirm} />
          <BarButton label={copy.cancel} onPress={onCancel} kind="secondary" />
        </View>
      </View>
    </SheetFrame>
  );
}

const doneMessage = (change: ScheduleChange, schedule: Schedule) => {
  const names = new Map(schedule.teams.map((team) => [team.id, team.name]));
  const label = (key: string) => {
    const match = schedule.schedule?.matches.find((m) => m.key === key);
    return match ? matchLabel(match, names) : "";
  };
  switch (change.kind) {
    case "SWAP":
      return copy.done.SWAP(label(change.matchKey), label(change.otherKey));
    case "LOCK":
      return (change.locked ? copy.done.LOCK : copy.done.UNLOCK)(label(change.matchKey));
    default:
      return copy.done[change.kind](label(change.matchKey));
  }
};

type Pending = { change: ScheduleChange; problems: ScheduleProblem[] } | null;

// Applies a change; on success, the toast with its Undo (unless it is an undo).
function useApply(id: string, schedule: Schedule, onChanged: (schedule: Schedule) => void) {
  const { user } = useSession();
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scheduleRef = useRef(schedule);
  useEffect(() => {
    scheduleRef.current = schedule;
  });
  const apply = async (change: ScheduleChange, undoable = true) => {
    if (!user) return;
    const before = scheduleRef.current;
    const match = before.schedule?.matches.find((m) => m.key === change.matchKey);
    setError(null);
    try {
      onChanged(await applyChange(user, id, change));
      setDone(
        undoable && match
          ? { message: doneMessage(change, before), undo: undoOf(change, match) }
          : null,
      );
    } catch (failure) {
      setError(apiErrorMessage(failure));
    }
  };
  return { apply, done, setDone, error, setError };
}

// The tools (RALLY-306). `onChanged` gets the server's new schedule.
export function useTools(id: string, schedule: Schedule, onChanged: (schedule: Schedule) => void) {
  const { user } = useSession();
  const [tool, setTool] = useState<Tool>("MOVE");
  const [first, setFirst] = useState<ScheduledMatch | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const applied = useApply(id, schedule, onChanged);
  const { apply, setError } = applied;

  // A swap is checked first; one with problems waits for the organizer.
  const swap = async (change: ScheduleChange) => {
    if (!user) return;
    try {
      const { newProblems } = await previewChange(user, id, change);
      if (newProblems.length > 0) setPending({ change, problems: newProblems });
      else await apply(change);
    } catch (failure) {
      setError(apiErrorMessage(failure));
    }
  };

  // What tapping a match does with the current tool. Move is the edit sheet's.
  const tap = (match: ScheduledMatch) => {
    if (tool === "LOCK")
      return void apply({ kind: "LOCK", matchKey: match.key, locked: !match.locked });
    if (tool === "REMOVE") return void apply({ kind: "REMOVE", matchKey: match.key });
    if (!first) return setFirst(match);
    setFirst(null);
    if (first.key !== match.key)
      void swap({ kind: "SWAP", matchKey: first.key, otherKey: match.key });
  };

  const pick = (next: Tool) => {
    setTool(next);
    setFirst(null);
  };
  return { ...applied, tool, pick, tap, first, pending, setPending };
}

export type Tools = ReturnType<typeof useTools>;
