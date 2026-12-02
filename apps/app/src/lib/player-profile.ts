// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Href } from "expo-router";

// Where a player's name leads: your own profile (the You tab, where you can
// edit it) for yourself, otherwise their profile page.
export const playerProfilePath = (playerId: string, myId?: string): Href =>
  (playerId === myId ? "/profile" : `/players/${encodeURIComponent(playerId)}`) as Href;

// The username in a social link, such as "lea.r" in
// https://www.instagram.com/lea.r/. The API only saves links of that form, so
// it's the first part of the path. A Facebook link to profile.php?id=… has no
// username, so that gives null.
export const socialHandle = (url: string) => {
  const handle = /^https:\/\/[^/]+\/([^/?#]+)/.exec(url)?.[1];
  return handle && handle !== "profile.php" ? handle : null;
};
