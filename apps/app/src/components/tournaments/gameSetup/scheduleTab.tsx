// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { useRef, useState, type ReactNode } from "react";
import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { apiErrorMessage } from "@/lib/api";
import {
  MAX_DAYS,
  MAX_MATCHES_PER_DAY,
  addDay,
  dateOf,
  daysProblem,
  generateSchedule,
  getSchedule,
  removeDay,
  setDayTime,
  type DivisionSummary,
  type Schedule,
  type ScheduleDay,
  type ScheduleOptions,
} from "@/lib/schedule";
import { useSession } from "@/lib/session";
import { scheduleCopy } from "@/translations/schedule.en";
import { tournamentCopy } from "@/translations/tournaments.en";
import { DateTimeField } from "../dateTimeField";
import { useLoadPage } from "../page/loadPage";
import { pageStyles } from "../page/pageStyles";
import { GREEN } from "../styles";
import { Stepper } from "../setupFields";
import { formStyles } from "./formStyles";
import { BarButton, ErrorLine, type SavedNotice } from "./parts";
import { dayLabel } from "./scheduleGrid";
import { Proposed } from "./scheduleProposed";
import { scheduleStyles as styles } from "./scheduleStyles";

const copy = scheduleCopy;

function Row({ label, value, first }: { label: string; value: string; first?: boolean }) {
  return (
    <View style={[styles.row, !first && styles.rowDivided]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

// One day: its date, start and end times, and remove (when there are others).
function DayRow({
  day,
  canRemove,
  onTime,
  onRemove,
}: {
  day: ScheduleDay;
  canRemove: boolean;
  onTime: (edge: "startsAt" | "endsAt", time: string) => void;
  onRemove: () => void;
}) {
  const label = dayLabel(day.startsAt);
  return (
    <View style={[styles.dayEdit, styles.rowDivided]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.dayTimes}>
        <View style={styles.timeField}>
          <DateTimeField
            mode="time"
            value={day.startsAt.slice(11)}
            onChange={(time) => onTime("startsAt", time)}
            accessibilityLabel={copy.dayStart(label)}
          />
        </View>
        <Text style={styles.source}>–</Text>
        <View style={styles.timeField}>
          <DateTimeField
            mode="time"
            value={day.endsAt.slice(11)}
            onChange={(time) => onTime("endsAt", time)}
            accessibilityLabel={copy.dayEnd(label)}
          />
        </View>
        {canRemove && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.removeDay(label)}
            onPress={onRemove}
            hitSlop={8}
          >
            <Ionicons name="close-circle-outline" size={22} color={GREEN} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

// The days the courts are available: each day's hours, add and remove.
function DaysEditor({
  days,
  setDays,
}: {
  days: ScheduleDay[];
  setDays: (days: ScheduleDay[]) => void;
}) {
  return (
    <>
      {days.map((day, index) => (
        <DayRow
          key={dateOf(day.startsAt)}
          day={day}
          canRemove={days.length > 1}
          onTime={(edge, time) => setDays(setDayTime(days, index, edge, time))}
          onRemove={() => setDays(removeDay(days, index))}
        />
      ))}
      {days.length > 0 && days.length < MAX_DAYS && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.addDay}
          onPress={() => setDays(addDay(days))}
          style={[styles.row, styles.rowDivided]}
        >
          <Text style={formStyles.link}>+ {copy.addDay}</Text>
        </Pressable>
      )}
    </>
  );
}

// Pools, bracket and courts from the other tabs and the tournament; the days
// start from the tournament's dates, and the organizer sets their hours.
function ScopeCard({
  schedule,
  division,
  setDays,
}: {
  schedule: Schedule;
  division: DivisionSummary;
  setDays: (days: ScheduleDay[]) => void;
}) {
  const { playoff } = division;
  return (
    <View style={formStyles.card}>
      <Text style={formStyles.eyebrow}>{copy.whatWillBeScheduled}</Text>
      <View>
        <Row
          first
          label={copy.poolPlay(division.pools.map((pool) => pool.teamCount))}
          value={copy.matches(division.poolMatches)}
        />
        {playoff && (
          <Row
            label={copy.bracket(playoff.name, playoff.teamCount, playoff.thirdPlaceGame)}
            value={copy.matches(division.playoffMatches)}
          />
        )}
        <Row label={copy.courts} value={String(schedule.courts ?? copy.noCourts)} />
        <DaysEditor days={schedule.options.days} setDays={setDays} />
      </View>
      <Text style={styles.source}>{copy.from}</Text>
    </View>
  );
}

function OptionsCard({
  options,
  setOptions,
}: {
  options: ScheduleOptions;
  setOptions: (options: ScheduleOptions) => void;
}) {
  const max = options.maxMatchesPerDay;
  return (
    <View style={formStyles.card}>
      <Text style={formStyles.eyebrow}>{copy.options}</Text>
      <View style={styles.row}>
        <View style={styles.optionText}>
          <Text style={styles.optionTitle}>{copy.teamReferees}</Text>
          <Text style={styles.optionDetail}>{copy.teamRefereesDetail}</Text>
        </View>
        <Switch
          accessibilityLabel={copy.teamReferees}
          value={options.teamReferees}
          onValueChange={(teamReferees) => setOptions({ ...options, teamReferees })}
          trackColor={{ true: GREEN }}
        />
      </View>
      <View style={[styles.row, styles.rowDivided]}>
        <Text style={styles.optionTitle}>{copy.maxPerDay}</Text>
        <Stepper
          value={max}
          text={String(max ?? "–")}
          min={MAX_MATCHES_PER_DAY.min}
          max={MAX_MATCHES_PER_DAY.max}
          onChange={(maxMatchesPerDay) => setOptions({ ...options, maxMatchesPerDay })}
          lessLabel={copy.fewer}
          moreLabel={copy.more}
        />
      </View>
    </View>
  );
}

// The tournament's schedule, and Generate. Options start from the saved ones.
function useSchedule(id: string, saved: SavedNotice, onGenerated: () => void) {
  const { user } = useSession();
  const { loaded, setLoaded, retry } = useLoadPage(id, getSchedule);
  // The organizer's changes; until then, the saved options (or the defaults).
  const [edited, setOptions] = useState<ScheduleOptions | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const options = edited ?? (loaded.kind === "ready" ? loaded.page.options : null);

  const generate = async () => {
    if (!user || !options) return;
    setGenerating(true);
    setError(null);
    try {
      setLoaded({ kind: "ready", page: await generateSchedule(user, id, options) });
      // Generate sits at the bottom: bring the new grid into view.
      onGenerated();
      saved.show(copy.generated);
    } catch (failure) {
      // The options stay as they were, so nothing has to be picked again.
      setError(apiErrorMessage(failure));
    } finally {
      setGenerating(false);
    }
  };
  // A change saved by the edit sheet: the server's new schedule.
  const replace = (schedule: Schedule) => {
    setLoaded({ kind: "ready", page: schedule });
    saved.show(copy.moved);
  };
  return { loaded, retry, options, setOptions, generate, generating, error, replace };
}

// Under the tabs, so the organizer can still switch tab while it loads.
function Loading({
  header,
  failed,
  retry,
}: {
  header: ReactNode;
  failed: string | null;
  retry: () => void;
}) {
  return (
    <SafeAreaView edges={["top"]} style={pageStyles.screen}>
      <ScrollView contentContainerStyle={pageStyles.content}>
        {header}
        <View style={pageStyles.center} accessibilityLiveRegion="polite">
          {failed ? (
            <>
              <Text style={pageStyles.status}>{failed}</Text>
              <BarButton label={tournamentCopy.gameSetup.retry} kind="secondary" onPress={retry} />
            </>
          ) : (
            <>
              <ActivityIndicator color={GREEN} />
              <Text style={pageStyles.status}>{copy.loading}</Text>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// Generate sits at the bottom: after it, scroll up to the new grid, once it's
// drawn (or iOS keeps the old position).
function useScrollToTop() {
  const scroll = useRef<ScrollView>(null);
  const toTop = () =>
    requestAnimationFrame(() => scroll.current?.scrollTo({ y: 0, animated: true }));
  return { scroll, toTop };
}

// Why Generate is off, if it is.
const blockerOf = (division: DivisionSummary, options: ScheduleOptions) => {
  if (!division.ready)
    return division.notReadyReason === "CROSS_POOL" ? copy.crossPoolNotReady : copy.notReady;
  const dayProblem = daysProblem(options.days);
  return dayProblem ? copy[dayProblem] : null;
};

function GenerateBar({
  proposed,
  generate,
  generating,
  blocker,
}: {
  proposed: boolean;
  generate: () => Promise<void>;
  generating: boolean;
  blocker: string | null;
}) {
  return (
    <SafeAreaView edges={["bottom"]} style={formStyles.bar}>
      <BarButton
        label={proposed ? copy.generateAgain : copy.generate}
        icon="sparkles"
        onPress={() => void generate()}
        busy={generating}
        disabled={!!blocker}
      />
    </SafeAreaView>
  );
}

type Props = {
  id: string;
  divisionId: string;
  // The screen's header with this detail line under the division.
  header: (detail: string) => ReactNode;
  saved: SavedNotice;
};

// The Schedule tab (RALLY-83): what will be scheduled, the two options and
// Generate; then the proposed schedule, one day at a time. Players can't see
// it: editing (RALLY-216) and publishing (RALLY-217) come next.
export function ScheduleTab({ id, divisionId, header, saved }: Props) {
  const { scroll, toTop } = useScrollToTop();
  const { loaded, retry, options, setOptions, generate, generating, error, replace } = useSchedule(
    id,
    saved,
    toTop,
  );
  if (loaded.kind !== "ready" || !options)
    return (
      <Loading
        header={header(copy.nothingYet)}
        failed={loaded.kind === "failed" ? loaded.message : null}
        retry={retry}
      />
    );
  const schedule = loaded.page;
  const division = schedule.divisions.find((d) => d.id === divisionId)!;
  const proposed = !!schedule.schedule && division.ready;
  const blocker = blockerOf(division, options);
  return (
    <SafeAreaView edges={["top"]} style={pageStyles.screen}>
      <ScrollView ref={scroll} contentContainerStyle={pageStyles.content}>
        {header(proposed ? copy.draft : copy.nothingYet)}
        {proposed && (
          <Proposed id={id} schedule={schedule} division={division} onChanged={replace} />
        )}
        <ScopeCard
          schedule={{ ...schedule, options }}
          division={division}
          setDays={(days) => setOptions({ ...options, days })}
        />
        <OptionsCard options={options} setOptions={setOptions} />
        {blocker && <Text style={formStyles.note}>{blocker}</Text>}
      </ScrollView>
      <ErrorLine error={error} />
      <GenerateBar
        proposed={proposed}
        generate={generate}
        generating={generating}
        blocker={blocker}
      />
      {saved.notice}
    </SafeAreaView>
  );
}
