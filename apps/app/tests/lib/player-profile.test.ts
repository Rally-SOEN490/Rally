// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { playerProfilePath, socialHandle } from "@/lib/player-profile";

describe("playerProfilePath", () => {
  it("leads to another player's profile page", () => {
    expect(playerProfilePath("lea", "sam")).toBe("/players/lea");
    expect(playerProfilePath("lea")).toBe("/players/lea");
  });

  it("leads to the viewer's own, editable profile for their own name", () => {
    expect(playerProfilePath("sam", "sam")).toBe("/profile");
  });
});

describe("socialHandle", () => {
  it.each([
    ["https://www.instagram.com/lea.r/", "lea.r"],
    ["https://instagram.com/lea_r", "lea_r"],
    ["https://facebook.com/lea.rousseau", "lea.rousseau"],
    ["https://www.facebook.com/lea.rousseau?ref=bookmarks", "lea.rousseau"],
  ])("reads the username from %s", (url, handle) => {
    expect(socialHandle(url)).toBe(handle);
  });

  it("has no username for a Facebook profile.php link", () => {
    expect(socialHandle("https://facebook.com/profile.php?id=100012345")).toBeNull();
    expect(socialHandle("https://www.facebook.com/profile.php/?id=100012345")).toBeNull();
  });

  it("has no username for a link without a path", () => {
    expect(socialHandle("https://instagram.com/")).toBeNull();
    expect(socialHandle("not a link")).toBeNull();
  });
});
