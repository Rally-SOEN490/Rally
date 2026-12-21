// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Text, View } from "react-native";
import { apiErrorMessage } from "@/lib/api";
import { publishSchedule, publishSummary, type Schedule } from "@/lib/schedule";
import { useSession } from "@/lib/session";
import { scheduleCopy as copy } from "@/translations/schedule.en";
import { SheetFrame } from "../page/sheetFrame";
import { GREEN } from "../styles";
import { formStyles } from "./formStyles";
import { BarButton, ErrorLine } from "./parts";
import { ProblemList } from "./scheduleProblems";
import { scheduleStyles as styles } from "./scheduleStyles";

// Publish the schedule (RALLY-217), like the mockups' "Publish" screen: a
// summary, any warnings to check, and what publishing does. Errors never get
// here: the Publish button is off until they're fixed.

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={[styles.row, styles.rowDivided]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function Summary({ schedule }: { schedule: Schedule }) {
  const summary = publishSummary(schedule);
  return (
    <View>
      <Text style={formStyles.eyebrow}>{copy.summary}</Text>
      <Row label={copy.poolMatches} value={String(summary.poolMatches)} />
      <Row label={copy.playoffMatches} value={String(summary.playoffMatches)} />
      <Row label={copy.mostInADay} value={String(summary.mostInADay)} />
      {summary.duties && (
        <Row label={copy.refereeDuties} value={`${summary.duties[0]} – ${summary.duties[1]}`} />
      )}
      <Row label={copy.lockedByYou} value={String(summary.locked)} />
    </View>
  );
}

function WhenYouPublish() {
  return (
    <View style={{ gap: 6 }}>
      <Text style={formStyles.eyebrow}>{copy.whenYouPublish}</Text>
      {[copy.playersSee, copy.replaces].map((line) => (
        <View key={line} style={styles.problemRow}>
          <Ionicons name="checkmark" size={18} color={GREEN} />
          <Text style={styles.rowLabel}>{line}</Text>
        </View>
      ))}
    </View>
  );
}

// Publishing, with the server's answer if it refuses.
function usePublish(id: string, onPublished: (schedule: Schedule) => void) {
  const { user } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const publish = async (acknowledgeWarnings: boolean) => {
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      onPublished(await publishSchedule(user, id, acknowledgeWarnings));
    } catch (failure) {
      setError(apiErrorMessage(failure));
      setBusy(false);
    }
  };
  return { publish, busy, error };
}

export function PublishSheet({
  id,
  schedule,
  onCancel,
  onPublished,
}: {
  id: string;
  schedule: Schedule;
  onCancel: () => void;
  onPublished: (schedule: Schedule) => void;
}) {
  const { publish, busy, error } = usePublish(id, onPublished);
  const { warnings } = publishSummary(schedule);
  const matches = schedule.schedule?.matches.length ?? 0;
  return (
    <SheetFrame testID="schedule-publish-sheet" onClose={onCancel}>
      <View style={formStyles.sheet}>
        <View style={formStyles.sheetGrabber} />
        <Text style={formStyles.sheetTitle} accessibilityRole="header">
          {copy.publishTitle}
        </Text>
        <Text style={styles.okText}>{copy.publishReady(matches, schedule.courts ?? 0)}</Text>
        <Summary schedule={schedule} />
        {warnings.length > 0 && (
          <View>
            <Text style={formStyles.eyebrow}>{copy.warningsToCheck(warnings.length)}</Text>
            <ProblemList problems={warnings} schedule={schedule} />
          </View>
        )}
        <WhenYouPublish />
        <ErrorLine error={error} />
        <View style={{ gap: 8 }}>
          <BarButton
            label={warnings.length > 0 ? copy.publishAnyway : copy.publishSchedule}
            onPress={() => void publish(warnings.length > 0)}
            busy={busy}
          />
          <BarButton label={copy.cancel} onPress={onCancel} kind="secondary" />
        </View>
      </View>
    </SheetFrame>
  );
}
