// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { User } from "firebase/auth";
import { useCallback } from "react";
import { getGameSetup, type GameSetup } from "@/lib/game-setup";
import { useSession } from "@/lib/session";
import { getOrganizerPage, type OrganizerPage } from "@/lib/tournaments";
import { useLoadPage } from "../page/loadPage";

export type DivisionSetup = {
  page: OrganizerPage;
  // null when the division isn't in this tournament.
  setup: GameSetup | null;
};

// Loads a tournament as its organizer sees it (anyone else gets "not found"),
// then one division's Game set up. `refresh` reloads only the Game set up,
// keeping what's on screen meanwhile, as when coming back from Assign teams.
export function useDivisionSetup(id: string, divisionId: string) {
  const { user } = useSession();
  const load = useCallback(
    async (user: User, tournamentId: string): Promise<DivisionSetup> => {
      const page = await getOrganizerPage(user, tournamentId);
      if (!page.divisions.some((division) => division.id === divisionId))
        return { page, setup: null };
      return { page, setup: await getGameSetup(user, tournamentId, divisionId) };
    },
    [divisionId],
  );
  const { loaded, setLoaded, retry } = useLoadPage(id, load);

  // Puts a newer Game set up on screen, like the one a save returns.
  const setSetup = useCallback(
    (setup: GameSetup) =>
      setLoaded((current) =>
        current.kind === "ready" ? { kind: "ready", page: { ...current.page, setup } } : current,
      ),
    [setLoaded],
  );

  // Errors are left out: what's on screen stays, and the next save reports them.
  const refresh = useCallback(async () => {
    if (!user) return;
    const setup = await getGameSetup(user, id, divisionId).catch(() => null);
    if (setup) setSetup(setup);
  }, [user, id, divisionId, setSetup]);

  return { loaded, retry, setSetup, refresh };
}
