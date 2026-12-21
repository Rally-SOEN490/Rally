// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  mostMatchesInADay,
  problemWords,
  sortProblems,
  type Schedule,
  type ScheduledMatch,
  type ScheduleProblem,
} from "@/lib/schedule";
import { scheduleCopy } from "@/translations/schedule.en";
import { WARN } from "./formStyles";
import { scheduleStyles as styles } from "./scheduleStyles";

const copy = scheduleCopy;
const RED = "#b3261e";

// A problem in words, with the team's name and the other match (RALLY-216).
export const problemMessage = (problem: ScheduleProblem, schedule: Schedule, focus?: string) => {
  const names = new Map(schedule.teams.map((team) => [team.id, team.name]));
  const words = problemWords(
    problem,
    schedule.schedule?.matches ?? [],
    names,
    schedule.options.maxMatchesPerDay,
    focus,
  );
  return (copy.problemText[problem.code] as (words: object) => string)(words);
};

// Errors in red, then warnings in amber, each in words.
export function ProblemList({
  problems,
  schedule,
  focus,
}: {
  problems: ScheduleProblem[];
  schedule: Schedule;
  focus?: string;
}) {
  return (
    <View style={styles.problemList}>
      {sortProblems(problems).map((problem, index) => {
        const error = problem.severity === "ERROR";
        return (
          <View
            key={`${problem.code}-${problem.matchKeys.join()}-${index}`}
            style={styles.problemRow}
          >
            <Ionicons
              name={error ? "alert-circle" : "warning"}
              size={18}
              color={error ? RED : WARN}
              accessibilityLabel={error ? copy.error : copy.warning}
            />
            <Text style={[styles.problemText, { color: error ? RED : WARN }]}>
              {problemMessage(problem, schedule, focus)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

// Under the grid: "No problems · Max 3 matches a day ✓", or how many problems
// there are, which opens their list.
export function ProblemsPanel({ schedule, mine }: { schedule: Schedule; mine: ScheduledMatch[] }) {
  const [open, setOpen] = useState(false);
  const draft = schedule.schedule!;
  const keys = new Set(mine.map((match) => match.key));
  const problems = draft.problems.filter((p) => p.matchKeys.some((key) => keys.has(key)));
  const max = schedule.options.maxMatchesPerDay;
  const warn = draft.outOfDate || problems.length > 0;
  const summary = draft.outOfDate
    ? copy.outOfDate
    : problems.length > 0
      ? copy.problemsTitle(problems.length)
      : [copy.noProblems, max !== null && mostMatchesInADay(mine) <= max && copy.maxPerDayOk(max)]
          .filter(Boolean)
          .join(" · ");
  return (
    <View style={[styles.problems, warn && styles.problemsWarn]} accessibilityLiveRegion="polite">
      <Pressable
        accessibilityRole={problems.length > 0 ? "button" : undefined}
        accessibilityLabel={summary}
        accessibilityState={problems.length > 0 ? { expanded: open } : undefined}
        disabled={problems.length === 0}
        onPress={() => setOpen(!open)}
        style={styles.problemsHead}
      >
        <Text style={[styles.problemsText, warn && styles.problemsTextWarn, { flex: 1 }]}>
          {summary}
        </Text>
        {problems.length > 0 && (
          <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={WARN} />
        )}
      </Pressable>
      {open && (
        <>
          <ProblemList problems={problems} schedule={schedule} />
          <Text style={styles.problemHint}>{copy.errorsBlockPublishing}</Text>
        </>
      )}
    </View>
  );
}
