import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { Transaction } from "../types";
import {
  COLORS,
  formatMoney,
  formatShortDate,
  getCategoryColor,
  getCategoryIcon,
  getCategoryTint,
} from "../theme";

interface Props {
  tx: Transaction;
  currency: string;
  showDivider?: boolean;
  onPress?: (tx: Transaction) => void;
}

export function TransactionCard({ tx, currency, showDivider = false, onPress }: Props) {
  const isCredit = tx.type === "credit";
  const catColor = getCategoryColor(tx.primary_category);
  const catTint = getCategoryTint(tx.primary_category);
  const iconName = getCategoryIcon(tx.primary_category) as keyof typeof Ionicons.glyphMap;
  const isSplit = tx.allocations.length > 1;

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={() => onPress?.(tx)}
      style={[styles.row, showDivider && styles.divider]}
    >
      <View style={styles.mainLine}>
        <View style={[styles.avatar, { backgroundColor: catTint }]}>
          <Ionicons name={iconName} size={19} color={catColor} />
        </View>

        <View style={styles.middle}>
          <Text style={styles.title} numberOfLines={1}>
            {tx.notes || tx.primary_category}
          </Text>
          <View style={styles.subRow}>
            <Text style={styles.subText}>{formatShortDate(tx.tx_date)}</Text>
            <Text style={styles.subDot}>·</Text>
            <View style={[styles.pmDot, { backgroundColor: tx.payment_method_color }]} />
            <Text style={styles.subText} numberOfLines={1}>
              {tx.payment_method_name}
            </Text>
            {tx.ai_source === "gemini" && (
              <>
                <Text style={styles.subDot}>·</Text>
                <Ionicons name="sparkles" size={11} color={COLORS.accent} />
              </>
            )}
          </View>
        </View>

        <View style={styles.right}>
          <Text style={[styles.amount, isCredit ? styles.amountCredit : styles.amountDebit]}>
            {isCredit ? "+" : "−"}
            {formatMoney(tx.amount, currency)}
          </Text>
          <Text style={styles.catLabel} numberOfLines={1}>
            {isSplit ? `${tx.allocations.length} categories` : tx.primary_category}
          </Text>
        </View>
      </View>

      {isSplit && (
        <View style={styles.splitWrap}>
          {tx.allocations.map((alloc, i) => {
            const c = getCategoryColor(alloc.category);
            return (
              <View key={i} style={[styles.splitPill, { backgroundColor: getCategoryTint(alloc.category) }]}>
                <View style={[styles.splitDot, { backgroundColor: c }]} />
                <Text style={[styles.splitText, { color: COLORS.text }]}>
                  {alloc.category.split(" ")[0]}
                  {alloc.items.length > 0 ? `: ${alloc.items.join(", ")}` : ""}
                </Text>
                <Text style={[styles.splitAmt, { color: c }]}>
                  {formatMoney(alloc.allocated_amount, currency)}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  mainLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  middle: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    color: COLORS.text,
    fontSize: 14.5,
    fontWeight: "600",
    letterSpacing: -0.2,
  },
  subRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 3,
  },
  subText: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  subDot: {
    color: COLORS.textDim,
    fontSize: 12,
  },
  pmDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  right: {
    alignItems: "flex-end",
  },
  amount: {
    fontSize: 15,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.3,
  },
  amountCredit: {
    color: COLORS.success,
  },
  amountDebit: {
    color: COLORS.text,
  },
  catLabel: {
    color: COLORS.textDim,
    fontSize: 11,
    marginTop: 2,
  },
  splitWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 10,
    marginLeft: 54,
  },
  splitPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  splitDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  splitText: {
    fontSize: 11,
    fontWeight: "500",
  },
  splitAmt: {
    fontSize: 11,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
});
