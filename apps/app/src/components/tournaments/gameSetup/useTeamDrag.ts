// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { useEffect, useState } from "react";
import type { ScrollView, View } from "react-native";
import { useSharedValue } from "react-native-reanimated";
import type { Slot } from "@/lib/game-setup";

// Dragging a team's row by its handle on Assign teams (B4, B5). The gesture
// (react-native-gesture-handler) runs its callbacks on the JS thread; the
// floating row follows the finger through a Reanimated shared value. Rows are
// measured on screen when a drag starts, and the hit test allows for any
// scrolling since, including the automatic scrolling near the list's edges.

type Rect = { slot: Slot; x: number; y: number; width: number; height: number };
type Measurable = Pick<View, "measureInWindow">;

export type DragState = { from: Slot; target: Slot | null } | null;

const EDGE = 80;
const SCROLL_STEP = 10;
const TICK_MS = 16;
// The floating row is drawn with its middle under the finger.
export const ROW_HEIGHT = 48;

const slotKey = ({ pool, index }: Slot) => `${pool}:${index}`;
const sameSlot = (a: Slot | null, b: Slot | null) =>
  !!a && !!b && a.pool === b.pool && a.index === b.index;

const measure = (view: Measurable | null | undefined) =>
  new Promise<Omit<Rect, "slot"> | null>((resolve) => {
    if (!view?.measureInWindow) return resolve(null);
    view.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
  });

type Events = {
  onChange: (state: DragState) => void;
  onGhost: (top: number) => void;
};

// Follows one drag at a time. Plain code, outside React; its methods are
// arrow functions so they can be handed to the gesture and the views as is.
class DragTracker {
  private rows = new Map<string, Measurable>();
  private rects: Rect[] = [];
  private screen: Measurable | null = null;
  private scroller: ScrollView | null = null;
  private scrollY = 0;
  private frame = { screenTop: 0, listTop: 0, listBottom: 0, startScroll: 0 };
  private pointer = { x: 0, y: 0 };
  private state: DragState = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private readonly events: Events;
  private onDrop: (from: Slot, to: Slot) => void = () => undefined;

  constructor(events: Events) {
    this.events = events;
  }

  // The screen's latest drop handler, which sees its latest teams.
  setOnDrop = (onDrop: (from: Slot, to: Slot) => void) => {
    this.onDrop = onDrop;
  };
  setScreen = (view: Measurable | null) => {
    this.screen = view;
  };
  setScroller = (view: ScrollView | null) => {
    this.scroller = view;
  };
  setScrollY = (y: number) => {
    this.scrollY = y;
  };
  registerRow = (slot: Slot, view: Measurable | null) => {
    if (view) this.rows.set(slotKey(slot), view);
    else this.rows.delete(slotKey(slot));
  };

  start = async (from: Slot, x: number, y: number) => {
    this.pointer = { x, y };
    this.update({ from, target: null });
    await this.measureFrame();
    this.events.onGhost(y - this.frame.screenTop - ROW_HEIGHT / 2);
    this.rects = await this.measureRows();
    clearInterval(this.timer);
    this.timer = setInterval(this.autoScroll, TICK_MS);
    this.hitTest();
  };

  move = (x: number, y: number) => {
    if (!this.state) return;
    this.pointer = { x, y };
    this.events.onGhost(y - this.frame.screenTop - ROW_HEIGHT / 2);
    this.hitTest();
  };

  end = (drop: boolean) => {
    clearInterval(this.timer);
    const state = this.state;
    this.update(null);
    this.rects = [];
    if (drop && state?.target) this.onDrop(state.from, state.target);
  };

  dispose = () => clearInterval(this.timer);

  private update(next: DragState) {
    this.state = next;
    this.events.onChange(next);
  }

  private async measureFrame() {
    const screen = await measure(this.screen);
    const list = await measure(this.scroller as unknown as Measurable);
    this.frame = {
      screenTop: screen?.y ?? 0,
      listTop: list?.y ?? 0,
      listBottom: (list?.y ?? 0) + (list?.height ?? 0),
      startScroll: this.scrollY,
    };
  }

  private async measureRows() {
    const rects: Rect[] = [];
    for (const [key, view] of this.rows) {
      const rect = await measure(view);
      const [pool, index] = key.split(":").map(Number);
      if (rect) rects.push({ slot: { pool, index }, ...rect });
    }
    return rects;
  }

  // The row under the finger, allowing for scrolling since the drag started.
  private hitTest() {
    if (!this.state) return;
    const scrolled = this.scrollY - this.frame.startScroll;
    const { x, y } = this.pointer;
    const hit = this.rects.find(
      (rect) =>
        x >= rect.x &&
        x <= rect.x + rect.width &&
        y >= rect.y - scrolled &&
        y <= rect.y - scrolled + rect.height,
    );
    const { from } = this.state;
    const target = hit && !sameSlot(hit.slot, from) ? hit.slot : null;
    if (!sameSlot(target, this.state.target)) this.update({ from, target });
  }

  // Keeps scrolling while the finger rests near the top or bottom of the list.
  private autoScroll = () => {
    const { y } = this.pointer;
    const { listTop, listBottom } = this.frame;
    const step = y < listTop + EDGE ? -SCROLL_STEP : y > listBottom - EDGE ? SCROLL_STEP : 0;
    if (step === 0 || !this.scroller) return;
    this.scrollY = Math.max(0, this.scrollY + step);
    this.scroller.scrollTo({ y: this.scrollY, animated: false });
    this.hitTest();
  };
}

export type TeamDragController = Pick<DragTracker, "start" | "move" | "end">;

export function useTeamDrag(onDrop: (from: Slot, to: Slot) => void) {
  const [drag, setDrag] = useState<DragState>(null);
  const ghostTop = useSharedValue(0);
  const [tracker] = useState(
    () => new DragTracker({ onChange: setDrag, onGhost: (top) => ghostTop.set(top) }),
  );
  useEffect(() => tracker.setOnDrop(onDrop));
  useEffect(() => tracker.dispose, [tracker]);

  return {
    drag,
    ghostTop,
    controller: tracker as TeamDragController,
    // For the screen, its list and each row.
    screenRef: tracker.setScreen,
    scrollRef: tracker.setScroller,
    onScroll: tracker.setScrollY,
    registerRow: tracker.registerRow,
  };
}
