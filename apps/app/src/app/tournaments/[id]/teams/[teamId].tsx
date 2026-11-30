// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { useLocalSearchParams } from "expo-router";
import { TeamPageScreen } from "@/components/tournaments/teams/teamPageScreen";

// A team's page (RALLY-46), with its captain's join requests (RALLY-38).
export default function TeamPage() {
  const { id, teamId } = useLocalSearchParams<{ id: string; teamId: string }>();
  return <TeamPageScreen id={id} teamId={teamId} />;
}
