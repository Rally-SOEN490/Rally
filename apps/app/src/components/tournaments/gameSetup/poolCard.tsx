// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  GAME_SETUP_LIMITS,
  POOL_FORMATS,
  type DraftPool,
  type PoolFormat,
  type PoolProblem,
  type SetupPool,
} from "@/lib/game-setup";
import { tournamentCopy } from "@/translations/tournaments.en";
import { Stepper } from "../setupFields";
import { MUTED, styles as setupStyles } from "../styles";
import { formStyles as styles } from "./formStyles";
import { MatchFormatFields } from "./parts";

const copy = tournamentCopy.gameSetup.pools;
const fieldCopy = tournamentCopy.gameSetup.matchFormat;

type Props = {
  pool: DraftPool;
  format: PoolFormat;
  expanded: boolean;
  canDelete: boolean;
  // Cross-pool needs 2 or more pools.
  canCrossPool: boolean;
  registeredTeams: number;
  nameProblem?: PoolProblem;
  onToggle: () => void;
  onDelete: () => void;
  onChange: (changes: Partial<SetupPool>) => void;
  onFormat: (format: PoolFormat) => void;
};

// "Normal · 6 teams · 2 sets to 25, cap 27"
const summaryOf = ({ pool, format }: Pick<Props, "pool" | "format">) =>
  copy.summary(
    copy.formats[format],
    pool.teamCount,
    pool.matchFormat.setsPerMatch,
    pool.matchFormat.pointsToWin,
    pool.matchFormat.pointCap,
  );

function NameError({ problem }: { problem?: PoolProblem }) {
  return problem ? <Text style={styles.fieldError}>{copy.problems[problem]}</Text> : null;
}

function CollapsedPool({ pool, format, nameProblem, onToggle }: Props) {
  const summary = summaryOf({ pool, format });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: false }}
      accessibilityLabel={`${pool.name}, ${summary}`}
      onPress={onToggle}
      style={styles.collapsed}
    >
      <View style={styles.collapsedText}>
        <Text style={styles.eyebrow}>{copy.label(pool.name)}</Text>
        <Text style={styles.summary}>{summary}</Text>
        <NameError problem={nameProblem} />
      </View>
      <Ionicons name="chevron-down" size={22} color={MUTED} />
    </Pressable>
  );
}

// The pool's name in caps (tap to collapse) and its trash button.
function CardHeader({ pool, canDelete, onToggle, onDelete }: Props) {
  return (
    <View style={styles.cardHeader}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: true }}
        accessibilityLabel={pool.name}
        onPress={onToggle}
        style={styles.eyebrowButton}
      >
        <Text style={styles.eyebrow}>{copy.label(pool.name)}</Text>
        <Ionicons name="chevron-up" size={18} color="#1e5a40" />
      </Pressable>
      {canDelete && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.deletePool(pool.name)}
          onPress={onDelete}
          style={styles.iconButton}
        >
          <Ionicons name="trash-outline" size={20} color="#7c8781" />
        </Pressable>
      )}
    </View>
  );
}

function NameAndTeams({ pool, registeredTeams, nameProblem, onChange }: Props) {
  return (
    <>
      <View style={styles.capRow}>
        <View style={styles.field}>
          <Text style={styles.label}>{copy.poolName}</Text>
          <TextInput
            accessibilityLabel={copy.poolName}
            value={pool.name}
            maxLength={GAME_SETUP_LIMITS.poolNameMaxLength}
            onChangeText={(name) => onChange({ name })}
            style={setupStyles.input}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>{copy.teams}</Text>
          <Stepper
            value={pool.teamCount}
            text={String(pool.teamCount)}
            min={GAME_SETUP_LIMITS.minTeams}
            max={registeredTeams}
            onChange={(teamCount) => onChange({ teamCount })}
            lessLabel={fieldCopy.decrease(copy.teams)}
            moreLabel={fieldCopy.increase(copy.teams)}
          />
        </View>
      </View>
      <NameError problem={nameProblem} />
    </>
  );
}

// Normal or Cross-pool. It is the division's: changing it changes every pool.
function FormatChoice({ format, canCrossPool, onFormat }: Props) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{copy.poolFormat}</Text>
      <View style={setupStyles.segmented} accessibilityRole="radiogroup">
        {POOL_FORMATS.map((option) => {
          const on = option === format;
          const disabled = option === "CROSS_POOL" && !canCrossPool;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled }}
              disabled={disabled}
              onPress={() => !on && onFormat(option)}
              style={[
                setupStyles.segment,
                on && setupStyles.segmentOn,
                disabled && setupStyles.disabled,
              ]}
            >
              <Text style={[setupStyles.segmentText, on && setupStyles.segmentTextOn]}>
                {copy.formats[option]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// One pool of the Pools tab. Collapsed, it shows its name and a summary;
// expanded, its fields. Only one is expanded at a time.
export function PoolCard(props: Props) {
  if (!props.expanded) return <CollapsedPool {...props} />;
  return (
    <View style={styles.card}>
      <CardHeader {...props} />
      <NameAndTeams {...props} />
      <FormatChoice {...props} />
      <View style={styles.matchFormat}>
        <MatchFormatFields
          format={props.pool.matchFormat}
          onChange={(matchFormat) => props.onChange({ matchFormat })}
        />
      </View>
    </View>
  );
}
