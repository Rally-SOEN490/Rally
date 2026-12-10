// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { apiErrorMessage } from "@/lib/api";
import {
  applyChange,
  dateOf,
  matchLabel,
  previewChange,
  type Schedule,
  type ScheduledMatch,
  type ScheduleProblem,
} from "@/lib/schedule";
import { useSession } from "@/lib/session";
import { scheduleCopy } from "@/translations/schedule.en";
import { DateTimeField } from "../dateTimeField";
import { SheetFrame } from "../page/sheetFrame";
import { GREEN, styles as setupStyles } from "../styles";
import { formStyles } from "./formStyles";
import { BarButton, ErrorLine } from "./parts";
import { ProblemList } from "./scheduleProblems";
import { dayTitle } from "./scheduleGrid";
import { scheduleStyles as styles } from "./scheduleStyles";

const copy = scheduleCopy;

// Where the match would go.
export type Target = { court: number; startsAt: string };

function Choice<T extends string | number>({
  label,
  options,
  selected,
  text,
  onSelect,
}: {
  label: string;
  options: T[];
  selected: T;
  text: (option: T) => string;
  onSelect: (option: T) => void;
}) {
  return (
    <View style={styles.sheetField}>
      <Text style={formStyles.label}>{label}</Text>
      <View style={setupStyles.segmented} accessibilityRole="radiogroup">
        {options.map((option) => {
          const on = option === selected;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityLabel={`${label} ${text(option)}`}
              accessibilityState={{ checked: on }}
              onPress={() => onSelect(option)}
              style={[setupStyles.segment, on && setupStyles.segmentOn]}
            >
              <Text style={[setupStyles.segmentText, on && setupStyles.segmentTextOn]}>
                {text(option)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// The problems the move would bring, checked by the server as the organizer
// picks (the mockups' "Can't move it to 10:40…"). Nothing is saved.
function usePreview(id: string, match: ScheduledMatch, target: Target) {
  const { user } = useSession();
  const [problems, setProblems] = useState<ScheduleProblem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const unchanged = target.court === match.court && target.startsAt === match.startsAt;
  useEffect(() => {
    if (!user || unchanged) return;
    let current = true;
    previewChange(user, id, { kind: "MOVE", matchKey: match.key, ...target }).then(
      (result) => current && (setProblems(result.newProblems), setError(null)),
      (failure) => current && setError(apiErrorMessage(failure)),
    );
    return () => {
      current = false;
      setProblems(null);
    };
  }, [user, id, match.key, target, unchanged]);
  return { problems: unchanged ? [] : problems, error, unchanged };
}

function PreviewResult({
  problems,
  schedule,
  matchKey,
}: {
  problems: ScheduleProblem[] | null;
  schedule: Schedule;
  matchKey: string;
}) {
  if (problems === null)
    return (
      <View style={styles.problemRow}>
        <ActivityIndicator color={GREEN} />
        <Text style={styles.problemHint}>{copy.checking}</Text>
      </View>
    );
  if (problems.length === 0) return <Text style={styles.okText}>{copy.noNewProblems}</Text>;
  return <ProblemList problems={problems} schedule={schedule} focus={matchKey} />;
}

type Props = {
  id: string;
  schedule: Schedule;
  match: ScheduledMatch;
  // Where it was dropped, or where it is now.
  initial: Target;
  onCancel: () => void;
  onApplied: (schedule: Schedule) => void;
};

// Move a match (RALLY-216): pick the day, start time and court. The sheet
// shows what the move would break before it's applied; errors can still be
// applied, and block publishing until fixed.
// Saving the move; the sheet stays open with the server's message if it fails.
function useApply(id: string, matchKey: string, onApplied: (schedule: Schedule) => void) {
  const { user } = useSession();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const apply = async (target: Target) => {
    if (!user) return;
    setSaving(true);
    setSaveError(null);
    try {
      onApplied(await applyChange(user, id, { kind: "MOVE", matchKey, ...target }));
    } catch (failure) {
      setSaveError(apiErrorMessage(failure));
      setSaving(false);
    }
  };
  return { apply, saving, saveError };
}

// The day, start time and court.
function TargetFields({
  schedule,
  target,
  setTarget,
}: {
  schedule: Schedule;
  target: Target;
  setTarget: (target: Target) => void;
}) {
  const dates = schedule.options.days.map((day) => dateOf(day.startsAt));
  const courts = Array.from({ length: schedule.courts ?? 0 }, (_, i) => i + 1);
  const date = dateOf(target.startsAt);
  const time = target.startsAt.slice(11);
  return (
    <>
      <Choice
        label={copy.day}
        options={dates}
        selected={date}
        text={(d) => dayTitle(d)}
        onSelect={(d) => setTarget({ ...target, startsAt: `${d}T${time}` })}
      />
      <View style={styles.sheetField}>
        <Text style={formStyles.label}>{copy.startTime}</Text>
        <DateTimeField
          mode="time"
          value={time}
          onChange={(t) => setTarget({ ...target, startsAt: `${date}T${t}` })}
          accessibilityLabel={copy.startTime}
        />
      </View>
      <Choice
        label={copy.courtLabel}
        options={courts}
        selected={target.court}
        text={(c) => String(c)}
        onSelect={(court) => setTarget({ ...target, court })}
      />
    </>
  );
}

// Move a match (RALLY-216): pick the day, start time and court. The sheet
// shows what the move would break before it's applied; errors can still be
// applied, and block publishing until fixed.
export function EditSheet({ id, schedule, match, initial, onCancel, onApplied }: Props) {
  const [target, setTarget] = useState(initial);
  const { apply, saving, saveError } = useApply(id, match.key, onApplied);
  const { problems, error, unchanged } = usePreview(id, match, target);
  const names = new Map(schedule.teams.map((team) => [team.id, team.name]));
  return (
    <SheetFrame testID="schedule-edit-sheet" onClose={onCancel}>
      <View style={formStyles.sheet}>
        <View style={formStyles.sheetGrabber} />
        <Text style={formStyles.sheetTitle} accessibilityRole="header">
          {copy.editTitle(matchLabel(match, names))}
        </Text>
        <TargetFields schedule={schedule} target={target} setTarget={setTarget} />
        <PreviewResult problems={problems} schedule={schedule} matchKey={match.key} />
        <ErrorLine error={error ?? saveError} />
        <View style={{ gap: 8 }}>
          <BarButton
            label={problems && problems.length > 0 ? copy.moveAnyway : copy.move}
            onPress={() => void apply(target)}
            busy={saving}
            disabled={unchanged || problems === null}
          />
          <BarButton label={copy.cancel} onPress={onCancel} kind="secondary" />
        </View>
      </View>
    </SheetFrame>
  );
}
