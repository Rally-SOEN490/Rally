// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "@/constants/rallyTheme";
import { tournamentCopy } from "@/translations/tournaments.en";
import { SheetFrame } from "./sheetFrame";
import { SheetHeader, sheet } from "./signUpSheet";
import { pageStyles } from "./pageStyles";

const copy = tournamentCopy.signUpChoice;

function Option({
  icon,
  title,
  detail,
  onPress,
}: {
  icon: "people" | "person-add";
  title: string;
  detail: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={detail}
      onPress={onPress}
      style={({ pressed }) => [choice.option, pressed && pageStyles.pressed]}
    >
      <View style={choice.iconTile}>
        <Ionicons name={icon} size={22} color={colors.forest} />
      </View>
      <View style={pageStyles.rowText}>
        <Text style={choice.title}>{title}</Text>
        <Text style={pageStyles.rowDetail}>{detail}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

// The "Sign up" sheet from the Figma mock-ups (S1): create a team and be its
// captain, or ask to join one (RALLY-38).
export function SignUpChoiceSheet({
  onClose,
  onCreate,
  onJoin,
}: {
  onClose: () => void;
  onCreate: () => void;
  onJoin: () => void;
}) {
  return (
    <SheetFrame testID="sign up choice sheet" onClose={onClose}>
      <SheetHeader title={copy.title} onClose={onClose} />
      <View style={sheet.content}>
        <Option icon="people" title={copy.create} detail={copy.createDetail} onPress={onCreate} />
        <Option icon="person-add" title={copy.join} detail={copy.joinDetail} onPress={onJoin} />
        <View style={sheet.note}>
          <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
          <Text style={sheet.noteText}>{copy.note}</Text>
        </View>
      </View>
    </SheetFrame>
  );
}

const choice = StyleSheet.create({
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  iconTile: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#e8efd9",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 16, fontWeight: "700", color: colors.textPrimary },
});
