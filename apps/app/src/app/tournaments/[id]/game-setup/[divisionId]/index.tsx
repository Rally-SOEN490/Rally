// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { useLocalSearchParams } from "expo-router";
import { GameSetupScreen } from "@/components/tournaments/gameSetup/gameSetupScreen";

// Game set up for one division: its pools, playoffs and schedule. `?tab=playoffs`
// opens it on Playoffs, as when coming back from a round's format.
export default function DivisionGameSetup() {
  const { id, divisionId, tab } = useLocalSearchParams<{
    id: string;
    divisionId: string;
    tab?: string;
  }>();
  return (
    <GameSetupScreen
      id={id}
      divisionId={divisionId}
      initialTab={tab === "playoffs" ? "playoffs" : "pools"}
    />
  );
}
