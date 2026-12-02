// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { useLocalSearchParams } from "expo-router";
import { TournamentPageScreen } from "@/components/tournaments/page/tournamentPageScreen";

// A tournament's page, for players and its organizer. `?create=1` opens
// "Create a team" (from "None fit? Create a team" on Join a team).
export default function TournamentPage() {
  const { id, create } = useLocalSearchParams<{ id: string; create?: string }>();
  return <TournamentPageScreen id={id} startCreating={create === "1"} />;
}
