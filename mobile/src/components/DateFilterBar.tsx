import React from "react";
import { ScrollView, View, Text, TouchableOpacity, TextInput, StyleSheet } from "react-native";
import type { DatePreset } from "../types";
import { COLORS } from "../theme";

const PRESETS: { id: DatePreset; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "last_7_days", label: "7D" },
  { id: "last_30_days", label: "30D" },
  { id: "current_month", label: "This Month" },
  { id: "previous_month", label: "Last Month" },
  { id: "custom", label: "Custom" },
];

interface Props {
  preset: DatePreset;
  startDate: string;
  endDate: string;
  onPresetChange: (preset: DatePreset) => void;
  onCustomChange: (start: string, end: string) => void;
}

export function DateFilterBar({
  preset,
  startDate,
  endDate,
  onPresetChange,
  onCustomChange,
}: Props) {
  return (
    <View style={styles.wrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {PRESETS.map((p) => {
          const active = preset === p.id;
          return (
            <TouchableOpacity
              key={p.id}
              activeOpacity={0.75}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => onPresetChange(p.id)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{p.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {preset === "custom" && (
        <View style={styles.customRow}>
          <TextInput
            style={styles.dateInput}
            value={startDate}
            onChangeText={(v) => onCustomChange(v, endDate)}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={COLORS.textDim}
          />
          <Text style={styles.toText}>to</Text>
          <TextInput
            style={styles.dateInput}
            value={endDate}
            onChangeText={(v) => onCustomChange(startDate, v)}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={COLORS.textDim}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  row: {
    gap: 6,
    paddingRight: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.obsidian,
    borderColor: COLORS.obsidian,
  },
  chipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  chipTextActive: {
    color: "#FFFFFF",
  },
  customRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    padding: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dateInput: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "500",
    fontVariant: ["tabular-nums"],
  },
  toText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: "500",
  },
});
