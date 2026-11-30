// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { useLocalSearchParams } from "expo-router";
import { RegisteredTeamsScreen } from "@/components/tournaments/teams/registeredTeamsScreen";

// A tournament's registered teams and their players (RALLY-53).
export default function TournamentTeams() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RegisteredTeamsScreen id={id} />;
}
