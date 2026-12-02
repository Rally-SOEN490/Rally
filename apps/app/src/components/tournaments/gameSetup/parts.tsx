// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  MATCH_FORMAT_LIMITS,
  changeMatchFormat,
  estimatedSetMinutes,
  minPointCap,
  toggleCap,
  type MatchFormat,
} from "@/lib/game-setup";
import { tournamentCopy } from "@/translations/tournaments.en";
import { pageStyles } from "../page/pageStyles";
import { SheetFrame } from "../page/sheetFrame";
import { Stepper } from "../setupFields";
import { GREEN, LIME } from "../styles";
import { formStyles as styles } from "./formStyles";

// Pieces the Game set up screens share: the match format fields, the bottom
// bar's buttons, the "saved" notice and the bottom sheets.

const copy = tournamentCopy.gameSetup;
const fieldCopy = copy.matchFormat;
const limits = MATCH_FORMAT_LIMITS;

function FormatStepper({
  label,
  value,
  text,
  min,
  max,
  step,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  text?: string;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Stepper
        value={value}
        text={text ?? String(value)}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={onChange}
        lessLabel={fieldCopy.decrease(label)}
        moreLabel={fieldCopy.increase(label)}
      />
    </View>
  );
}

type FormatProps = { format: MatchFormat; onChange: (format: MatchFormat) => void };

const setField =
  ({ format, onChange }: FormatProps) =>
  (field: Exclude<keyof MatchFormat, "pointCap">) =>
  (value: number) =>
    onChange(changeMatchFormat(format, field, value));

function SetsAndPoints(props: FormatProps) {
  const set = setField(props);
  return (
    <View style={styles.capRow}>
      <FormatStepper
        label={fieldCopy.setsPerMatch}
        value={props.format.setsPerMatch}
        {...limits.setsPerMatch}
        onChange={set("setsPerMatch")}
      />
      <FormatStepper
        label={fieldCopy.pointsToWin}
        value={props.format.pointsToWin}
        {...limits.pointsToWin}
        onChange={set("pointsToWin")}
      />
    </View>
  );
}

// The point cap and its switch. Off, the stepper shows where the cap would
// go, dimmed and disabled.
function PointCap({ format, onChange }: FormatProps) {
  const capOn = format.pointCap !== null;
  return (
    <View style={styles.capRow}>
      <FormatStepper
        label={fieldCopy.pointCap}
        value={format.pointCap ?? Math.min(format.pointsToWin + 2, limits.pointCap.max)}
        min={minPointCap(format.pointsToWin)}
        max={limits.pointCap.max}
        disabled={!capOn}
        onChange={(pointCap) => onChange({ ...format, pointCap })}
      />
      <View style={styles.capSwitch}>
        <Text style={styles.capLabel}>{fieldCopy.cap}</Text>
        <Switch
          accessibilityLabel={fieldCopy.pointCap}
          value={capOn}
          onValueChange={(on) => onChange(toggleCap(format, on))}
          trackColor={{ true: GREEN }}
        />
      </View>
    </View>
  );
}

// Not editable: it follows the points to win.
function EstimatedTime({ pointsToWin }: { pointsToWin: number }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{fieldCopy.estimatedTime}</Text>
      <View style={styles.estimate}>
        <Text style={styles.estimateValue}>
          {fieldCopy.minutes(estimatedSetMinutes(pointsToWin))}
        </Text>
        <View style={styles.autoChip}>
          <Ionicons name="sparkles" size={12} color="#101b15" />
          <Text style={styles.autoChipText}>{fieldCopy.auto(pointsToWin)}</Text>
        </View>
      </View>
    </View>
  );
}

function Breaks(props: FormatProps) {
  const set = setField(props);
  const { format } = props;
  return (
    <>
      <View style={styles.capRow}>
        <FormatStepper
          label={fieldCopy.timeouts}
          value={format.timeoutsPerTeam}
          {...limits.timeoutsPerTeam}
          onChange={set("timeoutsPerTeam")}
        />
        <FormatStepper
          label={fieldCopy.timeoutLength}
          value={format.timeoutSeconds}
          text={fieldCopy.seconds(format.timeoutSeconds)}
          {...limits.timeoutSeconds}
          onChange={set("timeoutSeconds")}
        />
      </View>
      <FormatStepper
        label={fieldCopy.changeover}
        value={format.changeoverMinutes}
        text={fieldCopy.minutes(format.changeoverMinutes)}
        {...limits.changeoverMinutes}
        onChange={set("changeoverMinutes")}
      />
    </>
  );
}

// The match format of a pool or playoff round (3.3).
export function MatchFormatFields(props: FormatProps) {
  return (
    <>
      <Text style={styles.eyebrow}>{fieldCopy.title}</Text>
      <SetsAndPoints {...props} />
      <PointCap {...props} />
      <EstimatedTime pointsToWin={props.format.pointsToWin} />
      <Breaks {...props} />
    </>
  );
}

// ---------- Bottom bar ----------

export function BarButton({
  label,
  onPress,
  kind = "primary",
  disabled,
  busy,
  wide,
  icon,
}: {
  label: string;
  onPress: () => void;
  kind?: "primary" | "secondary" | "danger";
  disabled?: boolean;
  busy?: boolean;
  wide?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const off = disabled || busy;
  const secondary = kind === "secondary";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        secondary ? styles.secondaryButton : styles.primaryButton,
        kind === "danger" && styles.dangerButton,
        wide && styles.wide,
        disabled && !secondary && styles.buttonOff,
        pressed && { opacity: 0.8 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={secondary ? GREEN : "#ffffff"} />
      ) : (
        <>
          <Text style={secondary ? styles.secondaryText : styles.primaryText}>{label}</Text>
          {icon && <Ionicons name={icon} size={20} color="#ffffff" />}
        </>
      )}
    </Pressable>
  );
}

// Shown instead of the editor when a division has fewer than 2 teams.
export function TooFewTeams({ header, message }: { header: ReactNode; message: string }) {
  return (
    <SafeAreaView edges={["top"]} style={pageStyles.screen}>
      <ScrollView contentContainerStyle={pageStyles.content}>
        {header}
        <Text style={styles.note}>{message}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

// The server's answer when a save failed, above the bottom bar.
export function ErrorLine({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <Text style={styles.error} accessibilityLiveRegion="polite">
      {error}
    </Text>
  );
}

// ---------- "Pools saved" ----------

const NOTICE_MS = 2000;

// A short confirmation after the server saved, like "Pools saved". Screen
// readers announce it. Render `notice` last, so it sits above the screen.
export function useSavedNotice() {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = (text: string) => {
    clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(null), NOTICE_MS);
  };
  const notice = message && (
    <View style={styles.notice} accessibilityLiveRegion="polite" accessibilityRole="alert">
      <Ionicons name="checkmark-circle" size={20} color={LIME} />
      <Text style={styles.noticeText}>{message}</Text>
    </View>
  );
  return { notice, show };
}

export type SavedNotice = ReturnType<typeof useSavedNotice>;

// ---------- Bottom sheets ----------

// A bottom sheet asking one question, with an icon and two answers, like
// "Switch all pools to Cross-pool?". The backdrop and Escape cancel.
export function ChoiceSheet({
  testID,
  icon,
  tone,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  danger,
}: {
  testID: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone: "green" | "warning";
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}) {
  const warning = tone === "warning";
  return (
    <SheetFrame testID={testID} onClose={onCancel}>
      <View style={styles.sheet}>
        <View style={styles.sheetGrabber} />
        <View style={[styles.sheetIcon, { backgroundColor: warning ? "#f6ebd3" : "#dce8e1" }]}>
          <Ionicons name={icon} size={28} color={warning ? "#8a5a00" : GREEN} />
        </View>
        <Text style={styles.sheetTitle} accessibilityRole="header">
          {title}
        </Text>
        <Text style={styles.sheetMessage}>{message}</Text>
        <View style={{ gap: 8 }}>
          <BarButton
            label={confirmLabel}
            onPress={onConfirm}
            kind={danger ? "danger" : "primary"}
          />
          <BarButton label={cancelLabel} onPress={onCancel} kind="secondary" />
        </View>
      </View>
    </SheetFrame>
  );
}

// A screen's title under its back button, as on Assign teams and Edit format.
export function ScreenTitle({ title, subtitle }: { title: string; subtitle: string }): ReactNode {
  return (
    <View>
      <Text style={styles.screenTitle} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.screenSubtitle}>{subtitle}</Text>
    </View>
  );
}
