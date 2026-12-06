import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line,
  Legend,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  CreditCard,
  Plus,
  Award,
} from "lucide-react";
import type {
  DashboardAnalytics,
  DatePreset,
  Granularity,
  Transaction,
  User,
} from "../types";
import { formatMoney, getCategoryColor } from "../utils/format";
import { DateFilterBar } from "./DateFilterBar";
import { TransactionCard } from "./TransactionCard";

interface Props {
  user: User;
  data: DashboardAnalytics | null;
  loading: boolean;
  preset: DatePreset;
  startDate: string;
  endDate: string;
  granularity: Granularity;
  onPresetChange: (preset: DatePreset) => void;
  onCustomChange: (start: string, end: string) => void;
  onGranularityChange: (g: Granularity) => void;
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (tx: Transaction) => void;
  onOpenAllTransactions: () => void;
}

export function DashboardView({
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
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onOpenAllTransactions,
}: Props) {
  const currency = user.currency || "INR";
  const summary = data?.summary;
  const activeGranularity = data?.date_range.granularity ?? "daily";

  const budgetPct =
    user.monthly_budget && user.monthly_budget > 0 && summary
      ? Math.min(100, Math.round((summary.total_expenses / user.monthly_budget) * 100))
      : null;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Financial Dashboard</h1>
          <p className="page-subtitle">
            {data?.date_range.start_date && data?.date_range.end_date
              ? `Showing ${data.date_range.start_date} to ${data.date_range.end_date}`
              : "Overview of your spending & cash flow"}
          </p>
        </div>

        <button type="button" className="btn btn-primary" onClick={onAddTransaction}>
          <Plus size={16} />
          Add Expense / Income
        </button>
      </div>

      <DateFilterBar
        preset={preset}
        startDate={startDate}
        endDate={endDate}
        onPresetChange={onPresetChange}
        onCustomChange={onCustomChange}
      />

      {loading && !data ? (
        <div className="card" style={{ textAlign: "center", padding: 40, color: "var(--text-muted)" }}>
          Loading financial analytics...
        </div>
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">
                <span>Total Income</span>
                <TrendingUp size={16} color="#34d399" />
              </div>
              <div className="kpi-value text-success">
                {formatMoney(summary?.total_income ?? 0, currency)}
              </div>
              <div className="kpi-sub">{summary?.credit_count ?? 0} credit transactions</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">
                <span>Total Expenses</span>
                <TrendingDown size={16} color="#fb7185" />
              </div>
              <div className="kpi-value text-danger">
                {formatMoney(summary?.total_expenses ?? 0, currency)}
              </div>
              <div className="kpi-sub">
                {summary?.debit_count ?? 0} debits • Avg {formatMoney(summary?.avg_daily_spend ?? 0, currency)}/day
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">
                <span>Net Cash Flow</span>
                <Wallet size={16} color="#38bdf8" />
              </div>
              <div
                className={`kpi-value ${(summary?.net_cash_flow ?? 0) >= 0 ? "text-accent" : "text-danger"}`}
              >
                {(summary?.net_cash_flow ?? 0) >= 0 ? "+" : ""}
                {formatMoney(summary?.net_cash_flow ?? 0, currency)}
              </div>
              <div className="kpi-sub">Income minus expenses</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">
                <span>Top Spend Category</span>
                <Award size={16} color="#f59e0b" />
              </div>
              <div className="kpi-value" style={{ fontSize: "1.08rem", lineHeight: 1.35 }}>
                {summary?.top_category?.category ?? "No expenses"}
              </div>
              <div className="kpi-sub">
                {summary?.top_category
                  ? `${formatMoney(summary.top_category.amount, currency)} (${summary.top_category.percentage}%)`
                  : "Record an expense to see insights"}
              </div>
            </div>
          </div>

          {/* Optional Budget Progress */}
          {budgetPct !== null && user.monthly_budget && summary && (
            <div className="card" style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.86rem", marginBottom: 8 }}>
                <span style={{ fontWeight: 600 }}>Budget Utilization (Target: {formatMoney(user.monthly_budget, currency)})</span>
                <span style={{ color: budgetPct >= 90 ? "#fb7185" : "#94a3b8", fontWeight: 600 }}>
                  {budgetPct}% used
                </span>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{
                    width: `${budgetPct}%`,
                    background:
                      budgetPct >= 90
                        ? "linear-gradient(90deg, #f43f5e, #fb7185)"
                        : "linear-gradient(90deg, #6366f1, #0ea5e9)",
                  }}
                />
              </div>
            </div>
          )}

          {/* Charts Grid */}
          <div className="charts-grid">
            {/* Pie Chart: Category Breakdown */}
            <div className="card">
              <div className="card-title">
                <span>Category-Wise Spending (Pie)</span>
                <span style={{ fontSize: "0.76rem", color: "var(--text-muted)", fontWeight: 400 }}>
                  Split-item accurate
                </span>
              </div>
              {data && data.category_breakdown.length > 0 ? (
                <div style={{ width: "100%", height: 270 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.category_breakdown}
                        dataKey="amount"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={92}
                        paddingAngle={2}
                      >
                        {data.category_breakdown.map((entry) => (
                          <Cell key={entry.category} fill={getCategoryColor(entry.category)} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: number) => formatMoney(value, currency)}
                        contentStyle={{
                          background: "#0f172a",
                          border: "1px solid rgba(148,163,184,0.25)",
                          borderRadius: 10,
                          color: "#f1f5f9",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "0.76rem" }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div style={{ padding: 48, textAlign: "center", color: "var(--text-dim)" }}>
                  No expense data for this date range.
                </div>
              )}
            </div>

            {/* Bar Chart: Comparing Expenses Across Categories */}
            <div className="card">
              <div className="card-title">
                <span>Category Comparison (Bar)</span>
              </div>
              {data && data.category_breakdown.length > 0 ? (
                <div style={{ width: "100%", height: 270 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.category_breakdown.slice(0, 7)}
                      margin={{ top: 10, right: 12, left: 0, bottom: 26 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                      <XAxis
                        dataKey="category"
                        tick={{ fill: "#94a3b8", fontSize: 11 }}
                        angle={-20}
                        textAnchor="end"
                        interval={0}
                        height={54}
                      />
                      <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                      <Tooltip
                        formatter={(value: number) => formatMoney(value, currency)}
                        contentStyle={{
                          background: "#0f172a",
                          border: "1px solid rgba(148,163,184,0.25)",
                          borderRadius: 10,
                          color: "#f1f5f9",
                        }}
                      />
                      <Bar dataKey="amount" name="Spent" radius={[6, 6, 0, 0]}>
                        {data.category_breakdown.slice(0, 7).map((entry) => (
                          <Cell key={entry.category} fill={getCategoryColor(entry.category)} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div style={{ padding: 48, textAlign: "center", color: "var(--text-dim)" }}>
                  No category expenses to compare.
                </div>
              )}
            </div>

            {/* Line Chart: Spending Trends Over Time */}
            <div className="card span-2">
              <div className="card-title">
                <span>Spending &amp; Income Trends</span>
                <div className="chip-row">
                  {(["auto", "daily", "weekly", "monthly"] as Granularity[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      className={`chip ${granularity === g ? "active" : ""}`}
                      style={{ padding: "4px 10px", fontSize: "0.74rem" }}
                      onClick={() => onGranularityChange(g)}
                    >
                      {g === "auto" ? `Auto (${activeGranularity})` : g.charAt(0).toUpperCase() + g.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              {data && data.trends.length > 0 ? (
                <div style={{ width: "100%", height: 280 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.trends} margin={{ top: 10, right: 16, left: 0, bottom: 6 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                      <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                      <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                      <Tooltip
                        formatter={(value: number) => formatMoney(value, currency)}
                        contentStyle={{
                          background: "#0f172a",
                          border: "1px solid rgba(148,163,184,0.25)",
                          borderRadius: 10,
                          color: "#f1f5f9",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "0.8rem" }} />
                      <Line
                        type="monotone"
                        dataKey="expenses"
                        name="Expenses"
                        stroke="#f43f5e"
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="income"
                        name="Income"
                        stroke="#10b981"
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div style={{ padding: 48, textAlign: "center", color: "var(--text-dim)" }}>
                  No transactions in this period.
                </div>
              )}
            </div>
          </div>

          {/* Highest Categories + Payment Method Breakdown */}
          <div className="charts-grid">
            <div className="card">
              <div className="card-title">
                <span>Highest Spending Categories</span>
              </div>
              {data && data.highest_categories.length > 0 ? (
                <div style={{ display: "grid", gap: 12 }}>
                  {data.highest_categories.map((cat) => (
                    <div key={cat.category}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "0.86rem",
                          marginBottom: 4,
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
                          <span className="dot" style={{ background: getCategoryColor(cat.category) }} />
                          <span>{cat.category}</span>
                        </div>
                        <span style={{ fontWeight: 600 }}>
                          {formatMoney(cat.amount, currency)} ({cat.percentage}%)
                        </span>
                      </div>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{
                            width: `${cat.percentage}%`,
                            background: getCategoryColor(cat.category),
                          }}
                        />
                      </div>
                      {cat.items.length > 0 && (
                        <div style={{ fontSize: "0.74rem", color: "var(--text-dim)", marginTop: 4 }}>
                          Items: {cat.items.join(", ")}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ color: "var(--text-dim)", fontSize: "0.86rem" }}>
                  No categorized expenses yet.
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-title">
                <span>Payment-Method-Wise Breakdown</span>
                <CreditCard size={16} color="#94a3b8" />
              </div>
              {data && data.payment_method_breakdown.length > 0 ? (
                <div style={{ display: "grid", gap: 12 }}>
                  {data.payment_method_breakdown.map((pm) => (
                    <div key={`${pm.payment_method_id ?? "deleted"}-${pm.name}`}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "0.86rem",
                          marginBottom: 4,
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
                          <span className="dot" style={{ background: pm.color }} />
                          <span>{pm.name}</span>
                          <span style={{ color: "var(--text-dim)", fontWeight: 400, fontSize: "0.75rem" }}>
                            ({pm.transaction_count} tx)
                          </span>
                        </div>
                        <span style={{ fontWeight: 600 }}>
                          {formatMoney(pm.debit_amount, currency)}
                        </span>
                      </div>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{ width: `${pm.percentage}%`, background: pm.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ color: "var(--text-dim)", fontSize: "0.86rem" }}>
                  No payment method activity in this range.
                </div>
              )}
            </div>
          </div>

          {/* Individual Transaction Summaries */}
          <div className="card">
            <div className="card-title">
              <span>Recent Transaction Summaries</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenAllTransactions}>
                View All
              </button>
            </div>
            {data && data.recent_transactions.length > 0 ? (
              <div className="tx-list">
                {data.recent_transactions.map((tx) => (
                  <TransactionCard
                    key={tx.id}
                    tx={tx}
                    currency={currency}
                    onEdit={onEditTransaction}
                    onDelete={onDeleteTransaction}
                  />
                ))}
              </div>
            ) : (
              <div style={{ textAlign: "center", padding: 28, color: "var(--text-dim)" }}>
                No transactions found for the selected date range.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
