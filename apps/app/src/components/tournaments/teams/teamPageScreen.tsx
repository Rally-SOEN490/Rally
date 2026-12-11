// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { tournamentPaths } from "@/lib/organizer-tournaments";
import { playerProfilePath } from "@/lib/player-profile";
import { useSession } from "@/lib/session";
import { getTeamPage, type TeamPage, type TeamPlayer } from "@/lib/tournaments";
import { playerProfileCopy as profileCopy } from "@/translations/player-profile.en";
import { tournamentCopy } from "@/translations/tournaments.en";
import { GREEN, MUTED } from "../styles";
import { pageStyles } from "../page/pageStyles";
import { AskToJoinSheet } from "./askToJoinSheet";
import { Avatar } from "./avatar";
import { OpenSwitchCard, RequestsCard } from "./captainCards";
import { BackButton, LoadStatus, useLoaded } from "./loading";
import { LeaveSection, useRemovePlayer } from "./rosterActions";
import { teamStyles } from "./teamStyles";

const copy = tournamentCopy.teamPage;

// "3 players · You're the captain"
const summary = (team: TeamPage) => {
  const count = copy.players(team.players.length);
  if (team.viewer.isCaptain) return `${count} · ${copy.youreCaptain}`;
  if (team.viewer.isMember) return `${count} · ${copy.youreOnIt}`;
  return count;
};

function PaymentStatus({ team }: { team: TeamPage }) {
  if (!team.viewer.isMember || team.paid === undefined) return null;
  return (
    <View style={[teamStyles.badge, team.paid ? teamStyles.paidBadge : teamStyles.unpaidBadge]}>
      {team.paid && <Ionicons name="checkmark" size={13} color="#2f7d46" />}
      <Text style={[teamStyles.badgeText, team.paid ? teamStyles.paidText : teamStyles.unpaidText]}>
        {team.paid ? copy.paid : copy.unpaid}
      </Text>
    </View>
  );
}

function TeamSummary({ team }: { team: TeamPage }) {
  return (
    <View testID="member-payment-summary" style={teamStyles.paymentStatusRow}>
      <Text style={[teamStyles.subtitle, teamStyles.paymentSummaryText]}>{summary(team)}</Text>
      <PaymentStatus team={team} />
    </View>
  );
}

// The captain can remove anyone but themselves until the roster locks.
function RemoveButton({ player, onPress }: { player: TeamPlayer; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={copy.removeLabel(player.displayName)}
      onPress={onPress}
      style={({ pressed }) => [teamStyles.removeButton, pressed && pageStyles.pressed]}
    >
      <Text style={teamStyles.removeText}>{copy.remove}</Text>
    </Pressable>
  );
}

function Roster({
  team,
  myId,
  onRemove,
}: {
  team: TeamPage;
  myId: string | undefined;
  onRemove: (player: TeamPlayer) => void;
}) {
  const canRemove = team.viewer.isCaptain && !team.rostersLocked;
  return (
    <View style={teamStyles.card}>
      <Text style={teamStyles.label} accessibilityRole="header">
        {copy.roster(team.players.length).toLocaleUpperCase()}
      </Text>
      {team.players.map((player, index) => {
        const isMe = player.id === myId;
        // The player opens their profile; the captain's Remove sits beside
        // it, not inside, so screen readers can reach both.
        return (
          <View key={player.id} style={[teamStyles.personRow, index > 0 && teamStyles.divided]}>
            <Pressable
              accessibilityRole="link"
              accessibilityHint={profileCopy.openProfile(player.displayName)}
              onPress={() => router.push(playerProfilePath(player.id, myId))}
              style={({ pressed }) => [teamStyles.requester, pressed && pageStyles.pressed]}
            >
              <Avatar name={player.displayName} isMe={isMe} />
              <Text style={[teamStyles.personName, { flex: 1 }]}>
                {isMe ? copy.you(player.displayName) : player.displayName}
              </Text>
              {player.isCaptain && (
                <View style={teamStyles.tag}>
                  <Text style={teamStyles.tagText}>{copy.captain}</Text>
                </View>
              )}
              <Ionicons name="chevron-forward" size={16} color={MUTED} />
            </Pressable>
            {canRemove && !player.isCaptain && (
              <RemoveButton player={player} onPress={() => onRemove(player)} />
            )}
          </View>
        );
      })}
    </View>
  );
}

// Why someone who isn't on the team can't ask to join it right now.
const cantAskReason = (team: TeamPage) => {
  if (team.viewer.onATeamHere) return copy.onAnotherTeam;
  if (team.signUps !== "OPEN") return copy.signUpsClosed;
  if (!team.openToJoinRequests) return copy.closedToRequests;
  return null;
};

// Docked at the bottom for someone who isn't on the team: Ask to join while
// they can, Requested while the captain hasn't answered, otherwise why not.
function JoinBar({ team, onAsk }: { team: TeamPage; onAsk: () => void }) {
  const { viewer } = team;
  if (viewer.isMember) return null;
  const pending = viewer.request?.status === "PENDING";
  return (
    <SafeAreaView edges={["bottom"]} style={pageStyles.bar}>
      <View style={[pageStyles.barRow, { flexDirection: "column", alignItems: "stretch" }]}>
        {viewer.request?.status === "DECLINED" && (
          <Text style={pageStyles.status}>{copy.declined}</Text>
        )}
        {viewer.canAskToJoin && (
          <Pressable
            accessibilityRole="button"
            onPress={onAsk}
            style={({ pressed }) => [pageStyles.primaryButton, pressed && pageStyles.pressed]}
          >
            <Text style={pageStyles.primaryText}>{copy.askToJoin}</Text>
          </Pressable>
        )}
        {pending && (
          <View
            style={[teamStyles.requested, { alignSelf: "center", height: 40 }]}
            accessibilityLiveRegion="polite"
          >
            <Ionicons name="time-outline" size={16} color={GREEN} />
            <Text style={teamStyles.requestedText}>{copy.requested}</Text>
          </View>
        )}
        {!viewer.canAskToJoin && !pending && cantAskReason(team) && (
          <Text style={pageStyles.barMessage}>{cantAskReason(team)}</Text>
        )}
      </View>
    </SafeAreaView>
  );
}

function TeamContent({
  team,
  onChanged,
  onRefresh,
}: {
  team: TeamPage;
  onChanged: (team: TeamPage) => void;
  onRefresh: () => void;
}) {
  const { account } = useSession();
  const [asking, setAsking] = useState(false);
  const removing = useRemovePlayer(team, onChanged);
  const captain = team.players.find(({ isCaptain }) => isCaptain);
  return (
    <>
      <ScrollView contentContainerStyle={pageStyles.content}>
        <BackButton label={copy.back} fallback={tournamentPaths.page(team.tournament.id)} />
        <Text style={teamStyles.label}>{copy.label(team.tournament.name, team.division.name)}</Text>
        <Text style={[pageStyles.title, { marginTop: -8 }]} accessibilityRole="header">
          {team.name}
        </Text>
        <TeamSummary team={team} />
        {team.viewer.isCaptain && <OpenSwitchCard team={team} onChanged={onChanged} />}
        {team.viewer.isCaptain && <RequestsCard team={team} onAnswered={onRefresh} />}
        <Roster team={team} myId={account?.id} onRemove={removing.ask} />
        <LeaveSection team={team} />
      </ScrollView>
      {removing.dialog}
      <JoinBar team={team} onAsk={() => setAsking(true)} />
      {asking && (
        <AskToJoinSheet
          tournamentId={team.tournament.id}
          team={team}
          divisionName={team.division.name}
          captainName={captain?.displayName ?? ""}
          onClose={() => setAsking(false)}
          onSent={() => {
            setAsking(false);
            onRefresh();
          }}
          onOutdated={onRefresh}
        />
      )}
    </>
  );
}

// A team's page, from the Figma "T1 · Team page" frame: its
// tournament, division and roster. Its captain also turns join requests on or
// off and answers them, and removes players; its players
// can leave; anyone else can ask to join.
export function TeamPageScreen({ id, teamId }: { id: string; teamId: string }) {
  const { loaded, retry, reload, show } = useLoaded(
    (user) => getTeamPage(user, id, teamId),
    `${id}/${teamId}`,
  );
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
      <TeamContent team={loaded.data} onChanged={show} onRefresh={reload} />
    </SafeAreaView>
  );
}
