// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Text, View } from "react-native";
import { initials } from "@/lib/tournaments";
import { teamStyles } from "./teamStyles";

// A player's initials in a circle. The viewer's own is dark green.
export function Avatar({ name, isMe = false }: { name: string; isMe?: boolean }) {
  return (
    <View
      style={[teamStyles.avatar, isMe && teamStyles.avatarMe]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <Text style={[teamStyles.avatarText, isMe && teamStyles.avatarMeText]}>{initials(name)}</Text>
    </View>
  );
}
