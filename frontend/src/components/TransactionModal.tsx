import { useEffect, useState, type FormEvent } from "react";
import { Sparkles, X, SlidersHorizontal, Wand2 } from "lucide-react";
import { api } from "../api";
import type {
  Allocation,
  PaymentMethod,
  Transaction,
  TransactionType,
} from "../types";
import { ALL_CATEGORIES, formatMoney, getCategoryColor, todayIso } from "../utils/format";

interface Props {
  open: boolean;
  editing: Transaction | null;
  paymentMethods: PaymentMethod[];
  currency: string;
  onClose: () => void;
  onSaved: () => void;
}

const SAMPLE_PROMPTS = [
  "Paid ₹120 for a Zepto order containing paneer, shampoo, and oil.",
  "Purchased paneer, shampoo, cooking oil, and bread from Zepto for ₹450.",
  "Swiggy dinner biryani and coke",
  "Uber ride to office and metro card recharge",
];

export function TransactionModal({
  open,
  editing,
  paymentMethods,
  currency,
  onClose,
  onSaved,
}: Props) {
  const [amount, setAmount] = useState("");
  const [txType, setTxType] = useState<TransactionType>("debit");
  const [txDate, setTxDate] = useState(todayIso());
  const [paymentMethodId, setPaymentMethodId] = useState<number>(paymentMethods[0]?.id ?? 0);
  const [notes, setNotes] = useState("");

  const [preview, setPreview] = useState<{
    ai_source: string;
    allocations: Allocation[];
  } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const [manualOverride, setManualOverride] = useState(false);
  const [manualRows, setManualRows] = useState<
    { category: string; itemsText: string; allocated_amount: string }[]
  >([]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (editing) {
      setAmount(String(editing.amount));
      setTxType(editing.type);
      setTxDate(editing.tx_date);
      setPaymentMethodId(editing.payment_method_id ?? paymentMethods[0]?.id ?? 0);
      setNotes(editing.notes);
      setPreview({
        ai_source: editing.ai_source,
        allocations: editing.allocations,
      });
      setManualOverride(false);
      setManualRows(
        editing.allocations.map((a) => ({
          category: a.category,
          itemsText: a.items.join(", "),
          allocated_amount: String(a.allocated_amount),
        })),
      );
    } else {
      setAmount("");
      setTxType("debit");
      setTxDate(todayIso());
      setPaymentMethodId(paymentMethods[0]?.id ?? 0);
      setNotes("");
      setPreview(null);
      setManualOverride(false);
      setManualRows([]);
    }
  }, [open, editing, paymentMethods]);

  // Live debounced AI preview when user enters notes & amount
  useEffect(() => {
    if (!open || manualOverride) return;
    const num = Number(amount);
    if (!num || num <= 0 || !notes.trim()) {
      return;
    }

    const timer = window.setTimeout(async () => {
      setAnalyzing(true);
      try {
        const res = await api.previewCategorization({
          amount: num,
          type: txType,
          notes,
        });
        setPreview({
          ai_source: res.ai_source,
          allocations: res.allocations,
        });
      } catch {
        // ignore transient preview failures
      } finally {
        setAnalyzing(false);
      }
    }, 400);

    return () => window.clearTimeout(timer);
  }, [open, amount, txType, notes, manualOverride]);

  if (!open) return null;

  async function runAnalyzeNow() {
    const num = Number(amount) || 100;
    setAnalyzing(true);
    try {
      const res = await api.previewCategorization({
        amount: num,
        type: txType,
        notes,
      });
      setPreview({ ai_source: res.ai_source, allocations: res.allocations });
      setManualOverride(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not analyze notes");
    } finally {
      setAnalyzing(false);
    }
  }

  function enableManualEdit() {
    const source = preview?.allocations?.length
      ? preview.allocations
      : [
          {
            category: txType === "credit" ? "Salary & Income" : "Other",
            items: [],
            allocated_amount: Number(amount) || 0,
            percentage: 100,
          },
        ];
    setManualRows(
      source.map((a) => ({
        category: a.category,
        itemsText: a.items.join(", "),
        allocated_amount: String(a.allocated_amount),
      })),
    );
    setManualOverride(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setError("Please enter a valid transaction amount greater than 0.");
      return;
    }
    if (!paymentMethodId) {
      setError("Please select a payment method.");
      return;
    }

    const customAllocations = manualOverride
      ? manualRows
          .filter((r) => Number(r.allocated_amount) > 0)
          .map((r) => ({
            category: r.category,
            items: r.itemsText
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
            allocated_amount: Number(r.allocated_amount),
          }))
      : undefined;

    if (manualOverride && (!customAllocations || customAllocations.length === 0)) {
      setError("Please provide at least one allocation with an amount greater than 0.");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await api.updateTransaction(editing.id, {
          amount: numAmount,
          type: txType,
          tx_date: txDate,
          payment_method_id: paymentMethodId,
          notes,
          allocations: customAllocations,
          reanalyze: !manualOverride && notes.trim().length > 0,
        });
      } else {
        await api.createTransaction({
          amount: numAmount,
          type: txType,
          tx_date: txDate,
          payment_method_id: paymentMethodId,
          notes,
          allocations: customAllocations,
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save transaction");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 16,
          }}
        >
          <h2 style={{ margin: 0, fontSize: "1.15rem" }}>
            {editing ? "Edit Transaction" : "Record Transaction"}
          </h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <div className="alert-error" style={{ marginBottom: 12 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-grid">
          <div className="segmented">
            <button
              type="button"
              className={txType === "debit" ? "active-debit" : ""}
              onClick={() => setTxType("debit")}
            >
              Expense (Debit)
            </button>
            <button
              type="button"
              className={txType === "credit" ? "active-credit" : ""}
              onClick={() => setTxType("credit")}
            >
              Income (Credit)
            </button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label className="field-label">Amount (₹)</label>
              <input
                className="input"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="450"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="field-label">Date</label>
              <input
                className="input"
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className="field-label">Payment Method</label>
            <select
              className="select"
              value={paymentMethodId}
              onChange={(e) => setPaymentMethodId(Number(e.target.value))}
            >
              {paymentMethods.map((pm) => (
                <option key={pm.id} value={pm.id}>
                  {pm.name} ({pm.base_type})
                </option>
              ))}
            </select>
          </div>

          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 6,
              }}
            >
              <label className="field-label" style={{ margin: 0 }}>
                Natural Language Notes (AI Auto-Categorizes)
              </label>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={runAnalyzeNow}
                disabled={analyzing || !notes.trim()}
              >
                <Wand2 size={13} />
                {analyzing ? "Analyzing..." : "Analyze"}
              </button>
            </div>
            <textarea
              className="textarea"
              rows={3}
              placeholder="e.g. Purchased paneer, shampoo, cooking oil, and bread from Zepto for ₹450."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            {!editing && (
              <div className="chip-row" style={{ marginTop: 8 }}>
                {SAMPLE_PROMPTS.map((sample, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="chip"
                    style={{ fontSize: "0.72rem", padding: "4px 9px" }}
                    onClick={() => {
                      setNotes(sample);
                      if (!amount) {
                        const m = sample.match(/₹(\d+)/);
                        setAmount(m ? m[1] : "350");
                      }
                    }}
                  >
                    Try example {idx + 1}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* AI Category Split Preview */}
          {(preview || analyzing) && !manualOverride && (
            <div className="ai-box">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.84rem", fontWeight: 600 }}>
                  <Sparkles size={15} color="#818cf8" />
                  <span>
                    AI Category Split{" "}
                    <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>
                      ({preview?.ai_source === "gemini" ? "Gemini AI" : "Smart Local NLP"})
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={enableManualEdit}
                >
                  <SlidersHorizontal size={12} />
                  Customize
                </button>
              </div>

              {analyzing && !preview ? (
                <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                  Detecting items and allocating categories...
                </div>
              ) : (
                <div style={{ display: "grid", gap: 8 }}>
                  {preview?.allocations.map((alloc, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        background: "rgba(8, 13, 26, 0.55)",
                        padding: "8px 10px",
                        borderRadius: 10,
                      }}
                    >
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: "0.84rem", fontWeight: 600 }}>
                          <span className="dot" style={{ background: getCategoryColor(alloc.category) }} />
                          {alloc.category}
                        </div>
                        {alloc.items.length > 0 && (
                          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginLeft: 15 }}>
                            {alloc.items.join(", ")}
                          </div>
                        )}
                      </div>
                      <div style={{ textAlign: "right", fontSize: "0.85rem", fontWeight: 600 }}>
                        {formatMoney(alloc.allocated_amount, currency)}
                        <div style={{ fontSize: "0.72rem", color: "var(--text-dim)" }}>
                          {alloc.percentage}%
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Manual Split Override */}
          {manualOverride && (
            <div className="ai-box">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <span style={{ fontSize: "0.84rem", fontWeight: 600 }}>Custom Category Split</span>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      setManualRows((prev) => [
                        ...prev,
                        { category: "Other", itemsText: "", allocated_amount: "0" },
                      ])
                    }
                  >
                    + Row
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setManualOverride(false)}
                  >
                    Use AI
                  </button>
                </div>
              </div>

              <div style={{ display: "grid", gap: 8 }}>
                {manualRows.map((row, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1.2fr 1.2fr 0.8fr auto",
                      gap: 6,
                      alignItems: "center",
                    }}
                  >
                    <select
                      className="select"
                      style={{ padding: "7px 8px", fontSize: "0.8rem" }}
                      value={row.category}
                      onChange={(e) =>
                        setManualRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, category: e.target.value } : r)),
                        )
                      }
                    >
                      {ALL_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <input
                      className="input"
                      style={{ padding: "7px 8px", fontSize: "0.8rem" }}
                      placeholder="Items (comma-sep)"
                      value={row.itemsText}
                      onChange={(e) =>
                        setManualRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, itemsText: e.target.value } : r)),
                        )
                      }
                    />
                    <input
                      className="input"
                      style={{ padding: "7px 8px", fontSize: "0.8rem" }}
                      type="number"
                      step="0.01"
                      min="0"
                      value={row.allocated_amount}
                      onChange={(e) =>
                        setManualRows((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, allocated_amount: e.target.value } : r,
                          ),
                        )
                      }
                    />
                    {manualRows.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() =>
                          setManualRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : editing ? "Save Changes" : "Add Transaction"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
