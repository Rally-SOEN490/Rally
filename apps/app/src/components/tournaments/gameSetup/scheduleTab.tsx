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
  clock,
  dateOf,
  daysProblem,
  generateSchedule,
  getSchedule,
  mostMatchesInADay,
  removeDay,
  setDayTime,
  span,
  type DivisionSummary,
  type Schedule,
  type ScheduleDay,
  type ScheduleOptions,
  type ScheduledMatch,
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
import { DayPicker, Legend, ScheduleGrid, dayTitle } from "./scheduleGrid";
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

// "Sat Nov 15" from a day's start.
const dayLabel = (time: string) => dayTitle(dateOf(time)).replace(",", "");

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

// "No problems · Max 3 matches a day ✓", or the first problem.
function ProblemsLine({ schedule, mine }: { schedule: Schedule; mine: ScheduledMatch[] }) {
  const draft = schedule.schedule!;
  const keys = new Set(mine.map((match) => match.key));
  const problems = draft.problems.filter((problem) => problem.matchKeys.some((k) => keys.has(k)));
  const max = schedule.options.maxMatchesPerDay;
  const warn = draft.outOfDate || problems.length > 0;
  const text = draft.outOfDate
    ? copy.outOfDate
    : problems.length > 0
      ? `${copy.problems(problems.length)} · ${problems[0].message}`
      : [copy.noProblems, max !== null && mostMatchesInADay(mine) <= max && copy.maxPerDayOk(max)]
          .filter(Boolean)
          .join(" · ");
  return (
    <View style={[styles.problems, warn && styles.problemsWarn]} accessibilityLiveRegion="polite">
      <Text style={[styles.problemsText, warn && styles.problemsTextWarn]}>{text}</Text>
    </View>
  );
}

// The grid of the day picked, with its day chips and legend.
function Proposed({ schedule, division }: { schedule: Schedule; division: DivisionSummary }) {
  const mine = schedule.schedule!.matches.filter((match) => match.divisionId === division.id);
  const dates = [
    ...new Set(mine.flatMap((match) => (match.startsAt ? [dateOf(match.startsAt)] : []))),
  ].sort((a, b) => a.localeCompare(b));
  const [date, setDate] = useState(dates[0] ?? "");
  const shown = dates.includes(date) ? date : (dates[0] ?? "");
  return (
    <>
      {shown !== "" && (
        <>
          <DayPicker dates={dates} selected={shown} onSelect={setDate} />
          <ScheduleGrid schedule={schedule} division={division} date={shown} />
          <Legend division={division} />
        </>
      )}
      <ProblemsLine schedule={schedule} mine={mine} />
      <FitCard matches={mine} />
    </>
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
  return { loaded, retry, options, setOptions, generate, generating, error };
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

// Why Generate is off, if it is.
const blockerOf = (division: DivisionSummary, options: ScheduleOptions) => {
  if (!division.ready)
    return division.notReadyReason === "CROSS_POOL" ? copy.crossPoolNotReady : copy.notReady;
  const dayProblem = daysProblem(options.days);
  return dayProblem ? copy[dayProblem] : null;
};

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
  const scroll = useRef<ScrollView>(null);
  const { loaded, retry, options, setOptions, generate, generating, error } = useSchedule(
    id,
    saved,
    // After the grid is drawn, or iOS keeps the old position.
    () => requestAnimationFrame(() => scroll.current?.scrollTo({ y: 0, animated: true })),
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
        {proposed && <Proposed schedule={schedule} division={division} />}
        <ScopeCard
          schedule={{ ...schedule, options }}
          division={division}
          setDays={(days) => setOptions({ ...options, days })}
        />
        <OptionsCard options={options} setOptions={setOptions} />
        {blocker && <Text style={formStyles.note}>{blocker}</Text>}
      </ScrollView>
      <ErrorLine error={error} />
      <SafeAreaView edges={["bottom"]} style={formStyles.bar}>
        <BarButton
          label={proposed ? copy.generateAgain : copy.generate}
          icon="sparkles"
          onPress={() => void generate()}
          busy={generating}
          disabled={!!blocker}
        />
      </SafeAreaView>
      {saved.notice}
    </SafeAreaView>
  );
}
