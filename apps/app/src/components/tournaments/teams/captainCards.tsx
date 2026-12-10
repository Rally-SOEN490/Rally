// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, Switch, Text, View } from "react-native";
import { apiErrorMessage } from "@/lib/api";
import { playerProfilePath } from "@/lib/player-profile";
import { useSession } from "@/lib/session";
import { answerJoinRequest, setTeamOpen, type JoinRequest, type TeamPage } from "@/lib/tournaments";
import { playerProfileCopy as profileCopy } from "@/translations/player-profile.en";
import { tournamentCopy } from "@/translations/tournaments.en";
import { GREEN, LIME } from "../styles";
import { pageStyles } from "../page/pageStyles";
import { Avatar } from "./avatar";
import { teamStyles } from "./teamStyles";

const copy = tournamentCopy.teamPage;

// The captain's "Open to join requests" switch (RALLY-38). Shows the server's
// answer; if the change fails, the switch goes back and says why.
export function OpenSwitchCard({
  team,
  onChanged,
}: {
  team: TeamPage;
  onChanged: (team: TeamPage) => void;
}) {
  const { user } = useSession();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  const change = async (open: boolean) => {
    if (!user) return;
    setSaving(true);
    setError(undefined);
    try {
      onChanged(await setTeamOpen(user, team.tournament.id, team.id, open));
    } catch (failure) {
      setError(apiErrorMessage(failure));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={teamStyles.card}>
      <View style={teamStyles.switchRow}>
        <View style={teamStyles.personText}>
          <Text style={teamStyles.personName}>{copy.openTitle}</Text>
          <Text style={teamStyles.message}>
            {team.openToJoinRequests ? copy.openDetail : copy.closedDetail}
          </Text>
        </View>
        <Switch
          accessibilityLabel={copy.openTitle}
          value={team.openToJoinRequests}
          disabled={saving}
          onValueChange={change}
          trackColor={{ true: GREEN, false: "#d6d8d2" }}
          thumbColor="#ffffff"
          ios_backgroundColor="#d6d8d2"
        />
      </View>
      {error && (
        <Text accessibilityRole="alert" style={teamStyles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

// The player who asked and their message. Opens their profile, so the captain
// can see who they are before answering.
function Requester({ request }: { request: JoinRequest }) {
  const name = request.player.displayName;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint={profileCopy.openProfile(name)}
      onPress={() => router.push(playerProfilePath(request.player.id))}
      style={({ pressed }) => [teamStyles.requester, pressed && pageStyles.pressed]}
    >
      <Avatar name={name} />
      <View style={teamStyles.personText}>
        <Text style={[teamStyles.personName, { fontWeight: "700" }]}>{name}</Text>
        {request.message && <Text style={teamStyles.message}>“{request.message}”</Text>}
      </View>
    </Pressable>
  );
}

function RequestRow({
  request,
  busy,
  onAnswer,
  divided,
}: {
  request: JoinRequest;
  busy: boolean;
  onAnswer: (answer: "accept" | "decline") => void;
  divided: boolean;
}) {
  const name = request.player.displayName;
  return (
    <View style={[teamStyles.personRow, divided && teamStyles.divided]}>
      <Requester request={request} />
      {busy ? (
        <ActivityIndicator color={GREEN} />
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.declineLabel(name)}
            onPress={() => onAnswer("decline")}
            style={({ pressed }) => [teamStyles.declineButton, pressed && pageStyles.pressed]}
          >
            <Ionicons name="close" size={18} color="#13241c" />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.acceptLabel(name)}
            onPress={() => onAnswer("accept")}
            style={({ pressed }) => [teamStyles.acceptButton, pressed && pageStyles.pressed]}
          >
            <Text style={teamStyles.acceptText}>{copy.accept}</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

// The waiting requests, for the captain (RALLY-38). After an answer the page
// is fetched again, so the roster and the requests come from the server.
export function RequestsCard({ team, onAnswered }: { team: TeamPage; onAnswered: () => void }) {
  const { user } = useSession();
  const [busyId, setBusyId] = useState<string>();
  const [error, setError] = useState<string>();
  const requests = team.requests ?? [];
  if (requests.length === 0) return null;

  const answer = async (requestId: string, choice: "accept" | "decline") => {
    if (!user || busyId) return;
    setBusyId(requestId);
    setError(undefined);
    try {
      await answerJoinRequest(user, team.tournament.id, team.id, requestId, choice);
    } catch (failure) {
      setError(apiErrorMessage(failure));
    } finally {
      setBusyId(undefined);
      // Fetched again either way: a request may have been cancelled meanwhile.
      onAnswered();
    }
  };

  return (
    <View style={[teamStyles.card, { borderColor: LIME }]}>
      <Text style={teamStyles.label} accessibilityRole="header">
        {copy.requests(requests.length).toLocaleUpperCase()}
      </Text>
      {requests.map((request, index) => (
        <RequestRow
          key={request.id}
          request={request}
          busy={busyId === request.id}
          onAnswer={(choice) => answer(request.id, choice)}
          divided={index > 0}
        />
      ))}
      {error && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={teamStyles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}
