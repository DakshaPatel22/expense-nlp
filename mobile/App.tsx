import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { api, initApiConfig, setStoredToken } from "./src/api";
import type {
  DashboardAnalytics,
  DatePreset,
  Granularity,
  PaymentMethod,
  Transaction,
  TransactionType,
  User,
} from "./src/types";
import { COLORS, todayIso } from "./src/theme";
import { AuthScreen } from "./src/screens/AuthScreen";
import { DashboardScreen } from "./src/screens/DashboardScreen";
import { TransactionsScreen } from "./src/screens/TransactionsScreen";
import { PaymentMethodsScreen } from "./src/screens/PaymentMethodsScreen";
import { AccountScreen } from "./src/screens/AccountScreen";
import { TransactionModal } from "./src/components/TransactionModal";

type Tab = "dashboard" | "transactions" | "methods" | "account";

function MainApp() {
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);
  const [tab, setTab] = useState<Tab>("dashboard");

  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [dashboard, setDashboard] = useState<DashboardAnalytics | null>(null);
  const [dashLoading, setDashLoading] = useState(false);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [txLoading, setTxLoading] = useState(false);

  const [preset, setPreset] = useState<DatePreset>("last_30_days");
  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState(todayIso());
  const [granularity, setGranularity] = useState<Granularity>("auto");

  const [search, setSearch] = useState("");
  const [txTypeFilter, setTxTypeFilter] = useState<TransactionType | "">("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [pmFilter, setPmFilter] = useState<number | "">("");

  const [modalVisible, setModalVisible] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const { token } = await initApiConfig();
        if (token) {
          const me = await api.me();
          setUser(me);
        }
      } catch {
        await setStoredToken(null);
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  const loadPaymentMethods = useCallback(async () => {
    if (!user) return;
    try {
      const methods = await api.listPaymentMethods();
      setPaymentMethods(methods);
    } catch {
      // ignore
    }
  }, [user]);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setDashLoading(true);
    try {
      const data = await api.getDashboardAnalytics({
        preset,
        start_date: preset === "custom" ? startDate : undefined,
        end_date: preset === "custom" ? endDate : undefined,
        granularity,
      });
      setDashboard(data);
    } catch {
      // ignore
    } finally {
      setDashLoading(false);
    }
  }, [user, preset, startDate, endDate, granularity]);

  const loadTransactions = useCallback(async () => {
    if (!user) return;
    setTxLoading(true);
    try {
      const list = await api.listTransactions({
        preset,
        start_date: preset === "custom" ? startDate : undefined,
        end_date: preset === "custom" ? endDate : undefined,
        type: txTypeFilter,
        category: categoryFilter || undefined,
        payment_method_id: pmFilter,
        search: search.trim() || undefined,
      });
      setTransactions(list);
    } catch {
      // ignore
    } finally {
      setTxLoading(false);
    }
  }, [user, preset, startDate, endDate, txTypeFilter, categoryFilter, pmFilter, search]);

  useEffect(() => {
    if (user) loadPaymentMethods();
  }, [user, loadPaymentMethods]);

  useEffect(() => {
    if (user) loadDashboard();
  }, [user, loadDashboard]);

  useEffect(() => {
    if (user && tab === "transactions") loadTransactions();
  }, [user, tab, loadTransactions]);

  function refreshAll() {
    loadDashboard();
    if (tab === "transactions") loadTransactions();
  }

  async function handleLogout() {
    await setStoredToken(null);
    setUser(null);
    setDashboard(null);
    setTransactions([]);
    setPaymentMethods([]);
  }

  if (booting) {
    return (
      <View style={styles.bootWrap}>
        <ActivityIndicator size="large" color={COLORS.obsidian} />
        <Text style={styles.bootText}>Loading SmartSpend...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <AuthScreen onAuthenticated={setUser} />
      </SafeAreaView>
    );
  }

  const initials = user.full_name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      {/* Clean Editorial Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <View style={styles.brandDot}>
            <Text style={styles.brandMark}>₹</Text>
          </View>
          <Text style={styles.brandTitle}>SmartSpend</Text>
        </View>

        <TouchableOpacity style={styles.avatarPill} onPress={() => setTab("account")}>
          <Text style={styles.avatarText}>{initials || "U"}</Text>
        </TouchableOpacity>
      </View>

      <View style={{ flex: 1 }}>
        {tab === "dashboard" && (
          <DashboardScreen
            user={user}
            data={dashboard}
            loading={dashLoading}
            preset={preset}
            startDate={startDate}
            endDate={endDate}
            granularity={granularity}
            onPresetChange={setPreset}
            onCustomChange={(s, e) => {
              setStartDate(s);
              setEndDate(e);
            }}
            onGranularityChange={setGranularity}
            onRefresh={loadDashboard}
            onEditTransaction={(tx) => {
              setEditingTx(tx);
              setModalVisible(true);
            }}
            onOpenAllTransactions={() => setTab("transactions")}
          />
        )}

        {tab === "transactions" && (
          <TransactionsScreen
            transactions={transactions}
            paymentMethods={paymentMethods}
            currency={user.currency || "INR"}
            loading={txLoading}
            preset={preset}
            startDate={startDate}
            endDate={endDate}
            search={search}
            txTypeFilter={txTypeFilter}
            categoryFilter={categoryFilter}
            pmFilter={pmFilter}
            onPresetChange={setPreset}
            onCustomChange={(s, e) => {
              setStartDate(s);
              setEndDate(e);
            }}
            onSearchChange={setSearch}
            onTypeFilterChange={setTxTypeFilter}
            onCategoryFilterChange={setCategoryFilter}
            onPmFilterChange={setPmFilter}
            onRefresh={loadTransactions}
            onEdit={(tx) => {
              setEditingTx(tx);
              setModalVisible(true);
            }}
          />
        )}

        {tab === "methods" && (
          <PaymentMethodsScreen
            paymentMethods={paymentMethods}
            onChanged={() => {
              loadPaymentMethods();
              refreshAll();
            }}
          />
        )}

        {tab === "account" && (
          <AccountScreen
            user={user}
            onUserUpdated={setUser}
            onLogout={handleLogout}
          />
        )}
      </View>

      {/* Clean Minimal Bottom Navigation */}
      <View style={styles.tabBar}>
        <TouchableOpacity style={styles.tabBtn} onPress={() => setTab("dashboard")}>
          <Ionicons
            name={tab === "dashboard" ? "pie-chart" : "pie-chart-outline"}
            size={21}
            color={tab === "dashboard" ? COLORS.obsidian : COLORS.textDim}
          />
          <Text style={[styles.tabLabel, tab === "dashboard" && styles.tabLabelActive]}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabBtn} onPress={() => setTab("transactions")}>
          <Ionicons
            name={tab === "transactions" ? "list" : "list-outline"}
            size={22}
            color={tab === "transactions" ? COLORS.obsidian : COLORS.textDim}
          />
          <Text style={[styles.tabLabel, tab === "transactions" && styles.tabLabelActive]}>
            Activity
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.addBtn}
          onPress={() => {
            setEditingTx(null);
            setModalVisible(true);
          }}
        >
          <Ionicons name="add" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabBtn} onPress={() => setTab("methods")}>
          <Ionicons
            name={tab === "methods" ? "wallet" : "wallet-outline"}
            size={21}
            color={tab === "methods" ? COLORS.obsidian : COLORS.textDim}
          />
          <Text style={[styles.tabLabel, tab === "methods" && styles.tabLabelActive]}>Cards</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabBtn} onPress={() => setTab("account")}>
          <Ionicons
            name={tab === "account" ? "person" : "person-outline"}
            size={20}
            color={tab === "account" ? COLORS.obsidian : COLORS.textDim}
          />
          <Text style={[styles.tabLabel, tab === "account" && styles.tabLabelActive]}>Account</Text>
        </TouchableOpacity>
      </View>

      <TransactionModal
        visible={modalVisible}
        editing={editingTx}
        paymentMethods={paymentMethods}
        currency={user.currency || "INR"}
        onClose={() => setModalVisible(false)}
        onSaved={refreshAll}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <MainApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  bootWrap: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  bootText: {
    color: COLORS.textMuted,
    fontSize: 13.5,
    fontWeight: "500",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 10,
    backgroundColor: COLORS.bg,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brandDot: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: COLORS.obsidian,
    alignItems: "center",
    justifyContent: "center",
  },
  brandMark: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  brandTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  avatarPill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
  },
  tabBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    paddingBottom: 8,
    paddingHorizontal: 8,
  },
  tabBtn: {
    flex: 1,
    alignItems: "center",
    gap: 3,
  },
  tabLabel: {
    color: COLORS.textDim,
    fontSize: 10.5,
    fontWeight: "600",
  },
  tabLabelActive: {
    color: COLORS.obsidian,
    fontWeight: "700",
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.obsidian,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 6,
    shadowColor: "#111318",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
});
