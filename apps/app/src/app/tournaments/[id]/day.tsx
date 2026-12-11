// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { useLocalSearchParams } from "expo-router";
import { TournamentDayScreen } from "@/components/tournaments/day/tournamentDayScreen";

export default function TournamentDayRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TournamentDayScreen id={id} />;
}
