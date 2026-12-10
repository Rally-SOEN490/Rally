// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Redirect, useLocalSearchParams } from "expo-router";
import { PlayerProfileScreen } from "@/components/players/playerProfileScreen";
import { useSession } from "@/lib/session";

// Another player's profile. Your own goes to the You tab, where you can edit it.
export default function PlayerProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { account } = useSession();
  if (account && id.toLowerCase() === account.id.toLowerCase()) return <Redirect href="/profile" />;
  return <PlayerProfileScreen id={id} />;
}
