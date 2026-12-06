import React from "react";
import { View, Text, TextInput, ScrollView, TouchableOpacity, RefreshControl, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { DatePreset, PaymentMethod, Transaction, TransactionType } from "../types";
import { ALL_CATEGORIES, COLORS } from "../theme";
import { DateFilterBar } from "../components/DateFilterBar";
import { TransactionCard } from "../components/TransactionCard";

interface Props {
  transactions: Transaction[];
  paymentMethods: PaymentMethod[];
  currency: string;
  loading: boolean;
  preset: DatePreset;
  startDate: string;
  endDate: string;
  search: string;
  txTypeFilter: TransactionType | "";
  categoryFilter: string;
  pmFilter: number | "";
  onPresetChange: (p: DatePreset) => void;
  onCustomChange: (s: string, e: string) => void;
  onSearchChange: (v: string) => void;
  onTypeFilterChange: (v: TransactionType | "") => void;
  onCategoryFilterChange: (v: string) => void;
  onPmFilterChange: (v: number | "") => void;
  onRefresh: () => void;
  onEdit: (tx: Transaction) => void;
}

export function TransactionsScreen({
  transactions,
  paymentMethods,
  currency,
  loading,
  preset,
  startDate,
  endDate,
  search,
  txTypeFilter,
  categoryFilter,
  pmFilter,
  onPresetChange,
  onCustomChange,
  onSearchChange,
  onTypeFilterChange,
  onCategoryFilterChange,
  onPmFilterChange,
  onRefresh,
  onEdit,
}: Props) {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} tintColor={COLORS.obsidian} />}
    >
      <View>
        <Text style={styles.title}>Activity</Text>
        <Text style={styles.subtitle}>Tap any transaction to edit or inspect AI splits</Text>
      </View>

      <DateFilterBar
        preset={preset}
        startDate={startDate}
        endDate={endDate}
        onPresetChange={onPresetChange}
        onCustomChange={onCustomChange}
      />

      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={17} color={COLORS.textDim} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search notes, paneer, Zepto, UPI..."
          placeholderTextColor={COLORS.textDim}
          value={search}
          onChangeText={onSearchChange}
        />
        {search ? (
          <TouchableOpacity onPress={() => onSearchChange("")}>
            <Ionicons name="close-circle" size={18} color={COLORS.textDim} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Filter Rows */}
      <View style={{ gap: 8 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {(["", "debit", "credit"] as (TransactionType | "")[]).map((t) => (
            <TouchableOpacity
              key={t || "all"}
              style={[styles.chip, txTypeFilter === t && styles.chipActive]}
              onPress={() => onTypeFilterChange(t)}
            >
              <Text style={[styles.chipText, txTypeFilter === t && styles.chipTextActive]}>
                {t === "" ? "All" : t === "debit" ? "Expenses" : "Income"}
              </Text>
            </TouchableOpacity>
          ))}
          {paymentMethods.map((pm) => (
            <TouchableOpacity
              key={pm.id}
              style={[styles.chip, pmFilter === pm.id && styles.chipActive]}
              onPress={() => onPmFilterChange(pmFilter === pm.id ? "" : pm.id)}
            >
              <Text style={[styles.chipText, pmFilter === pm.id && styles.chipTextActive]}>
                {pm.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          <TouchableOpacity
            style={[styles.chip, categoryFilter === "" && styles.chipActive]}
            onPress={() => onCategoryFilterChange("")}
          >
            <Text style={[styles.chipText, categoryFilter === "" && styles.chipTextActive]}>
              All Categories
            </Text>
          </TouchableOpacity>
          {ALL_CATEGORIES.map((c) => (
            <TouchableOpacity
              key={c}
              style={[styles.chip, categoryFilter === c && styles.chipActive]}
              onPress={() => onCategoryFilterChange(categoryFilter === c ? "" : c)}
            >
              <Text style={[styles.chipText, categoryFilter === c && styles.chipTextActive]}>
                {c}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Grouped Transaction List */}
      <View style={styles.groupedCard}>
        {transactions.length === 0 ? (
          <Text style={styles.emptyText}>
            {loading ? "Loading activity..." : "No matching transactions."}
          </Text>
        ) : (
          transactions.map((tx, idx) => (
            <TransactionCard
              key={tx.id}
              tx={tx}
              currency={currency}
              showDivider={idx < transactions.length - 1}
              onPress={onEdit}
            />
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  title: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.7,
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 13,
    marginTop: 2,
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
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
  groupedCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    overflow: "hidden",
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  emptyText: {
    color: COLORS.textDim,
    fontSize: 13,
    textAlign: "center",
    paddingVertical: 32,
  },
});
