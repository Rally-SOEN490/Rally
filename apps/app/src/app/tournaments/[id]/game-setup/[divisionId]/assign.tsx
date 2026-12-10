// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { useLocalSearchParams } from "expo-router";
import { AssignTeamsScreen } from "@/components/tournaments/gameSetup/assignTeamsScreen";

// Assign teams: puts a division's teams in its pools and orders their seeds.
export default function AssignTeams() {
  const { id, divisionId } = useLocalSearchParams<{ id: string; divisionId: string }>();
  return <AssignTeamsScreen id={id} divisionId={divisionId} />;
}
