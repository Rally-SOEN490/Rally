// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { colors } from "@/constants/rallyTheme";
import { ApiError, apiErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";
import { askToJoinTeam, JOIN_MESSAGE_MAX_LENGTH } from "@/lib/tournaments";
import { tournamentCopy } from "@/translations/tournaments.en";
import { SheetFrame } from "../page/sheetFrame";
import { SheetButton, SheetHeader, sheet } from "../page/signUpSheet";

const copy = tournamentCopy.askToJoin;

type Props = {
  tournamentId: string;
  team: { id: string; name: string };
  // "6v6 Co-ed B · Captain Léa R."
  divisionName: string;
  captainName: string;
  onClose: () => void;
  // Called once the server saved the request.
  onSent: () => void;
  // Called when the server refuses because things changed (the team closed,
  // sign-ups closed, they joined a team elsewhere), to fetch the screen again.
  onOutdated: () => void;
};

// What the sheet keeps while it is open, and sending the request.
function useAskToJoin({ tournamentId, team, onSent, onOutdated }: Props) {
  const { user } = useSession();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();

  const send = async () => {
    if (!user) return;
    setSending(true);
    setError(undefined);
    try {
      await askToJoinTeam(user, tournamentId, team.id, message.trim());
      onSent();
    } catch (failure) {
      setError(apiErrorMessage(failure));
      setSending(false);
      if (failure instanceof ApiError && failure.status === 409) onOutdated();
    }
  };
  return { message, setMessage, sending, error, send };
}

// The "Ask to join" sheet from the Figma mock-ups (J2): an optional one-line
// message for the captain, then Send request. Nothing typed is lost if the
// request fails.
export function AskToJoinSheet(props: Props) {
  const { team, divisionName, captainName, onClose } = props;
  const { message, setMessage, sending, error, send } = useAskToJoin(props);
  const close = () => !sending && onClose();

  return (
    <SheetFrame testID="ask to join sheet" onClose={close}>
      <SheetHeader title={copy.title(team.name)} onClose={close} />
      <ScrollView contentContainerStyle={sheet.content} keyboardShouldPersistTaps="handled">
        <Text style={sheet.label}>{copy.detail(divisionName, captainName)}</Text>
        <Text style={sheet.label}>{copy.message}</Text>
        <TextInput
          accessibilityLabel={copy.message}
          value={message}
          // One line: the API refuses line breaks.
          onChangeText={(text) => setMessage(text.replaceAll(/[\r\n]+/g, " "))}
          placeholder={copy.placeholder}
          placeholderTextColor={colors.textMuted}
          maxLength={JOIN_MESSAGE_MAX_LENGTH}
          returnKeyType="send"
          onSubmitEditing={() => !sending && send()}
          style={sheet.input}
        />
        <View style={sheet.note}>
          <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
          <Text style={sheet.noteText}>{copy.note}</Text>
        </View>
        {error && (
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={sheet.error}>
            {error}
          </Text>
        )}
        <SheetButton
          label={sending ? copy.sending : copy.send}
          disabled={sending}
          busy={sending}
          onPress={send}
        />
      </ScrollView>
    </SheetFrame>
  );
}
