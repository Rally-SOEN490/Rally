// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { useLocalSearchParams } from "expo-router";
import { JoinTeamScreen } from "@/components/tournaments/teams/joinTeamScreen";

// "Join a team" in a tournament (RALLY-38).
export default function JoinTeam() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <JoinTeamScreen id={id} />;
}
