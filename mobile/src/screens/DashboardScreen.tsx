import React, { useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type {
  DashboardAnalytics,
  DatePreset,
  Granularity,
  Transaction,
  User,
} from "../types";
import {
  COLORS,
  formatMoney,
  getCategoryColor,
  getCategoryIcon,
  getCategoryTint,
} from "../theme";
import { DateFilterBar } from "../components/DateFilterBar";
import { CategoryBarChart, CategoryPieChart, TrendsLineChart } from "../components/Charts";
import { TransactionCard } from "../components/TransactionCard";

interface Props {
  user: User;
  data: DashboardAnalytics | null;
  loading: boolean;
  preset: DatePreset;
  startDate: string;
  endDate: string;
  granularity: Granularity;
  onPresetChange: (p: DatePreset) => void;
  onCustomChange: (s: string, e: string) => void;
  onGranularityChange: (g: Granularity) => void;
  onRefresh: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onOpenAllTransactions: () => void;
}

export function DashboardScreen({
  user,
  data,
  loading,
  preset,
  startDate,
  endDate,
  granularity,
  onPresetChange,
  onCustomChange,
  onGranularityChange,
  onRefresh,
  onEditTransaction,
  onOpenAllTransactions,
}: Props) {
  const [chartView, setChartView] = useState<"donut" | "bars">("donut");

  const currency = user.currency || "INR";
  const summary = data?.summary;
  const net = summary?.net_cash_flow ?? 0;

  const budgetPct =
    user.monthly_budget && user.monthly_budget > 0 && summary
      ? Math.min(100, Math.round((summary.total_expenses / user.monthly_budget) * 100))
      : null;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} tintColor={COLORS.obsidian} />}
    >
      {/* Editorial Greeting + Period */}
      <View style={styles.headerBlock}>
        <Text style={styles.greeting}>Overview</Text>
        <Text style={styles.periodText}>
          {data?.date_range.start_date && data?.date_range.end_date
            ? `${data.date_range.start_date} – ${data.date_range.end_date}`
            : "Your cash flow & spending"}
        </Text>
      </View>

      <DateFilterBar
        preset={preset}
        startDate={startDate}
        endDate={endDate}
        onPresetChange={onPresetChange}
        onCustomChange={onCustomChange}
      />

      {/* Signature Obsidian Hero Balance Card */}
      <View style={styles.heroCard}>
        <View style={styles.heroGlow} />
        <View style={styles.heroTopRow}>
          <Text style={styles.heroOverline}>NET CASH FLOW</Text>
          <View style={styles.heroPacePill}>
            <Text style={styles.heroPaceText}>
              {formatMoney(summary?.avg_daily_spend ?? 0, currency)}/day avg
            </Text>
          </View>
        </View>

        <Text style={styles.heroBalance}>
          {net >= 0 ? "+" : ""}
          {formatMoney(net, currency)}
        </Text>

        <View style={styles.heroDivider} />

        <View style={styles.heroStatsRow}>
          <View style={styles.heroStatCol}>
            <View style={styles.heroStatLabelRow}>
              <View style={[styles.statusDot, { backgroundColor: "#34D399" }]} />
              <Text style={styles.heroStatLabel}>Income</Text>
            </View>
            <Text style={styles.heroStatVal}>
              {formatMoney(summary?.total_income ?? 0, currency)}
            </Text>
          </View>

          <View style={styles.heroVerticalSep} />

          <View style={styles.heroStatCol}>
            <View style={styles.heroStatLabelRow}>
              <View style={[styles.statusDot, { backgroundColor: "#FB7185" }]} />
              <Text style={styles.heroStatLabel}>Spent</Text>
            </View>
            <Text style={styles.heroStatVal}>
              {formatMoney(summary?.total_expenses ?? 0, currency)}
            </Text>
          </View>
        </View>

        {budgetPct !== null && user.monthly_budget && (
          <View style={styles.heroBudgetWrap}>
            <View style={styles.rowBetween}>
              <Text style={styles.heroBudgetLabel}>
                Monthly budget · {formatMoney(user.monthly_budget, currency)}
              </Text>
              <Text style={styles.heroBudgetPct}>{budgetPct}%</Text>
            </View>
            <View style={styles.heroTrack}>
              <View
                style={[
                  styles.heroFill,
                  {
                    width: `${budgetPct}%`,
                    backgroundColor: budgetPct >= 90 ? "#FB7185" : "#34D399",
                  },
                ]}
              />
            </View>
          </View>
        )}
      </View>

      {/* Unified Spending Breakdown Card (Donut/Bar Switch + Ranked Categories) */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.cardTitle}>Where money went</Text>
            <Text style={styles.cardSub}>Item-level category allocation</Text>
          </View>

          <View style={styles.miniSegmented}>
            <TouchableOpacity
              style={[styles.miniSegBtn, chartView === "donut" && styles.miniSegActive]}
              onPress={() => setChartView("donut")}
            >
              <Text style={[styles.miniSegText, chartView === "donut" && styles.miniSegTextActive]}>
                Donut
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.miniSegBtn, chartView === "bars" && styles.miniSegActive]}
              onPress={() => setChartView("bars")}
            >
              <Text style={[styles.miniSegText, chartView === "bars" && styles.miniSegTextActive]}>
                Bars
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {chartView === "donut" ? (
          <CategoryPieChart
            data={data?.category_breakdown ?? []}
            currency={currency}
            totalExpenses={summary?.total_expenses ?? 0}
          />
        ) : (
          <CategoryBarChart data={data?.category_breakdown ?? []} currency={currency} />
        )}

        {data && data.highest_categories.length > 0 && (
          <View style={styles.catList}>
            {data.highest_categories.map((cat) => {
              const c = getCategoryColor(cat.category);
              const icon = getCategoryIcon(cat.category) as keyof typeof Ionicons.glyphMap;
              return (
                <View key={cat.category} style={styles.catRow}>
                  <View style={[styles.catIconBox, { backgroundColor: getCategoryTint(cat.category) }]}>
                    <Ionicons name={icon} size={16} color={c} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.catName}>{cat.category}</Text>
                      <Text style={styles.catAmt}>{formatMoney(cat.amount, currency)}</Text>
                    </View>
                    <View style={styles.progressTrack}>
                      <View
                        style={[styles.progressFill, { width: `${cat.percentage}%`, backgroundColor: c }]}
                      />
                    </View>
                    {cat.items.length > 0 && (
                      <Text style={styles.catItems} numberOfLines={1}>
                        {cat.items.join(", ")}
                      </Text>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* Cash Flow Trend Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.cardTitle}>Cash flow trend</Text>
            <Text style={styles.cardSub}>Outflow vs inflow over time</Text>
          </View>
          <View style={styles.miniSegmented}>
            {(
              [
                { id: "daily", lbl: "D" },
                { id: "weekly", lbl: "W" },
                { id: "monthly", lbl: "M" },
              ] as { id: Granularity; lbl: string }[]
            ).map((g) => {
              const active =
                granularity === g.id ||
                (granularity === "auto" && data?.date_range.granularity === g.id);
              return (
                <TouchableOpacity
                  key={g.id}
                  style={[styles.miniSegBtn, active && styles.miniSegActive]}
                  onPress={() => onGranularityChange(g.id)}
                >
                  <Text style={[styles.miniSegText, active && styles.miniSegTextActive]}>
                    {g.lbl}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
        <TrendsLineChart data={data?.trends ?? []} currency={currency} />
      </View>

      {/* Payment Instruments Horizontal Wallet Strip */}
      {data && data.payment_method_breakdown.length > 0 && (
        <View style={{ gap: 10 }}>
          <Text style={styles.sectionHeading}>Payment instruments</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {data.payment_method_breakdown.map((pm) => (
              <View key={`${pm.payment_method_id ?? "del"}-${pm.name}`} style={styles.walletCard}>
                <View style={[styles.walletStripe, { backgroundColor: pm.color }]} />
                <Text style={styles.walletName} numberOfLines={1}>
                  {pm.name}
                </Text>
                <Text style={styles.walletAmount}>{formatMoney(pm.debit_amount, currency)}</Text>
                <Text style={styles.walletMeta}>
                  {pm.percentage}% · {pm.transaction_count} tx
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Grouped Recent Activity Card */}
      <View style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionHeading}>Recent activity</Text>
          <TouchableOpacity onPress={onOpenAllTransactions}>
            <Text style={styles.seeAllLink}>See all</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.groupedCard}>
          {data && data.recent_transactions.length > 0 ? (
            data.recent_transactions.map((tx, idx) => (
              <TransactionCard
                key={tx.id}
                tx={tx}
                currency={currency}
                showDivider={idx < data.recent_transactions.length - 1}
                onPress={onEditTransaction}
              />
            ))
          ) : (
            <Text style={styles.emptyHint}>No transactions in this date range.</Text>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 32,
    gap: 18,
  },
  headerBlock: {
    gap: 2,
  },
  greeting: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.7,
  },
  periodText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: "500",
  },
  heroCard: {
    backgroundColor: COLORS.obsidian,
    borderRadius: 24,
    padding: 20,
    overflow: "hidden",
    shadowColor: "#111318",
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  heroGlow: {
    position: "absolute",
    right: -40,
    top: -40,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "rgba(37, 99, 235, 0.22)",
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  heroOverline: {
    color: "#9CA3AF",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },
  heroPacePill: {
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroPaceText: {
    color: "#E5E7EB",
    fontSize: 11,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  heroBalance: {
    color: "#FFFFFF",
    fontSize: 34,
    fontWeight: "800",
    letterSpacing: -1,
    marginTop: 8,
    fontVariant: ["tabular-nums"],
  },
  heroDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.1)",
    marginVertical: 16,
  },
  heroStatsRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  heroStatCol: {
    flex: 1,
    gap: 4,
  },
  heroVerticalSep: {
    width: 1,
    height: 34,
    backgroundColor: "rgba(255,255,255,0.1)",
    marginHorizontal: 14,
  },
  heroStatLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  heroStatLabel: {
    color: "#9CA3AF",
    fontSize: 12,
    fontWeight: "500",
  },
  heroStatVal: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  heroBudgetWrap: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
    gap: 6,
  },
  heroBudgetLabel: {
    color: "#9CA3AF",
    fontSize: 11.5,
  },
  heroBudgetPct: {
    color: "#FFFFFF",
    fontSize: 11.5,
    fontWeight: "700",
  },
  heroTrack: {
    height: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.14)",
    overflow: "hidden",
  },
  heroFill: {
    height: "100%",
    borderRadius: 999,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 18,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
    gap: 14,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  cardSub: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 1,
  },
  miniSegmented: {
    flexDirection: "row",
    backgroundColor: COLORS.surfaceMuted,
    padding: 3,
    borderRadius: 10,
    gap: 2,
  },
  miniSegBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  miniSegActive: {
    backgroundColor: COLORS.surface,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  miniSegText: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontWeight: "600",
  },
  miniSegTextActive: {
    color: COLORS.text,
    fontWeight: "700",
  },
  catList: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 14,
    gap: 13,
  },
  catRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  catIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  catName: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: "600",
  },
  catAmt: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  progressTrack: {
    height: 5,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 999,
    overflow: "hidden",
    marginTop: 5,
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  catItems: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 3,
  },
  sectionHeading: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  seeAllLink: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: "600",
  },
  walletCard: {
    width: 148,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 14,
    gap: 6,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  walletStripe: {
    width: 24,
    height: 4,
    borderRadius: 2,
    marginBottom: 4,
  },
  walletName: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: "600",
  },
  walletAmount: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  walletMeta: {
    color: COLORS.textDim,
    fontSize: 11,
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
  emptyHint: {
    color: COLORS.textDim,
    fontSize: 13,
    textAlign: "center",
    paddingVertical: 28,
  },
});
