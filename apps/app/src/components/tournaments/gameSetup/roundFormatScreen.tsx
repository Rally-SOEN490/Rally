// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { router, type Href } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { apiErrorMessage } from "@/lib/api";
import {
  playoffRounds,
  roundFromSlug,
  saveRoundFormat,
  type GameSetup,
  type MatchFormat,
  type RoundKind,
} from "@/lib/game-setup";
import { tournamentPaths } from "@/lib/organizer-tournaments";
import { useSession } from "@/lib/session";
import { tournamentCopy } from "@/translations/tournaments.en";
import { BackButton, PageStatus } from "../page/loadPage";
import { pageStyles } from "../page/pageStyles";
import { formStyles as styles } from "./formStyles";
import { BarButton, ErrorLine, MatchFormatFields, ScreenTitle } from "./parts";
import { useDivisionSetup } from "./useDivisionSetup";

const copy = tournamentCopy.gameSetup;

// Shown on the Playoffs tab once it is back in view (see GameSetupScreen).
let pendingNotice: string | null = null;
export const takePendingNotice = () => {
  const notice = pendingNotice;
  pendingNotice = null;
  return notice;
};

// How many games the round has with the saved (or default) playoff.
const savedGames = (setup: GameSetup, round: RoundKind) =>
  playoffRounds(setup.playoffs.teamCount, setup.playoffs.thirdPlaceGame).find(
    ({ kind }) => kind === round,
  )?.games ??
  // A round the saved playoff doesn't use: its games with enough teams.
  playoffRounds(16, setup.playoffs.thirdPlaceGame).find(({ kind }) => kind === round)!.games;

// Saves the round's format straight away, then goes back to Playoffs, which
// shows "Format saved" (D3).
function useRoundSave(id: string, divisionId: string, round: RoundKind, playoffs: Href) {
  const { user } = useSession();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (format: MatchFormat) => {
    if (!user) return;
    setSaving(true);
    setError(null);
    try {
      await saveRoundFormat(user, id, divisionId, round, format);
      pendingNotice = copy.roundFormat.saved;
      if (router.canGoBack()) router.back();
      else router.replace(playoffs);
    } catch (failure) {
      setError(apiErrorMessage(failure));
      setSaving(false);
    }
  };
  return { save, saving, error };
}

function RoundFormatEditor({
  id,
  divisionId,
  round,
  setup,
  playoff,
  games,
}: {
  id: string;
  divisionId: string;
  round: RoundKind;
  setup: GameSetup;
  playoff: string;
  games: number;
}) {
  const [format, setFormat] = useState<MatchFormat>(setup.playoffs.rounds[round]);
  const playoffs = tournamentPaths.divisionPlayoffs(id, divisionId);
  const { save, saving, error } = useRoundSave(id, divisionId, round, playoffs);

  return (
    <SafeAreaView edges={["top"]} style={pageStyles.screen}>
      <ScrollView contentContainerStyle={pageStyles.content}>
        {/* Back discards the edits, without asking (D4). */}
        <BackButton fallback={playoffs} />
        <ScreenTitle
          title={copy.rounds[round]}
          subtitle={copy.roundFormat.subtitle(playoff, games)}
        />
        <View style={styles.card}>
          <MatchFormatFields format={format} onChange={setFormat} />
        </View>
      </ScrollView>
      <ErrorLine error={error} />
      <SafeAreaView edges={["bottom"]} style={styles.bar}>
        <BarButton label={copy.roundFormat.save} onPress={() => void save(format)} busy={saving} />
      </SafeAreaView>
    </SafeAreaView>
  );
}

// Edit one playoff round's match format (RALLY-81). `round` comes from the
// address: "round-of-16", "quarterfinal", "semifinal" or "final".
export function RoundFormatScreen({
  id,
  divisionId,
  round: slug,
  playoff,
  games,
}: {
  id: string;
  divisionId: string;
  round: string;
  // From the Playoffs tab, which may not have saved them yet.
  playoff?: string;
  games?: number;
}) {
  const { loaded, retry } = useDivisionSetup(id, divisionId);
  const round = roundFromSlug(slug);
  const fallback = tournamentPaths.divisionPlayoffs(id, divisionId);
  const notFound = (message: string) => (
    <PageStatus
      loaded={{ kind: "failed", message, canRetry: false }}
      retry={retry}
      fallback={fallback}
    />
  );
  if (!round) return notFound(copy.roundFormat.notFound);
  if (loaded.kind !== "ready")
    return (
      <PageStatus
        loaded={loaded}
        retry={retry}
        fallback={fallback}
        statusCopy={{ loading: copy.loading, retry: copy.retry }}
      />
    );
  const { setup } = loaded.page;
  if (!setup) return notFound(copy.divisionNotFound);
  return (
    <RoundFormatEditor
      id={id}
      divisionId={divisionId}
      round={round}
      setup={setup}
      playoff={playoff || setup.playoffs.name}
      games={games && games > 0 ? games : savedGames(setup, round)}
    />
  );
}
