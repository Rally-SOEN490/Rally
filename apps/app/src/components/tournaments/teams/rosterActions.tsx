// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { apiErrorMessage } from "@/lib/api";
import { tournamentPaths } from "@/lib/organizer-tournaments";
import { useSession } from "@/lib/session";
import { leaveTeam, removeTeamPlayer, type TeamPage, type TeamPlayer } from "@/lib/tournaments";
import { tournamentCopy } from "@/translations/tournaments.en";
import { ConfirmDialog } from "../confirmDialog";
import { pageStyles } from "../page/pageStyles";
import { teamStyles } from "./teamStyles";

// Leaving a team (RALLY-43) and the captain removing a player (RALLY-41).
// Both ask first, and only change the screen once the server agrees.

const copy = tournamentCopy.teamPage;

// What the dialogs say. Once sign-ups close, leaving or being removed is for
// good: the player can't sign up or join another team in this tournament, so
// the dialog says so plainly.
const leaveMessage = (team: TeamPage, nextCaptain: string | undefined) => {
  if (team.signUps === "CLOSED")
    return nextCaptain ? copy.leaveClosedCaptainMessage(nextCaptain) : copy.leaveClosedMessage;
  return nextCaptain ? copy.leaveCaptainMessage(nextCaptain) : copy.leaveMessage;
};

const removeMessage = (team: TeamPage, name: string) =>
  team.signUps === "CLOSED"
    ? copy.removeClosedMessage(name, team.name)
    : copy.removeMessage(name, team.name);

// The captain removes a player: `ask(player)` opens "Remove Sam K.?", and the
// page shows the server's updated team afterwards.
export function useRemovePlayer(team: TeamPage, onRemoved: (team: TeamPage) => void) {
  const { user } = useSession();
  const [target, setTarget] = useState<TeamPlayer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const close = () => {
    if (busy) return;
    setTarget(null);
    setError("");
  };
  const confirm = async () => {
    if (!user || !target || busy) return;
    setBusy(true);
    setError("");
    try {
      onRemoved(await removeTeamPlayer(user, team.tournament.id, team.id, target.id));
      setTarget(null);
    } catch (failure) {
      setError(apiErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  const dialog = (
    <ConfirmDialog
      visible={target !== null}
      title={copy.removeTitle(target?.displayName ?? "")}
      message={removeMessage(team, target?.displayName ?? "")}
      cancelLabel={copy.cancel}
      confirmLabel={busy ? copy.removing : copy.remove}
      onCancel={close}
      onConfirm={confirm}
      danger
      busy={busy}
      error={error}
    />
  );
  return { ask: setTarget, dialog };
}

// Who becomes captain if the captain leaves: whoever joined next. The roster
// comes captain first, then by when they joined.
const nextCaptain = (team: TeamPage) => team.players.find(({ isCaptain }) => !isCaptain);

// Leaving: the dialog's state, and the request once they confirm.
function useLeaveTeam(team: TeamPage) {
  const { user } = useSession();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const close = () => {
    if (busy) return;
    setAsking(false);
    setError("");
  };
  const confirm = async () => {
    if (!user || busy) return;
    setBusy(true);
    setError("");
    try {
      await leaveTeam(user, team.tournament.id, team.id);
      router.replace(tournamentPaths.page(team.tournament.id));
    } catch (failure) {
      setError(apiErrorMessage(failure));
      setBusy(false);
    }
  };
  return { asking, setAsking, busy, error, close, confirm };
}

// At the bottom of the page, for its players: Leave team, or why they can't.
// After leaving, they go back to the tournament page, where they can sign up again.
export function LeaveSection({ team }: { team: TeamPage }) {
  const { asking, setAsking, busy, error, close, confirm } = useLeaveTeam(team);
  if (!team.viewer.isMember) return null;
  if (team.rostersLocked) return <Text style={pageStyles.status}>{copy.rostersLocked}</Text>;
  const next = nextCaptain(team);
  if (team.viewer.isCaptain && !next)
    return <Text style={pageStyles.status}>{copy.onlyPlayer}</Text>;

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        onPress={() => setAsking(true)}
        style={({ pressed }) => [teamStyles.leaveButton, pressed && pageStyles.pressed]}
      >
        <Text style={teamStyles.leaveText}>{copy.leave}</Text>
      </Pressable>
      <ConfirmDialog
        visible={asking}
        title={copy.leaveTitle(team.name)}
        message={leaveMessage(team, team.viewer.isCaptain ? next?.displayName : undefined)}
        cancelLabel={copy.cancel}
        confirmLabel={busy ? copy.leaving : copy.leave}
        onCancel={close}
        onConfirm={confirm}
        danger
        busy={busy}
        error={error}
      />
    </View>
  );
}
