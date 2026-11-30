// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { tournamentPaths } from "@/lib/organizer-tournaments";
import type { TournamentPage } from "@/lib/tournaments";
import { tournamentCopy } from "@/translations/tournaments.en";
import { GREEN, MUTED } from "../styles";
import { pageStyles } from "./pageStyles";

const copy = tournamentCopy.page;

// The viewer's join requests in this tournament (RALLY-38): waiting, or
// declined. Each opens the team's page. Gone once they are on a team.
export function MyRequestsCard({ page }: { page: TournamentPage }) {
  if (page.myTeam || page.myJoinRequests.length === 0) return null;
  return (
    <View style={{ gap: 10 }}>
      <Text style={pageStyles.sectionTitle} accessibilityRole="header">
        {copy.myRequests}
      </Text>
      <View style={pageStyles.card}>
        {page.myJoinRequests.map((request, index) => {
          const waiting = request.status === "PENDING";
          return (
            <Pressable
              key={request.id}
              accessibilityRole="button"
              accessibilityHint={copy.openRequest(request.teamName)}
              onPress={() => router.push(tournamentPaths.team(page.id, request.teamId))}
              style={[pageStyles.infoRow, index > 0 && pageStyles.divided]}
            >
              <Ionicons
                name={waiting ? "time-outline" : "close-circle-outline"}
                size={22}
                color={waiting ? GREEN : MUTED}
              />
              <Text style={[pageStyles.rowTitle, { flex: 1 }]}>
                {waiting
                  ? copy.requestWaiting(request.teamName)
                  : copy.requestDeclined(request.teamName)}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={MUTED} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
