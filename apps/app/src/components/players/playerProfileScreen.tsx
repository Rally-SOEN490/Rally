// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { Image } from "expo-image";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AwardBadge } from "@/components/profile/awardsPreview";
import {
  LookingForTeamBadge,
  ProfileAvatar,
  ThoughtBubble,
} from "@/components/profile/avatarSection";
import { BadgeDetailsModal } from "@/components/profile/badgeDetailsModal";
import { InterestSection } from "@/components/profile/interestSection";
import { PlayerSocialLinks } from "@/components/profile/socialLinks";
import { sharedStyles } from "@/components/profile/styles";
import { BackButton, LoadStatus, useLoaded } from "@/components/tournaments/teams/loading";
import { getPlayerProfile, type PlayerProfile } from "@/lib/api";
import type { Badge } from "@/lib/badges";
import { playerProfileCopy as copy } from "@/translations/player-profile.en";

const MUTED = "#536761";

// Search is where players find each other, so Back leads there when the page
// was opened from a link with nothing to go back to.
const back = { label: copy.back, fallback: "/search" as const };

// The same icons as the player cards in Search.
const stats = [
  { label: copy.matches, icon: require("@/assets/images/player-card/match.svg"), w: 14, h: 14 },
  { label: copy.wins, icon: require("@/assets/images/player-card/wins.svg"), w: 14, h: 12 },
  { label: copy.topFour, icon: require("@/assets/images/player-card/top-four.svg"), w: 12, h: 15 },
  { label: copy.events, icon: require("@/assets/images/player-card/events.svg"), w: 12, h: 14 },
];

// Their thought, photo, name, social links and team status, as on your own
// profile but with nothing to edit.
function Header({ profile }: { profile: PlayerProfile }) {
  return (
    <View style={styles.header}>
      {!!profile.thoughtText && <ThoughtBubble thoughtText={profile.thoughtText} />}
      <ProfileAvatar
        photoUrl={profile.profilePhotoUrl}
        photoLabel={copy.photo(profile.displayName)}
      />
      <Text style={styles.name} accessibilityRole="header">
        {profile.displayName}
      </Text>
      <PlayerSocialLinks instagramUrl={profile.instagramUrl} facebookUrl={profile.facebookUrl} />
      {profile.lookingForTeam && <LookingForTeamBadge />}
    </View>
  );
}

// Statistics come from accepted tournament results, which Rally doesn't record
// yet, so each one shows as unknown rather than as a made-up number.
function StatsRow() {
  return (
    <View style={styles.statsRow}>
      {stats.map(({ label, icon, w, h }) => (
        <View
          key={label}
          style={styles.stat}
          accessible
          accessibilityLabel={copy.statUnknown(label)}
        >
          <View style={styles.statValueRow}>
            <Image source={icon} style={{ width: w, height: h }} contentFit="contain" />
            <Text style={styles.statValue}>—</Text>
          </View>
          <Text style={styles.statLabel}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

function Awards({ badges, onSelect }: { badges: Badge[]; onSelect: (badge: Badge) => void }) {
  return (
    <View style={styles.section}>
      <Text style={sharedStyles.sectionTitle}>{copy.awards}</Text>
      {badges.length === 0 ? (
        <Text style={styles.empty}>{copy.noAwards}</Text>
      ) : (
        <View style={styles.awardsRow}>
          {badges.map((badge) => (
            <AwardBadge key={badge.key} badge={badge} onPress={() => onSelect(badge)} />
          ))}
        </View>
      )}
    </View>
  );
}

// The same pills as your own profile, without adding or removing.
function Interests({ interests }: { interests: PlayerProfile["interests"] }) {
  const selection = {
    formats: interests.formats,
    positions: interests.positions,
    clubs: interests.clubs ?? [],
    other: interests.other ?? [],
  };
  if (Object.values(selection).some((keys) => keys.length > 0))
    return <InterestSection selection={selection} />;
  return (
    <View style={styles.section}>
      <Text style={sharedStyles.sectionTitle}>{copy.interests}</Text>
      <Text style={styles.empty}>{copy.noInterests}</Text>
    </View>
  );
}

function ProfileContent({ profile }: { profile: PlayerProfile }) {
  const [selectedBadge, setSelectedBadge] = useState<Badge | null>(null);
  return (
    <>
      <ScrollView contentContainerStyle={[sharedStyles.content, styles.content]}>
        <View style={styles.topBar}>
          <BackButton {...back} />
        </View>
        <Header profile={profile} />
        <StatsRow />
        <Awards badges={profile.shownBadges} onSelect={setSelectedBadge} />
        <Interests interests={profile.interests} />
      </ScrollView>
      <BadgeDetailsModal badge={selectedBadge} onClose={() => setSelectedBadge(null)} />
    </>
  );
}

// Another player's profile, read-only, laid out like your own profile in the
// mock-ups. Opened from Search, rosters and team pages so a player can decide
// whether to invite them or ask to join theirs. No nav bar: Back returns.
export function PlayerProfileScreen({ id }: { id: string }) {
  const { loaded, retry } = useLoaded((user) => getPlayerProfile(user, id), id);
  if (loaded.kind !== "ready")
    return <LoadStatus loaded={loaded} retry={retry} back={back} copy={copy} />;
  return (
    <SafeAreaView edges={["top"]} style={sharedStyles.safeArea}>
      <ProfileContent profile={loaded.data} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // No nav bar to leave room for; a centred column on a wide browser window.
  content: { paddingBottom: 32, width: "100%", maxWidth: 480, alignSelf: "center" },
  topBar: { paddingTop: 8, paddingBottom: 4 },
  header: { alignItems: "center" },
  name: {
    marginTop: 12,
    fontSize: 28,
    fontWeight: "800",
    color: "#12382d",
    textAlign: "center",
  },
  statsRow: { flexDirection: "row", gap: 10, marginTop: 22 },
  stat: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 14,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e4e1dc",
    alignItems: "center",
  },
  statValueRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  statValue: { fontSize: 20, fontWeight: "800", color: "#12382d" },
  statLabel: { fontSize: 11, color: MUTED, marginTop: 4 },
  section: { marginTop: 24 },
  awardsRow: { flexDirection: "row", justifyContent: "space-evenly", marginTop: 12 },
  empty: { fontSize: 13, color: MUTED, marginTop: 8 },
});
