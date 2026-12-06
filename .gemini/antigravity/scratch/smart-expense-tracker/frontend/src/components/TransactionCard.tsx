import { Pencil, Trash2, Sparkles, Cpu } from "lucide-react";
import type { Transaction } from "../types";
import { formatMoney, formatShortDate, getCategoryColor } from "../utils/format";

interface Props {
  tx: Transaction;
  currency: string;
  onEdit?: (tx: Transaction) => void;
  onDelete?: (tx: Transaction) => void;
}

export function TransactionCard({ tx, currency, onEdit, onDelete }: Props) {
  const isCredit = tx.type === "credit";

  return (
    <div className="tx-item">
      <div className="tx-top">
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: "0.94rem", marginBottom: 4 }}>
            {tx.notes || tx.primary_category}
          </div>
          <div className="tx-meta">
            <span>{formatShortDate(tx.tx_date)}</span>
            <span>•</span>
            <span className="badge">
              <span className="dot" style={{ background: tx.payment_method_color }} />
              {tx.payment_method_name}
            </span>
            <span className="badge" title={`Categorized via ${tx.ai_source}`}>
              {tx.ai_source === "gemini" ? <Sparkles size={11} color="#818cf8" /> : <Cpu size={11} color="#38bdf8" />}
              {tx.ai_source === "gemini"
                ? "Gemini AI"
                : tx.ai_source === "manual"
                  ? "Custom Split"
                  : "Smart NLP"}
            </span>
          </div>
        </div>

        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div
            style={{
              fontWeight: 700,
              fontSize: "1.02rem",
              color: isCredit ? "#34d399" : "#f8fafc",
            }}
          >
            {isCredit ? "+" : "-"}
            {formatMoney(tx.amount, currency)}
          </div>
          {(onEdit || onDelete) && (
            <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", marginTop: 6 }}>
              {onEdit && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ padding: "4px 8px" }}
                  onClick={() => onEdit(tx)}
                  aria-label="Edit transaction"
                >
                  <Pencil size={13} />
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  style={{ padding: "4px 8px" }}
                  onClick={() => onDelete(tx)}
                  aria-label="Delete transaction"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {tx.allocations.length > 0 && (
        <div className="alloc-row">
          {tx.allocations.map((alloc, i) => (
            <div key={i} className="alloc-pill">
              <span className="dot" style={{ background: getCategoryColor(alloc.category) }} />
              <span style={{ fontWeight: 600 }}>{alloc.category}</span>
              {alloc.items.length > 0 && (
                <span style={{ color: "var(--text-muted)" }}>({alloc.items.join(", ")})</span>
              )}
              <span style={{ color: "#cbd5e1", fontWeight: 600 }}>
                {formatMoney(alloc.allocated_amount, currency)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
