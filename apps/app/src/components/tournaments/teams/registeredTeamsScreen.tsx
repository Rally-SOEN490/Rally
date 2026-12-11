// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { tournamentPaths } from "@/lib/organizer-tournaments";
import { playerProfilePath } from "@/lib/player-profile";
import { apiErrorMessage } from "@/lib/api";
import {
  emptySpotsIn,
  getRegisteredTeams,
  setRegisteredTeamPaid,
  type RegisteredTeam,
  type TeamList,
  type TeamListDivision,
} from "@/lib/tournaments";
import { playerProfileCopy as profileCopy } from "@/translations/player-profile.en";
import { tournamentCopy } from "@/translations/tournaments.en";
import { GREEN } from "../styles";
import { pageStyles } from "../page/pageStyles";
import { SheetFrame } from "../page/sheetFrame";
import { BackButton, LoadStatus, useLoaded } from "./loading";
import { teamStyles } from "./teamStyles";
import { useSession } from "@/lib/session";

const copy = tournamentCopy.teamList;

// "Paid" or "Unpaid", only for the organizer: the API leaves `paid` out for anyone else.
function PaidBadge({
  paid,
  teamName,
  onPress,
}: {
  paid: boolean;
  teamName: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={copy.paidAction(teamName, !paid)}
      onPress={onPress}
      style={({ pressed }) => [
        teamStyles.badge,
        paid ? teamStyles.paidBadge : teamStyles.unpaidBadge,
        pressed && pageStyles.pressed,
      ]}
    >
      {paid && <Ionicons name="checkmark" size={13} color="#2f7d46" />}
      <Text
        numberOfLines={1}
        style={[teamStyles.badgeText, paid ? teamStyles.paidText : teamStyles.unpaidText]}
      >
        {paid ? copy.paid : copy.unpaid}
      </Text>
      <Ionicons name="chevron-down" size={13} color={paid ? "#2f7d46" : "#8a5a14"} />
    </Pressable>
  );
}

const formatPaidAt = (value: string) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));

function PaidStatusSheet({
  teamName,
  paid,
  paidAt,
  saving,
  error,
  onClose,
  onConfirm,
}: {
  teamName: string;
  paid: boolean;
  paidAt: string | null | undefined;
  saving: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <SheetFrame testID="paid status sheet" onClose={onClose}>
      <View style={teamStyles.paymentSheet}>
        <View style={teamStyles.sheetGrabber} />
        <Text style={teamStyles.paymentSheetTitle} accessibilityRole="header">
          {paid ? copy.markPaidTitle(teamName) : copy.markUnpaidTitle(teamName)}
        </Text>
        <Text style={teamStyles.paymentSheetMessage}>
          {paid
            ? copy.markPaidMessage
            : paidAt
              ? copy.markUnpaidMessage(formatPaidAt(paidAt))
              : copy.markUnpaidMessageWithoutDate}
        </Text>
        {error && (
          <Text accessibilityRole="alert" style={teamStyles.paymentError}>
            {error}
          </Text>
        )}
        <PaidStatusActions paid={paid} saving={saving} onClose={onClose} onConfirm={onConfirm} />
      </View>
    </SheetFrame>
  );
}

function PaidStatusActions({
  paid,
  saving,
  onClose,
  onConfirm,
}: {
  paid: boolean;
  saving: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: saving, busy: saving }}
        disabled={saving}
        onPress={onConfirm}
        style={({ pressed }) => [teamStyles.paymentSheetButton, pressed && pageStyles.pressed]}
      >
        <Text style={teamStyles.paymentSheetButtonText}>
          {saving ? copy.saving : paid ? copy.confirmPaid : copy.confirmUnpaid}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: saving }}
        disabled={saving}
        onPress={onClose}
        style={({ pressed }) => [
          teamStyles.paymentSheetButton,
          teamStyles.paymentSheetCancel,
          pressed && pageStyles.pressed,
        ]}
      >
        <Text style={[teamStyles.paymentSheetButtonText, teamStyles.paymentSheetCancelText]}>
          {copy.cancel}
        </Text>
      </Pressable>
    </>
  );
}

function usePaymentConfirmation(
  team: RegisteredTeam,
  onSetPaid: (teamId: string, paid: boolean) => Promise<void>,
) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [pendingPaid, setPendingPaid] = useState<boolean | null>(null);
  const confirmChange = async () => {
    if (pendingPaid === null) return;
    setSaving(true);
    setError(undefined);
    try {
      await onSetPaid(team.id, pendingPaid);
      setPendingPaid(null);
    } catch (failure) {
      setError(apiErrorMessage(failure));
    } finally {
      setSaving(false);
    }
  };
  const closeSheet = () => {
    if (!saving) {
      setError(undefined);
      setPendingPaid(null);
    }
  };
  const openSheet = () => {
    setError(undefined);
    setPendingPaid(!team.paid);
  };
  return { saving, error, pendingPaid, confirmChange, closeSheet, openSheet };
}

function TeamCardHeader({
  tournamentId,
  team,
  number,
  onChangePaid,
}: {
  tournamentId: string;
  team: RegisteredTeam;
  number: number;
  onChangePaid: () => void;
}) {
  return (
    <View style={teamStyles.teamHeader}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={copy.openTeam(team.name)}
        onPress={() => router.push(tournamentPaths.team(tournamentId, team.id))}
        hitSlop={{ top: 14, left: 14, right: 14, bottom: 5 }}
        style={({ pressed }) => [teamStyles.teamHeaderMain, pressed && pageStyles.pressed]}
      >
        <View style={teamStyles.number}>
          <Text style={teamStyles.numberText}>{number}</Text>
        </View>
        <Text style={teamStyles.teamName}>{team.name}</Text>
        <Text style={teamStyles.playerCount}>{copy.players(team.players.length)}</Text>
      </Pressable>
      {team.paid !== undefined && (
        <PaidBadge paid={team.paid} teamName={team.name} onPress={onChangePaid} />
      )}
    </View>
  );
}

function TeamPlayers({ team, accountId }: { team: RegisteredTeam; accountId?: string }) {
  return (
    <View style={teamStyles.chips}>
      {team.players.map((player) => (
        <Pressable
          key={player.id}
          accessibilityRole="link"
          accessibilityLabel={player.isCaptain ? copy.captain(player.displayName) : undefined}
          accessibilityHint={profileCopy.openProfile(player.displayName)}
          onPress={() => router.push(playerProfilePath(player.id, accountId))}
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
  );
}

// The heading opens the team page; player chips open their profiles.
function TeamCard({
  tournamentId,
  team,
  number,
  onSetPaid,
}: {
  tournamentId: string;
  team: RegisteredTeam;
  number: number;
  onSetPaid: (teamId: string, paid: boolean) => Promise<void>;
}) {
  const { account } = useSession();
  const { saving, error, pendingPaid, confirmChange, closeSheet, openSheet } =
    usePaymentConfirmation(team, onSetPaid);

  return (
    <View style={teamStyles.card}>
      <TeamCardHeader
        tournamentId={tournamentId}
        team={team}
        number={number}
        onChangePaid={openSheet}
      />
      <TeamPlayers team={team} accountId={account?.id} />
      {pendingPaid !== null && (
        <PaidStatusSheet
          teamName={team.name}
          paid={pendingPaid}
          paidAt={team.paidAt}
          saving={saving}
          error={error}
          onClose={closeSheet}
          onConfirm={confirmChange}
        />
      )}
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
  onSetPaid,
}: {
  tournamentId: string;
  division: TeamListDivision;
  showHeader: boolean;
  onSetPaid: (teamId: string, paid: boolean) => Promise<void>;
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
        <TeamCard
          key={team.id}
          tournamentId={tournamentId}
          team={team}
          number={index + 1}
          onSetPaid={onSetPaid}
        />
      ))}
      {Array.from({ length: empty }, (_, index) => (
        <EmptySpot key={`empty-${index}`} number={division.teams.length + index + 1} />
      ))}
    </View>
  );
}

function TeamListContent({
  id,
  list,
  onSetPaid,
}: {
  id: string;
  list: TeamList;
  onSetPaid: (teamId: string, paid: boolean) => Promise<void>;
}) {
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
            onSetPaid={onSetPaid}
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
  const { user } = useSession();
  const { loaded, retry, show } = useLoaded((user) => getRegisteredTeams(user, id), id);
  const onSetPaid = async (teamId: string, paid: boolean) => {
    if (!user || loaded.kind !== "ready") return;
    const result = await setRegisteredTeamPaid(user, id, teamId, paid);
    show({
      ...loaded.data,
      divisions: loaded.data.divisions.map((division) => ({
        ...division,
        teams: division.teams.map((team) =>
          team.id === teamId ? { ...team, paid: result.paid, paidAt: result.paidAt } : team,
        ),
      })),
    });
  };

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
      <TeamListContent id={id} list={loaded.data} onSetPaid={onSetPaid} />
    </SafeAreaView>
  );
}
