// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { tournamentPaths } from "@/lib/organizer-tournaments";
import { playerProfilePath } from "@/lib/player-profile";
import { useSession } from "@/lib/session";
import {
  emptySpotsIn,
  getRegisteredTeams,
  type RegisteredTeam,
  type TeamList,
  type TeamListDivision,
} from "@/lib/tournaments";
import { playerProfileCopy as profileCopy } from "@/translations/player-profile.en";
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

// A numbered team card with its players as chips, the captain first. Its
// header opens the team's page (RALLY-46); a player's chip opens their profile.
function TeamCard({
  tournamentId,
  team,
  number,
}: {
  tournamentId: string;
  team: RegisteredTeam;
  number: number;
}) {
  const { account } = useSession();
  return (
    <View style={teamStyles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={copy.openTeam(team.name)}
        onPress={() => router.push(tournamentPaths.team(tournamentId, team.id))}
        hitSlop={{ top: 14, left: 14, right: 14, bottom: 5 }}
        style={({ pressed }) => [teamStyles.teamHeader, pressed && pageStyles.pressed]}
      >
        <View style={teamStyles.number}>
          <Text style={teamStyles.numberText}>{number}</Text>
        </View>
        <Text style={teamStyles.teamName}>{team.name}</Text>
        {team.paid !== undefined && <PaidBadge paid={team.paid} />}
        <Text style={teamStyles.playerCount}>{copy.players(team.players.length)}</Text>
      </Pressable>
      <View style={teamStyles.chips}>
        {team.players.map((player) => (
          <Pressable
            key={player.id}
            accessibilityRole="link"
            accessibilityLabel={player.isCaptain ? copy.captain(player.displayName) : undefined}
            accessibilityHint={profileCopy.openProfile(player.displayName)}
            onPress={() => router.push(playerProfilePath(player.id, account?.id))}
            style={({ pressed }) => [
              teamStyles.chip,
              player.isCaptain && teamStyles.captainChip,
              pressed && pageStyles.pressed,
            ]}
          >
            {player.isCaptain && <Ionicons name="shield-checkmark" size={13} color={GREEN} />}
            <Text style={teamStyles.chipText}>{player.displayName}</Text>
          </Pressable>
        ))}
      </View>
    </View>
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
