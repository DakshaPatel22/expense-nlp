import { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  ReceiptText,
  CreditCard,
  UserCircle,
  Plus,
} from "lucide-react";
import { api, getStoredToken, setStoredToken } from "./api";
import type {
  DashboardAnalytics,
  DatePreset,
  Granularity,
  PaymentMethod,
  Transaction,
  TransactionType,
  User,
} from "./types";
import { todayIso } from "./utils/format";
import { AuthScreen } from "./components/AuthScreen";
import { DashboardView } from "./components/DashboardView";
import { TransactionsView } from "./components/TransactionsView";
import { PaymentMethodsView } from "./components/PaymentMethodsView";
import { AccountView } from "./components/AccountView";
import { TransactionModal } from "./components/TransactionModal";

type Tab = "dashboard" | "transactions" | "methods" | "account";

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tab, setTab] = useState<Tab>("dashboard");

  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [dashboard, setDashboard] = useState<DashboardAnalytics | null>(null);
  const [dashLoading, setDashLoading] = useState(false);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [txLoading, setTxLoading] = useState(false);

  // Shared Date Range Filters
  const [preset, setPreset] = useState<DatePreset>("last_30_days");
  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState(todayIso());
  const [granularity, setGranularity] = useState<Granularity>("auto");

  // Transaction History Filters
  const [search, setSearch] = useState("");
  const [txTypeFilter, setTxTypeFilter] = useState<TransactionType | "">("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [pmFilter, setPmFilter] = useState<number | "">("");

  // Add / Edit Transaction Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    api
      .me()
      .then(setUser)
      .catch(() => setStoredToken(null))
      .finally(() => setCheckingAuth(false));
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
    } finally {
      setTxLoading(false);
    }
  }, [user, preset, startDate, endDate, txTypeFilter, categoryFilter, pmFilter, search]);

  useEffect(() => {
    if (user) {
      loadPaymentMethods();
    }
  }, [user, loadPaymentMethods]);

  useEffect(() => {
    if (user) {
      loadDashboard();
    }
  }, [user, loadDashboard]);

  useEffect(() => {
    if (user && tab === "transactions") {
      loadTransactions();
    }
  }, [user, tab, loadTransactions]);

  function refreshAllData() {
    loadDashboard();
    if (tab === "transactions") {
      loadTransactions();
    }
  }

  async function handleDeleteTransaction(tx: Transaction) {
    if (!window.confirm(`Delete transaction "${tx.notes || tx.primary_category}"?`)) {
      return;
    }
    await api.deleteTransaction(tx.id);
    refreshAllData();
  }

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
    setDashboard(null);
    setTransactions([]);
    setPaymentMethods([]);
  }

  if (checkingAuth) {
    return (
      <div className="auth-wrapper">
        <div style={{ color: "var(--text-muted)" }}>Loading SmartSpend AI...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={(u) => setUser(u)} />;
  }

  const navItems: { id: Tab; label: string; icon: JSX.Element }[] = [
    { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard size={18} /> },
    { id: "transactions", label: "Transactions", icon: <ReceiptText size={18} /> },
    { id: "methods", label: "Payment Methods", icon: <CreditCard size={18} /> },
    { id: "account", label: "Account", icon: <UserCircle size={18} /> },
  ];

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">₹</div>
          <div>
            <div className="brand-title">SmartSpend AI</div>
            <div className="brand-sub">Personal Finance</div>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditingTx(null);
            setModalOpen(true);
          }}
        >
          <Plus size={16} />
          New Transaction
        </button>

        <nav className="nav-list">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${tab === item.id ? "active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div style={{ fontSize: "0.84rem", fontWeight: 600 }}>{user.full_name}</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", wordBreak: "break-all" }}>
            {user.email}
          </div>
        </div>
      </aside>

      {/* Mobile Topbar + Main Content */}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <header className="mobile-topbar">
          <div className="brand" style={{ padding: 0 }}>
            <div className="brand-icon" style={{ width: 32, height: 32, borderRadius: 10 }}>
              ₹
            </div>
            <div>
              <div className="brand-title" style={{ fontSize: "0.98rem" }}>
                SmartSpend AI
              </div>
              <div className="brand-sub">{user.full_name}</div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
          >
            <Plus size={15} />
            Add
          </button>
        </header>

        <main className="main-area">
          {tab === "dashboard" && (
            <DashboardView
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
              onAddTransaction={() => {
                setEditingTx(null);
                setModalOpen(true);
              }}
              onEditTransaction={(tx) => {
                setEditingTx(tx);
                setModalOpen(true);
              }}
              onDeleteTransaction={handleDeleteTransaction}
              onOpenAllTransactions={() => setTab("transactions")}
            />
          )}

          {tab === "transactions" && (
            <TransactionsView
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
              onAdd={() => {
                setEditingTx(null);
                setModalOpen(true);
              }}
              onEdit={(tx) => {
                setEditingTx(tx);
                setModalOpen(true);
              }}
              onDelete={handleDeleteTransaction}
            />
          )}

          {tab === "methods" && (
            <PaymentMethodsView
              paymentMethods={paymentMethods}
              onChanged={() => {
                loadPaymentMethods();
                refreshAllData();
              }}
            />
          )}

          {tab === "account" && (
            <AccountView
              user={user}
              onUserUpdated={setUser}
              onLogout={handleLogout}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav">
        <button
          type="button"
          className={`bottom-nav-btn ${tab === "dashboard" ? "active" : ""}`}
          onClick={() => setTab("dashboard")}
        >
          <LayoutDashboard size={19} />
          <span>Home</span>
        </button>

        <button
          type="button"
          className={`bottom-nav-btn ${tab === "transactions" ? "active" : ""}`}
          onClick={() => setTab("transactions")}
        >
          <ReceiptText size={19} />
          <span>History</span>
        </button>

        <button
          type="button"
          className="bottom-fab"
          onClick={() => {
            setEditingTx(null);
            setModalOpen(true);
          }}
          aria-label="Add transaction"
        >
          <Plus size={22} />
        </button>

        <button
          type="button"
          className={`bottom-nav-btn ${tab === "methods" ? "active" : ""}`}
          onClick={() => setTab("methods")}
        >
          <CreditCard size={19} />
          <span>Cards</span>
        </button>

        <button
          type="button"
          className={`bottom-nav-btn ${tab === "account" ? "active" : ""}`}
          onClick={() => setTab("account")}
        >
          <UserCircle size={19} />
          <span>Account</span>
        </button>
      </nav>

      <TransactionModal
        open={modalOpen}
        editing={editingTx}
        paymentMethods={paymentMethods}
        currency={user.currency || "INR"}
        onClose={() => setModalOpen(false)}
        onSaved={refreshAllData}
      />
    </div>
  );
}

export default App;
