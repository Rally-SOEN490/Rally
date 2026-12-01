// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { User } from "firebase/auth";
import { ApiError, apiErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";
import { GREEN } from "../styles";
import { pageStyles } from "../page/pageStyles";

// Loading, failing and retrying, shared by the team screens.

export type Loaded<T> =
  | { kind: "loading" }
  | { kind: "failed"; message: string; canRetry: boolean }
  | { kind: "ready"; data: T };

// Loads `fetch` once the user is known, with retry. A 404 (the tournament or
// team doesn't exist, or is a draft that isn't theirs) can't be retried.
// `reload` fetches again behind what is on screen; if that fails, the screen
// stays as it was. Only the latest answer is shown.
export function useLoaded<T>(fetch: (user: User) => Promise<T>, key: string) {
  const { user } = useSession();
  const [loaded, setLoaded] = useState<Loaded<T>>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(0);
  // The latest `fetch`, so a reload uses it without being redefined every render.
  const fetchRef = useRef(fetch);
  useEffect(() => {
    fetchRef.current = fetch;
  });

  useEffect(() => {
    if (!user) return;
    const request = ++latest.current;
    fetchRef.current(user).then(
      (data) => request === latest.current && setLoaded({ kind: "ready", data }),
      (failure) =>
        request === latest.current &&
        setLoaded({
          kind: "failed",
          message: apiErrorMessage(failure),
          canRetry: !(failure instanceof ApiError && failure.status === 404),
        }),
    );
  }, [user, key, attempt]);

  const retry = () => {
    setLoaded({ kind: "loading" });
    setAttempt((count) => count + 1);
  };
  const reload = useCallback(() => {
    if (!user) return;
    const request = ++latest.current;
    fetchRef.current(user).then(
      (data) => request === latest.current && setLoaded({ kind: "ready", data }),
      () => undefined,
    );
  }, [user]);
  // Shows an answer the server already sent, such as the page after a change.
  const show = (data: T) => {
    latest.current++;
    setLoaded({ kind: "ready", data });
  };
  return { loaded, retry, reload, show };
}

// Back to the previous screen; to `fallback` when there is none, as when the
// screen was opened from a link on the web.
export function BackButton({ label, fallback }: { label: string; fallback: Href }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
      style={pageStyles.backButton}
    >
      <Ionicons name="chevron-back" size={22} color={GREEN} />
    </Pressable>
  );
}

// The whole screen while loading or after a failure.
export function LoadStatus({
  loaded,
  retry,
  back,
  copy,
}: {
  loaded: Exclude<Loaded<unknown>, { kind: "ready" }>;
  retry: () => void;
  back: { label: string; fallback: Href };
  copy: { loading: string; retry: string };
}) {
  return (
    <SafeAreaView style={pageStyles.screen}>
      <View style={{ padding: 16 }}>
        <BackButton {...back} />
      </View>
      <View style={pageStyles.center} accessibilityLiveRegion="polite">
        {loaded.kind === "loading" ? (
          <>
            <ActivityIndicator color={GREEN} />
            <Text style={pageStyles.status}>{copy.loading}</Text>
          </>
        ) : (
          <>
            <Text style={pageStyles.error}>{loaded.message}</Text>
            {loaded.canRetry && (
              <Pressable
                accessibilityRole="button"
                onPress={retry}
                style={pageStyles.secondaryButton}
              >
                <Text style={pageStyles.secondaryText}>{copy.retry}</Text>
              </Pressable>
            )}
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
