// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { StyleSheet } from "react-native";
import { GREEN, LIME, MUTED, RED } from "../styles";

// The team screens in the Figma mock-ups: "Registered teams", "T1 · Team page",
// "J1 · Join a team" and "J2 · Ask to join". The screen, titles and back button
// come from the tournament page (page/pageStyles.ts), so the screens match.
const INK = "#13241c";
const CARD_BORDER = "#d5dad4";
const CHIP = "#f6f7f3";
const CHIP_BORDER = "#e4e7e0";
const TINT = "#e8efd9";
const EMPTY_BORDER = "#b9c0bb";
const EMPTY_TEXT = "#8a968f";

export const teamStyles = StyleSheet.create({
  subtitle: { fontSize: 13, color: MUTED, marginTop: -8 },
  // Small green capitals above a card or title: "6V6 CO-ED B", "REQUESTS · 2".
  label: { fontSize: 11, fontWeight: "700", color: GREEN, letterSpacing: 0.6 },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    padding: 14,
    gap: 10,
  },
  divided: { borderTopWidth: 1, borderTopColor: CHIP_BORDER, paddingTop: 12 },
  // ---------- Registered teams ----------
  teamHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  number: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: GREEN,
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: { color: "#ffffff", fontSize: 13, fontWeight: "800" },
  teamName: { flex: 1, fontSize: 16, fontWeight: "700", color: INK },
  playerCount: { fontSize: 13, color: MUTED },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: CHIP,
    borderWidth: 1,
    borderColor: CHIP_BORDER,
  },
  captainChip: { backgroundColor: "rgba(29,63,48,0.10)", borderColor: "transparent" },
  chipText: { fontSize: 12, fontWeight: "600", color: INK },
  emptyCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: EMPTY_BORDER,
  },
  emptyNumber: { backgroundColor: "#eceee8" },
  emptyText: { fontSize: 15, fontWeight: "600", color: EMPTY_TEXT },
  emptyNumberText: { color: EMPTY_TEXT },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  paidBadge: { backgroundColor: "#e3f1e6" },
  unpaidBadge: { backgroundColor: "#f4ece0" },
  badgeText: { fontSize: 12, fontWeight: "700" },
  paidText: { color: "#2f7d46" },
  unpaidText: { color: "#8a5a14" },
  // ---------- Team page ----------
  personRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: TINT,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarMe: { backgroundColor: GREEN },
  avatarText: { fontSize: 12.5, fontWeight: "700", color: GREEN },
  avatarMeText: { color: LIME },
  personText: { flex: 1, minWidth: 0, gap: 2 },
  requester: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 10 },
  personName: { fontSize: 15, fontWeight: "600", color: INK },
  message: { fontSize: 12.5, color: MUTED },
  tag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: TINT },
  tagText: { fontSize: 11, fontWeight: "700", color: GREEN },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  declineButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: CHIP_BORDER,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  acceptButton: {
    minWidth: 70,
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: GREEN,
    alignItems: "center",
    justifyContent: "center",
  },
  acceptText: { color: "#ffffff", fontSize: 13, fontWeight: "700" },
  error: { fontSize: 13, color: "#c62828" },
  // ---------- Leaving and removing ----------
  removeButton: {
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: CHIP_BORDER,
    alignItems: "center",
    justifyContent: "center",
  },
  removeText: { fontSize: 12.5, fontWeight: "700", color: RED },
  leaveButton: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: RED,
    alignItems: "center",
    justifyContent: "center",
  },
  leaveText: { fontSize: 15, fontWeight: "700", color: RED },
  // ---------- Join a team ----------
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  filter: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: CHIP_BORDER,
  },
  filterOn: { backgroundColor: LIME, borderColor: LIME },
  filterText: { fontSize: 13, fontWeight: "500", color: MUTED },
  filterTextOn: { fontWeight: "700", color: INK },
  joinRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  askButton: {
    paddingHorizontal: 14,
    height: 31,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: GREEN,
    alignItems: "center",
    justifyContent: "center",
  },
  askText: { fontSize: 13, fontWeight: "700", color: GREEN },
  requested: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 999,
    backgroundColor: TINT,
  },
  requestedText: { fontSize: 13, fontWeight: "700", color: GREEN },
  footnote: { fontSize: 13, color: MUTED },
  outlineButton: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: GREEN,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 16,
    marginVertical: 12,
  },
  outlineText: { fontSize: 15.5, fontWeight: "700", color: GREEN },
});
