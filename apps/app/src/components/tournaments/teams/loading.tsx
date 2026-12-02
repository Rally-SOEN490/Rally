// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Href } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import { ApiError, apiErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";
import { BackButton, PageStatus, type LoadState } from "../page/loadPage";

// Loading, failing and retrying, shared by the team screens.

export { BackButton };

export type Loaded<T> = LoadState | { kind: "ready"; data: T };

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

// The whole screen while loading or after a failure.
export function LoadStatus({
  loaded,
  retry,
  back,
  copy,
}: {
  loaded: LoadState;
  retry: () => void;
  back: { label: string; fallback: Href };
  copy: { loading: string; retry: string };
}) {
  return (
    <PageStatus
      loaded={loaded}
      retry={retry}
      fallback={back.fallback}
      backLabel={back.label}
      statusCopy={copy}
    />
  );
}
