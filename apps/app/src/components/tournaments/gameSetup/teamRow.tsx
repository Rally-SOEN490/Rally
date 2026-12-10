// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { useMemo } from "react";
import { Platform, Text, View, type AccessibilityActionEvent } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import type { Slot } from "@/lib/game-setup";
import { tournamentCopy } from "@/translations/tournaments.en";
import { formStyles as styles } from "./formStyles";
import type { TeamDragController } from "./useTeamDrag";

const copy = tournamentCopy.gameSetup.assign;

// What a row can do without dragging (B6): move up or down in its pool, or
// swap into another pool.
export type RowAction = "moveUp" | "moveDown" | `swap:${number}`;

// Keyboard on the web: arrows move the team, left and right swap it into the
// previous or next pool.
const KEY_ACTIONS: Record<string, (pool: number) => RowAction> = {
  ArrowUp: () => "moveUp",
  ArrowDown: () => "moveDown",
  ArrowLeft: (pool) => `swap:${pool - 1}`,
  ArrowRight: (pool) => `swap:${pool + 1}`,
};

type RowProps = {
  pool: number;
  index: number;
  team: string;
  poolName: string;
  poolSize: number;
  // The other pools by index, for "Swap into Pool B".
  otherPools: { index: number; name: string }[];
  divided: boolean;
  state: "idle" | "source" | "target";
  controller: TeamDragController;
  registerRow: (slot: Slot, view: View | null) => void;
  onAction: (action: RowAction) => void;
};

// The moves this row offers: up and down when there is room, and a swap into
// each other pool.
const rowActions = ({ index, poolSize, otherPools }: RowProps) => [
  ...(index > 0 ? [{ name: "moveUp", label: copy.moveUp }] : []),
  ...(index < poolSize - 1 ? [{ name: "moveDown", label: copy.moveDown }] : []),
  ...otherPools.map((other) => ({ name: `swap:${other.index}`, label: copy.swapInto(other.name) })),
];

// On the web, the row can be focused and moved with the arrow keys.
const webKeyboard = (pool: number, actions: { name: string }[], onAction: RowProps["onAction"]) =>
  Platform.OS === "web"
    ? {
        focusable: true,
        onKeyDown: (event: { key: string; preventDefault: () => void }) => {
          const action = KEY_ACTIONS[event.key]?.(pool);
          if (!action || !actions.some(({ name }) => name === action)) return;
          event.preventDefault();
          onAction(action);
        },
      }
    : {};

// Dragging starts from the handle only, so the list still scrolls on phones.
function DragHandle({ controller, slot }: { controller: TeamDragController; slot: Slot }) {
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .minDistance(4)
        .onStart((event) => void controller.start(slot, event.absoluteX, event.absoluteY))
        .onUpdate((event) => controller.move(event.absoluteX, event.absoluteY))
        .onEnd(() => controller.end(true))
        .onFinalize((_, success) => !success && controller.end(false)),
    [controller, slot],
  );
  return (
    <GestureDetector gesture={pan}>
      <View testID={`drag-${slot.pool}-${slot.index}`} style={styles.handle}>
        <Ionicons name="reorder-three" size={22} color="#7c8781" />
      </View>
    </GestureDetector>
  );
}

// One team in a pool: its seed, its name and a drag handle. The row it would
// land on shows "Drop here".
export function TeamRow(props: RowProps) {
  const { pool, index, team, poolName, divided, state, controller, registerRow, onAction } = props;
  const slot: Slot = useMemo(() => ({ pool, index }), [pool, index]);
  const actions = rowActions(props);
  return (
    <View
      ref={(view) => registerRow(slot, view)}
      accessible
      accessibilityLabel={copy.row(team, index + 1, poolName)}
      accessibilityHint={copy.dragHint}
      accessibilityActions={actions}
      onAccessibilityAction={(event: AccessibilityActionEvent) =>
        onAction(event.nativeEvent.actionName as RowAction)
      }
      style={[
        styles.teamRow,
        divided && styles.teamRowDivided,
        state === "source" && styles.teamRowSource,
        state === "target" && styles.teamRowTarget,
      ]}
      {...webKeyboard(pool, actions, onAction)}
    >
      {state === "target" ? (
        <Text style={styles.dropHere}>{copy.dropHere}</Text>
      ) : (
        <>
          <Text style={styles.seed}>{index + 1}</Text>
          <Text style={styles.teamName} numberOfLines={1}>
            {team}
          </Text>
        </>
      )}
      <DragHandle controller={controller} slot={slot} />
    </View>
  );
}

// The lifted row, floating under the finger with a shadow and a slight tilt.
export function FloatingRow({
  top,
  team,
  seed,
}: {
  top: SharedValue<number>;
  team: string;
  seed: number;
}) {
  const position = useAnimatedStyle(() => ({
    transform: [{ translateY: top.get() }, { rotate: "-1.5deg" }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.teamRow,
        styles.teamRowLifted,
        { position: "absolute", top: 0, left: 24, right: 24 },
        position,
      ]}
    >
      <Text style={styles.seed}>{seed}</Text>
      <Text style={styles.teamName} numberOfLines={1}>
        {team}
      </Text>
      <View style={styles.handle}>
        <Ionicons name="reorder-three" size={22} color="#7c8781" />
      </View>
    </Animated.View>
  );
}
