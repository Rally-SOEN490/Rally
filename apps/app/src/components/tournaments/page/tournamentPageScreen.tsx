// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { router, type Href } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { tournamentPaths } from "@/lib/organizer-tournaments";
import { useSession } from "@/lib/session";
import { getTournamentPage, type MyTeam, type TournamentPage } from "@/lib/tournaments";
import { tournamentCopy } from "@/translations/tournaments.en";
import { BottomBar } from "./bottomBar";
import { DivisionsSection, GameSetupButton, RegisteredTeams } from "./divisionsSection";
import { InfoCard } from "./infoCard";
import { BackButton, PageStatus, useLoadPage } from "./loadPage";
import { MyRequestsCard } from "./myRequestsCard";
import { bottomBar, withMyTeam } from "./pageModel";
import { pageStyles } from "./pageStyles";
import { SignUpChoiceSheet } from "./signUpChoiceSheet";
import { SignUpSheet } from "./signUpSheet";

const copy = tournamentCopy.page;

// Search when the page was opened directly, as from a link on the web.
const backFallback = "/search" as Href;

// The scrolling part of the page: details, the viewer's join requests, the
// description, the divisions and the organizer's actions.
function PageBody({ page }: { page: TournamentPage }) {
  return (
    <ScrollView contentContainerStyle={pageStyles.content}>
      <BackButton fallback={backFallback} />
      <Text style={pageStyles.title} accessibilityRole="header">
        {page.name}
      </Text>
      <Text style={pageStyles.by}>{copy.by(page.organizerName)}</Text>
      <InfoCard page={page} />
      <MyRequestsCard page={page} />
      {page.description ? (
        <>
          <Text style={pageStyles.sectionTitle} accessibilityRole="header">
            {copy.about}
          </Text>
          <View style={pageStyles.card}>
            {/* Shown exactly as typed: line breaks, indentation and emojis. */}
            <Text style={pageStyles.about}>{page.description}</Text>
          </View>
        </>
      ) : null}
      <DivisionsSection page={page} />
      {page.isOrganizer && <RegisteredTeams tournamentId={page.id} />}
      {page.isOrganizer && page.divisions.length > 0 && <GameSetupButton page={page} />}
      {page.isOrganizer && page.divisions.length > 0 && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`/tournaments/${page.id}/day`)}
          style={pageStyles.outlineButton}
        >
          <Text style={pageStyles.outlineButtonText}>Open tournament day</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

function PageContent({
  page,
  startCreating,
  onSignedUp,
  onRefresh,
}: {
  page: TournamentPage;
  startCreating: boolean;
  onSignedUp: (team: MyTeam) => void;
  onRefresh: () => void;
}) {
  // "Sign up" first asks whether to create or join a team (S1). "None fit?
  // Create a team" on Join a team comes back here with Create a team open.
  const [choosing, setChoosing] = useState(false);
  const [signingUp, setSigningUp] = useState(startCreating && bottomBar(page).kind === "signUp");
  return (
    <>
      <PageBody page={page} />
      <BottomBar page={page} onSignUp={() => setChoosing(true)} />
      {choosing && (
        <SignUpChoiceSheet
          onClose={() => setChoosing(false)}
          onCreate={() => {
            setChoosing(false);
            setSigningUp(true);
          }}
          onJoin={() => {
            setChoosing(false);
            router.push(tournamentPaths.join(page.id));
          }}
        />
      )}
      {signingUp && (
        <SignUpSheet
          page={page}
          onClose={() => setSigningUp(false)}
          onOutdated={onRefresh}
          onSignedUp={(team) => {
            setSigningUp(false);
            onSignedUp(team);
          }}
        />
      )}
    </>
  );
}

// Loads the page, with retry. A missing tournament can't be retried.
function useTournamentPage(id: string) {
  const { user } = useSession();
  const { loaded, setLoaded, retry } = useLoadPage(id, getTournamentPage);
  const latestRefresh = useRef(0);

  // Fetches the page again behind what is on screen, for the server's current
  // team counts. If that fails, the page stays as it was. Only the latest
  // request counts, so an older answer can't hide a team signed up since.
  const refresh = () => {
    if (!user) return;
    const request = ++latestRefresh.current;
    getTournamentPage(user, id).then(
      (page) =>
        request === latestRefresh.current &&
        setLoaded((current) => (current.kind === "ready" ? { kind: "ready", page } : current)),
      () => undefined,
    );
  };
  // Shows the team the server just confirmed straight away, then refreshes the
  // counts, which may include other teams that signed up meanwhile.
  const signedUp = (team: MyTeam) => {
    setLoaded((current) =>
      current.kind === "ready" ? { kind: "ready", page: withMyTeam(current.page, team) } : current,
    );
    refresh();
  };
  return { loaded, retry, refresh, signedUp };
}

// A tournament's page (#301): players see the details and can sign up; its
// organizer also sees the teams (#285) and opens Game set up (RALLY-281).
export function TournamentPageScreen({
  id,
  startCreating = false,
}: {
  id: string;
  // Opens "Create a team" once the page loads, if a team can still sign up.
  startCreating?: boolean;
}) {
  const { loaded, retry, refresh, signedUp } = useTournamentPage(id);
  if (loaded.kind !== "ready")
    return <PageStatus loaded={loaded} retry={retry} fallback={backFallback} />;
  return (
    <SafeAreaView edges={["top"]} style={pageStyles.screen}>
      <PageContent
        page={loaded.page}
        startCreating={startCreating}
        onSignedUp={signedUp}
        onRefresh={refresh}
      />
    </SafeAreaView>
  );
}
