// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { StyleSheet } from "react-native";
import { INK } from "../page/pageStyles";
import { GREEN, MUTED } from "../styles";
import { SOFT_GREEN, SOFT_GREEN_TEXT, WARN } from "./formStyles";

// The Schedule tab (RALLY-83), from the "Schedule" mockups in Figma: the
// summary and options cards, and the court × time grid. Cards and the bottom
// bar come from formStyles.

const CELL = "#f3f4ef";
const LINE = "#e7eae4";

export const scheduleStyles = StyleSheet.create({
  // ---------- What will be scheduled ----------
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 44,
  },
  rowDivided: { borderTopWidth: 1, borderTopColor: LINE },
  rowLabel: { fontSize: 16, color: INK, flexShrink: 1 },
  rowValue: { fontSize: 16, fontWeight: "700", color: INK },
  source: { fontSize: 13, color: MUTED },
  // A day's date, then its start and end times on their own line, so a
  // 12-hour time like "06:00 PM" fits on a phone.
  dayEdit: { gap: 8, paddingVertical: 10 },
  dayTimes: { flexDirection: "row", alignItems: "center", gap: 8 },
  timeField: { flex: 1 },
  // ---------- Options ----------
  optionText: { flexShrink: 1, gap: 2 },
  optionTitle: { fontSize: 16, fontWeight: "600", color: INK },
  optionDetail: { fontSize: 13, color: MUTED },
  // ---------- Fit and problems ----------
  fitCard: { borderRadius: 20, padding: 16, gap: 6, backgroundColor: SOFT_GREEN },
  fitCardWarn: { backgroundColor: "#fbf0d9" },
  fitTitle: { fontSize: 20, fontWeight: "800", color: INK },
  fitDetail: { fontSize: 14, lineHeight: 20, color: SOFT_GREEN_TEXT },
  fitDetailWarn: { color: WARN },
  // ---------- The grid ----------
  dayRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  dayTitle: { fontSize: 20, fontWeight: "800", color: INK },
  dayChips: { flexDirection: "row", gap: 6 },
  dayChip: { minHeight: 40, minWidth: 52, paddingHorizontal: 14, borderRadius: 999 },
  dayChipInner: { flex: 1, alignItems: "center", justifyContent: "center" },
  dayChipOn: { backgroundColor: GREEN },
  dayChipText: { fontSize: 15, fontWeight: "600", color: MUTED },
  dayChipTextOn: { color: "#ffffff" },
  grid: { backgroundColor: "#ffffff", borderRadius: 20, padding: 10, gap: 6 },
  gridRow: { flexDirection: "row", gap: 6 },
  timeCell: { width: 44, paddingTop: 8 },
  timeText: { fontSize: 13, fontWeight: "600", color: MUTED },
  courtHead: {
    flex: 1,
    minWidth: 96,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    color: MUTED,
  },
  cell: {
    flex: 1,
    minWidth: 96,
    minHeight: 76,
    borderRadius: 10,
    backgroundColor: CELL,
    borderLeftWidth: 4,
    padding: 8,
    gap: 2,
  },
  cellFree: {
    borderLeftWidth: 1,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#d8ddd6",
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  cellOther: { opacity: 0.5 },
  cellCode: { fontSize: 11, fontWeight: "800", letterSpacing: 0.5, color: INK },
  cellTeam: { fontSize: 13, fontWeight: "600", color: INK },
  cellRef: { fontSize: 11, color: MUTED, marginTop: 2 },
  freeText: { fontSize: 18, color: "#b8beb5" },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 12, paddingHorizontal: 4 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendSwatch: { width: 10, height: 10, borderRadius: 3 },
  legendText: { fontSize: 12, color: MUTED },
  problems: { borderRadius: 16, padding: 14, backgroundColor: SOFT_GREEN },
  problemsWarn: { backgroundColor: "#fbf0d9" },
  problemsText: { fontSize: 15, lineHeight: 21, color: SOFT_GREEN_TEXT },
  problemsHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  problemList: { gap: 8, marginTop: 10 },
  problemRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  problemText: { flex: 1, fontSize: 14, lineHeight: 20 },
  problemHint: { fontSize: 13, color: MUTED, marginTop: 6 },
  okText: { fontSize: 14, color: SOFT_GREEN_TEXT },
  // ---------- Editing ----------
  // A field in a bottom sheet: its own height, unlike formStyles.field, which
  // shares a row's width.
  sheetField: { gap: 6 },
  tools: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tool: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: "#ffffff",
    justifyContent: "center",
  },
  toolOn: { backgroundColor: GREEN, borderColor: GREEN },
  toolText: { fontSize: 14, fontWeight: "600", color: INK },
  toolTextOn: { color: "#ffffff" },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: "#16231c",
  },
  toastText: { flex: 1, fontSize: 14, lineHeight: 20, color: "#ffffff" },
  toastUndo: { fontSize: 15, fontWeight: "700", color: "#d9ec7c" },
  toolHint: { fontSize: 13, color: MUTED },
  cellDragging: { opacity: 0.4 },
  cellOver: { borderWidth: 2, borderColor: GREEN, borderStyle: "solid" },
  cellLocked: { borderWidth: 1.5, borderColor: GREEN },
  problemsTextWarn: { color: WARN },
});
