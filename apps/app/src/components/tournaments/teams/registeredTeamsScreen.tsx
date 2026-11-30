// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { tournamentPaths } from "@/lib/organizer-tournaments";
import {
  emptySpotsIn,
  getRegisteredTeams,
  type RegisteredTeam,
  type TeamList,
  type TeamListDivision,
} from "@/lib/tournaments";
import { tournamentCopy } from "@/translations/tournaments.en";
import { GREEN } from "../styles";
import { pageStyles } from "../page/pageStyles";
import { BackButton, LoadStatus, useLoaded } from "./loading";
import { teamStyles } from "./teamStyles";

const copy = tournamentCopy.teamList;

// "Paid" or "Unpaid", only for the organizer: the API leaves `paid` out for anyone else.
function PaidBadge({ paid }: { paid: boolean }) {
  return (
    <View style={[teamStyles.badge, paid ? teamStyles.paidBadge : teamStyles.unpaidBadge]}>
      <Text style={[teamStyles.badgeText, paid ? teamStyles.paidText : teamStyles.unpaidText]}>
        {paid ? copy.paid : copy.unpaid}
      </Text>
    </View>
  );
}

// A numbered team card with its players as chips, the captain first. Opens the
// team's page (RALLY-46).
function TeamCard({
  tournamentId,
  team,
  number,
}: {
  tournamentId: string;
  team: RegisteredTeam;
  number: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={copy.openTeam(team.name)}
      onPress={() => router.push(tournamentPaths.team(tournamentId, team.id))}
      style={({ pressed }) => [teamStyles.card, pressed && pageStyles.pressed]}
    >
      <View style={teamStyles.teamHeader}>
        <View style={teamStyles.number}>
          <Text style={teamStyles.numberText}>{number}</Text>
        </View>
        <Text style={teamStyles.teamName}>{team.name}</Text>
        {team.paid !== undefined && <PaidBadge paid={team.paid} />}
        <Text style={teamStyles.playerCount}>{copy.players(team.players.length)}</Text>
      </View>
      <View style={teamStyles.chips}>
        {team.players.map((player) => (
          <View
            key={player.id}
            style={[teamStyles.chip, player.isCaptain && teamStyles.captainChip]}
            accessible
            accessibilityLabel={player.isCaptain ? copy.captain(player.displayName) : undefined}
          >
            {player.isCaptain && <Ionicons name="shield-checkmark" size={13} color={GREEN} />}
            <Text style={teamStyles.chipText}>{player.displayName}</Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

function EmptySpot({ number }: { number: number }) {
  return (
    <View style={teamStyles.emptyCard}>
      <View style={[teamStyles.number, teamStyles.emptyNumber]}>
        <Text style={[teamStyles.numberText, teamStyles.emptyNumberText]}>{number}</Text>
      </View>
      <Text style={teamStyles.emptyText}>{copy.empty}</Text>
    </View>
  );
}

// One division: its teams in sign-up order, then an "Empty spot" per open spot.
// With several divisions, each gets a header with its own count.
function DivisionTeams({
  tournamentId,
  division,
  showHeader,
}: {
  tournamentId: string;
  division: TeamListDivision;
  showHeader: boolean;
}) {
  const empty = emptySpotsIn(division);
  return (
    <View style={{ gap: 10 }}>
      {showHeader && (
        <Text style={teamStyles.label} accessibilityRole="header">
          {`${division.name.toLocaleUpperCase()} · ${copy.divisionCount(division.teams.length, division.maxTeams)}`}
        </Text>
      )}
      {division.teams.map((team, index) => (
        <TeamCard key={team.id} tournamentId={tournamentId} team={team} number={index + 1} />
      ))}
      {Array.from({ length: empty }, (_, index) => (
        <EmptySpot key={`empty-${index}`} number={division.teams.length + index + 1} />
      ))}
    </View>
  );
}

function TeamListContent({ id, list }: { id: string; list: TeamList }) {
  const registered = list.divisions.reduce((sum, division) => sum + division.teams.length, 0);
  const max = list.divisions.reduce((sum, division) => sum + division.maxTeams, 0);
  return (
    <ScrollView contentContainerStyle={pageStyles.content}>
      <BackButton label={copy.back} fallback={tournamentPaths.page(id)} />
      <Text style={pageStyles.title} accessibilityRole="header">
        {list.divisions.length === 0 ? copy.title : copy.titleWithCount(registered, max)}
      </Text>
      <Text style={teamStyles.subtitle}>{copy.subtitle(list.tournamentName)}</Text>
      {list.divisions.length === 0 ? (
        <Text style={pageStyles.status}>{copy.noDivisions}</Text>
      ) : (
        list.divisions.map((division) => (
          <DivisionTeams
            key={division.id}
            tournamentId={id}
            division={division}
            showHeader={list.divisions.length > 1}
          />
        ))
      )}
    </ScrollView>
  );
}

// A tournament's registered teams and their players (RALLY-53), from the Figma
// "Registered teams (10/15)" frame. Opened from the organizer's "Registered
// teams" button on the tournament page.
export function RegisteredTeamsScreen({ id }: { id: string }) {
  const { loaded, retry } = useLoaded((user) => getRegisteredTeams(user, id), id);
  if (loaded.kind !== "ready")
    return (
      <LoadStatus
        loaded={loaded}
        retry={retry}
        back={{ label: copy.back, fallback: tournamentPaths.page(id) }}
        copy={copy}
      />
    );
  return (
    <SafeAreaView edges={["top"]} style={pageStyles.screen}>
      <TeamListContent id={id} list={loaded.data} />
    </SafeAreaView>
  );
}
