// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { tournamentPaths } from "@/lib/organizer-tournaments";
import {
  getRegisteredTeams,
  type RegisteredTeam,
  type TeamList,
  type TeamListDivision,
} from "@/lib/tournaments";
import { tournamentCopy } from "@/translations/tournaments.en";
import { GREEN } from "../styles";
import { pageStyles } from "../page/pageStyles";
import { AskToJoinSheet } from "./askToJoinSheet";
import { BackButton, LoadStatus, useLoaded } from "./loading";
import { teamStyles } from "./teamStyles";

const copy = tournamentCopy.joinTeam;

type Asking = { team: RegisteredTeam; division: TeamListDivision };

// "All" plus one chip per division, when there are several.
function Filters({
  divisions,
  selected,
  onSelect,
}: {
  divisions: TeamListDivision[];
  selected: string | undefined;
  onSelect: (divisionId: string | undefined) => void;
}) {
  if (divisions.length < 2) return null;
  const options = [{ id: undefined, name: copy.all }, ...divisions];
  return (
    <View style={teamStyles.filterRow} accessibilityRole="radiogroup">
      {options.map((option) => {
        const on = option.id === selected;
        return (
          <Pressable
            key={option.id ?? "all"}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onSelect(option.id)}
            style={[teamStyles.filter, on && teamStyles.filterOn]}
          >
            <Text style={[teamStyles.filterText, on && teamStyles.filterTextOn]}>
              {option.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function JoinRow({
  id,
  team,
  requested,
  onAsk,
  divided,
}: {
  id: string;
  team: RegisteredTeam;
  requested: boolean;
  onAsk: () => void;
  divided: boolean;
}) {
  return (
    <View style={[teamStyles.joinRow, divided && teamStyles.divided]}>
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push(tournamentPaths.team(id, team.id))}
        style={teamStyles.personText}
      >
        <Text style={[teamStyles.personName, { fontWeight: "700" }]}>{team.name}</Text>
        <Text style={teamStyles.message}>{copy.players(team.players.length)}</Text>
      </Pressable>
      {requested ? (
        <View style={teamStyles.requested}>
          <Ionicons name="time-outline" size={15} color={GREEN} />
          <Text style={teamStyles.requestedText}>{copy.requested}</Text>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.askToJoinLabel(team.name)}
          onPress={onAsk}
          style={({ pressed }) => [teamStyles.askButton, pressed && pageStyles.pressed]}
        >
          <Text style={teamStyles.askText}>{copy.askToJoin}</Text>
        </Pressable>
      )}
    </View>
  );
}

// The teams taking requests, grouped by division, and how many are invite only.
function OpenTeams({
  id,
  list,
  divisionId,
  onAsk,
}: {
  id: string;
  list: TeamList;
  divisionId: string | undefined;
  onAsk: (asking: Asking) => void;
}) {
  const shown = list.divisions.filter((division) => !divisionId || division.id === divisionId);
  const teams = shown.flatMap((division) => division.teams);
  const inviteOnly = teams.filter((team) => !team.openToJoinRequests).length;
  const groups = shown
    .map((division) => ({ division, open: division.teams.filter((t) => t.openToJoinRequests) }))
    .filter(({ open }) => open.length > 0);
  return (
    <>
      {groups.length === 0 && <Text style={pageStyles.status}>{copy.noTeams}</Text>}
      {groups.map(({ division, open }) => (
        <View key={division.id} style={teamStyles.card}>
          <Text style={teamStyles.label} accessibilityRole="header">
            {division.name.toLocaleUpperCase()}
          </Text>
          {open.map((team, index) => (
            <JoinRow
              key={team.id}
              id={id}
              team={team}
              requested={list.pendingTeamIds.includes(team.id)}
              onAsk={() => onAsk({ team, division })}
              divided={index > 0}
            />
          ))}
        </View>
      ))}
      {inviteOnly > 0 && <Text style={teamStyles.footnote}>{copy.inviteOnly(inviteOnly)}</Text>}
    </>
  );
}

// "None fit? Create a team": back to the tournament page with Create a team open.
function CreateInsteadBar({ id }: { id: string }) {
  return (
    <SafeAreaView edges={["bottom"]} style={pageStyles.bar}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace(tournamentPaths.createTeam(id))}
        style={({ pressed }) => [teamStyles.outlineButton, pressed && pageStyles.pressed]}
      >
        <Text style={teamStyles.outlineText}>{copy.createInstead}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

function JoinContent({
  id,
  list,
  onRefresh,
}: {
  id: string;
  list: TeamList;
  onRefresh: () => void;
}) {
  const [divisionId, setDivisionId] = useState<string>();
  const [asking, setAsking] = useState<Asking>();
  return (
    <>
      <ScrollView contentContainerStyle={pageStyles.content}>
        <BackButton label={copy.back} fallback={tournamentPaths.page(id)} />
        <Text style={teamStyles.label}>{list.tournamentName.toLocaleUpperCase()}</Text>
        <Text style={[pageStyles.title, { marginTop: -8 }]} accessibilityRole="header">
          {copy.title}
        </Text>
        {list.myTeamId ? (
          <Text style={pageStyles.status}>{copy.alreadyOnTeam}</Text>
        ) : (
          <>
            <Filters divisions={list.divisions} selected={divisionId} onSelect={setDivisionId} />
            <OpenTeams id={id} list={list} divisionId={divisionId} onAsk={setAsking} />
          </>
        )}
      </ScrollView>
      {!list.myTeamId && <CreateInsteadBar id={id} />}
      {asking && (
        <AskToJoinSheet
          tournamentId={id}
          team={asking.team}
          divisionName={asking.division.name}
          captainName={asking.team.players.find(({ isCaptain }) => isCaptain)?.displayName ?? ""}
          onClose={() => setAsking(undefined)}
          onSent={() => {
            setAsking(undefined);
            onRefresh();
          }}
          onOutdated={onRefresh}
        />
      )}
    </>
  );
}

// "Join a team" (RALLY-38), from the Figma "J1 · Join a team" frame: the teams
// taking join requests, by division, each with Ask to join, or Requested once
// asked. Opened from the "Sign up" sheet on the tournament page.
export function JoinTeamScreen({ id }: { id: string }) {
  const { loaded, retry, reload } = useLoaded((user) => getRegisteredTeams(user, id), id);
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
      <JoinContent id={id} list={loaded.data} onRefresh={reload} />
    </SafeAreaView>
  );
}
