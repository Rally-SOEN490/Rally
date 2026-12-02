// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { useLocalSearchParams } from "expo-router";
import { RoundFormatScreen } from "@/components/tournaments/gameSetup/roundFormatScreen";

// Edit one playoff round's match format: /rounds/quarterfinal, /rounds/final…
export default function RoundFormat() {
  const { id, divisionId, round, playoff, games } = useLocalSearchParams<{
    id: string;
    divisionId: string;
    round: string;
    playoff?: string;
    games?: string;
  }>();
  return (
    <RoundFormatScreen
      id={id}
      divisionId={divisionId}
      round={round}
      playoff={playoff}
      games={games ? Number(games) : undefined}
    />
  );
}
