// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { useEffect, useMemo, useRef, useState } from "react";
import type { View } from "react-native";
import { Gesture } from "react-native-gesture-handler";
import type { ScheduledMatch } from "@/lib/schedule";
import type { Target } from "./scheduleEdit";

// Dragging a match to another cell of the grid (RALLY-216). Hold a match,
// drag it, and let go over a cell: the edit sheet opens on that court and
// time, so the organizer sees any problem before the move is applied. Cells
// are measured on screen when a drag starts, like Assign teams' rows
// (useTeamDrag.ts). Tapping a match opens the same sheet, for anyone who can't
// drag.

type Measurable = Pick<View, "measureInWindow">;
type Rect = Target & { x: number; y: number; width: number; height: number };

const cellKey = ({ court, startsAt }: Target) => `${startsAt}|${court}`;

// The cell's position on screen, or null if it isn't laid out.
const measure = (target: Target, view: Measurable) =>
  new Promise<Rect | null>((resolve) =>
    view.measureInWindow((x, y, width, height) =>
      resolve(width > 0 ? { ...target, x, y, width, height } : null),
    ),
  );

const hit = (rects: Rect[], x: number, y: number) =>
  rects.find((r) => x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height) ?? null;

export type ScheduleDrag = ReturnType<typeof useScheduleDrag>;

export function useScheduleDrag(onDrop: (match: ScheduledMatch, target: Target) => void) {
  const cells = useRef(new Map<string, { target: Target; view: Measurable }>());
  const rects = useRef<Rect[]>([]);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const onDropRef = useRef(onDrop);
  useEffect(() => {
    onDropRef.current = onDrop;
  });

  const api = useMemo(() => {
    const register = (target: Target, view: Measurable | null) => {
      if (view) cells.current.set(cellKey(target), { target, view });
      else cells.current.delete(cellKey(target));
    };
    const start = async (match: ScheduledMatch) => {
      setDragging(match.key);
      const measured = await Promise.all(
        [...cells.current.values()].map(({ target, view }) => measure(target, view)),
      );
      rects.current = measured.filter((rect): rect is Rect => rect !== null);
    };
    const move = (x: number, y: number) => {
      const target = hit(rects.current, x, y);
      setOver(target ? cellKey(target) : null);
    };
    const end = (match: ScheduledMatch, x: number, y: number) => {
      const target = hit(rects.current, x, y);
      setDragging(null);
      setOver(null);
      if (target && !(target.court === match.court && target.startsAt === match.startsAt))
        onDropRef.current(match, { court: target.court, startsAt: target.startsAt });
    };
    // Hold, then drag: a quick swipe still scrolls the page.
    const gesture = (match: ScheduledMatch) =>
      Gesture.Pan()
        .runOnJS(true)
        .activateAfterLongPress(250)
        .onStart(() => void start(match))
        .onUpdate((event) => move(event.absoluteX, event.absoluteY))
        .onEnd((event) => end(match, event.absoluteX, event.absoluteY))
        .onFinalize((_, success) => {
          if (!success) {
            setDragging(null);
            setOver(null);
          }
        });
    return { register, gesture };
  }, []);
  // The match being dragged, and the cell under it, to highlight them.
  return { ...api, dragging, over };
}

export { cellKey };
