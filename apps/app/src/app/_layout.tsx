// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Stack } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SessionProvider, useSession } from "@/lib/session";

export default function RootLayout() {
  // Gestures need this root, like dragging teams in Game set up's Assign teams.
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SessionProvider>
        <RootNavigator />
      </SessionProvider>
    </GestureHandlerRootView>
  );
}

// Each screen is only reachable when its guard is true. If a guard turns false
// while you're on that screen (e.g. you log in or out), Expo Router sends you
// back to index, which redirects you to the right place.
function RootNavigator() {
  const { user, isLoading, account, accountError } = useSession();
  // Wait until we know who is signed in and whether they have a Rally account.
  // Otherwise every guard starts out false, and opening or reloading a URL
  // like /profile would be sent to index before the session has loaded.
  const isSettled = !isLoading && (!user?.emailVerified || account !== undefined || !!accountError);
  const [hasSettled, setHasSettled] = useState(isSettled);
  if (isSettled && !hasSettled) setHasSettled(true);

  if (!hasSettled)
    return (
      <View style={{ flex: 1, justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );

  const signedOut = !user;
  const unverified = !!user && !user.emailVerified;
  const verified = !!user?.emailVerified;
  // Verified, but Rally's database has no account for them yet (for example,
  // saving it failed during sign-up).
  const needsAccount = verified && account === null;
  const hasAccount = verified && !!account;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      {/* Opened from the review email, logged in or not: the link's token is the permission. */}
      <Stack.Screen name="organizer-review" />
      <Stack.Protected guard={signedOut}>
        <Stack.Screen name="login" />
        <Stack.Screen name="sign-up" />
        <Stack.Screen name="recover-account" />
      </Stack.Protected>
      <Stack.Protected guard={unverified}>
        <Stack.Screen name="verify-email" />
      </Stack.Protected>
      <Stack.Protected guard={needsAccount}>
        <Stack.Screen name="finish-setup" />
      </Stack.Protected>
      <Stack.Protected guard={hasAccount}>
        {/* Home, Events, Search, Notifications and You, with the nav bar. */}
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="awards" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="players/[id]" />
        {/* A tournament's page, its registered teams, a team's page, and joining a team. */}
        <Stack.Screen name="tournaments/[id]/index" />
        <Stack.Screen name="tournaments/[id]/teams/index" />
        <Stack.Screen name="tournaments/[id]/teams/[teamId]" />
        <Stack.Screen name="tournaments/[id]/join" />
        {/* Setting up a tournament. The API only lets organizers and admins in. */}
        <Stack.Screen name="tournaments/new" />
        <Stack.Screen name="tournaments/[id]/setup" />
        <Stack.Screen name="tournaments/[id]/divisions" />
        {/* Game set up: pools, playoffs and schedule. Only the organizer gets the tournament. */}
        <Stack.Screen name="tournaments/[id]/game-setup/index" />
        <Stack.Screen name="tournaments/[id]/game-setup/[divisionId]/index" />
        <Stack.Screen name="tournaments/[id]/game-setup/[divisionId]/assign" />
        <Stack.Screen name="tournaments/[id]/game-setup/[divisionId]/rounds/[round]" />
        <Stack.Screen name="tournaments/[id]/day" />
      </Stack.Protected>
    </Stack>
  );
}
