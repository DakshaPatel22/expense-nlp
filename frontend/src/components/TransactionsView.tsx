import { Search, Plus } from "lucide-react";
import type { DatePreset, PaymentMethod, Transaction, TransactionType } from "../types";
import { ALL_CATEGORIES } from "../utils/format";
import { DateFilterBar } from "./DateFilterBar";
import { TransactionCard } from "./TransactionCard";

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
  onPresetChange: (preset: DatePreset) => void;
  onCustomChange: (start: string, end: string) => void;
  onSearchChange: (v: string) => void;
  onTypeFilterChange: (v: TransactionType | "") => void;
  onCategoryFilterChange: (v: string) => void;
  onPmFilterChange: (v: number | "") => void;
  onAdd: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
}

export function TransactionsView({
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
  onAdd,
  onEdit,
  onDelete,
}: Props) {
  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Transactions</h1>
          <p className="page-subtitle">
            Search, filter, edit, or inspect AI item-level allocations
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onAdd}>
          <Plus size={16} />
          Add Transaction
        </button>
      </div>

      <DateFilterBar
        preset={preset}
        startDate={startDate}
        endDate={endDate}
        onPresetChange={onPresetChange}
        onCustomChange={onCustomChange}
      />

      <div className="card" style={{ marginBottom: 16 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: 10,
          }}
        >
          <div style={{ position: "relative" }}>
            <Search
              size={15}
              color="#64748b"
              style={{ position: "absolute", left: 11, top: 12 }}
            />
            <input
              className="input"
              style={{ paddingLeft: 34 }}
              placeholder="Search notes, items (e.g. paneer)..."
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </div>

          <select
            className="select"
            value={txTypeFilter}
            onChange={(e) => onTypeFilterChange(e.target.value as TransactionType | "")}
          >
            <option value="">All Types (Debit &amp; Credit)</option>
            <option value="debit">Expenses (Debit)</option>
            <option value="credit">Income (Credit)</option>
          </select>

          <select
            className="select"
            value={categoryFilter}
            onChange={(e) => onCategoryFilterChange(e.target.value)}
          >
            <option value="">All Categories</option>
            {ALL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={pmFilter}
            onChange={(e) => onPmFilterChange(e.target.value ? Number(e.target.value) : "")}
          >
            <option value="">All Payment Methods</option>
            {paymentMethods.map((pm) => (
              <option key={pm.id} value={pm.id}>
                {pm.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div style={{ textAlign: "center", padding: 36, color: "var(--text-muted)" }}>
            Loading transactions...
          </div>
        ) : transactions.length === 0 ? (
          <div style={{ textAlign: "center", padding: 36, color: "var(--text-dim)" }}>
            No matching transactions found. Try adjusting your filters or record a new transaction.
          </div>
        ) : (
          <div className="tx-list">
            {transactions.map((tx) => (
              <TransactionCard
                key={tx.id}
                tx={tx}
                currency={currency}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
