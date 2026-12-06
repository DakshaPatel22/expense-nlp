import { useState, type FormEvent } from "react";
import { CreditCard, Plus, Pencil, Trash2, Check, X } from "lucide-react";
import { api } from "../api";
import type { BasePaymentType, PaymentMethod } from "../types";

const BASE_TYPES: BasePaymentType[] = [
  "UPI",
  "Credit Card",
  "Debit Card",
  "Cash",
  "Net Banking",
  "Other",
];

const COLORS = [
  "#6366f1",
  "#ec4899",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#14b8a6",
  "#f43f5e",
];

const QUICK_SUGGESTIONS = [
  { name: "HDFC Credit Card", base_type: "Credit Card" as BasePaymentType, color: "#ec4899" },
  { name: "SBI Debit Card", base_type: "Debit Card" as BasePaymentType, color: "#0ea5e9" },
  { name: "RuPay Credit Card UPI", base_type: "UPI" as BasePaymentType, color: "#14b8a6" },
  { name: "Google Pay UPI", base_type: "UPI" as BasePaymentType, color: "#6366f1" },
  { name: "PhonePe UPI", base_type: "UPI" as BasePaymentType, color: "#8b5cf6" },
];

interface Props {
  paymentMethods: PaymentMethod[];
  onChanged: () => void;
}

export function PaymentMethodsView({ paymentMethods, onChanged }: Props) {
  const [name, setName] = useState("");
  const [baseType, setBaseType] = useState<BasePaymentType>("UPI");
  const [color, setColor] = useState("#6366f1");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editBaseType, setEditBaseType] = useState<BasePaymentType>("UPI");
  const [editColor, setEditColor] = useState("#6366f1");

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setError("");
    setSaving(true);
    try {
      await api.createPaymentMethod({ name: name.trim(), base_type: baseType, color });
      setName("");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add payment method");
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickAdd(s: { name: string; base_type: BasePaymentType; color: string }) {
    setError("");
    try {
      await api.createPaymentMethod(s);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add payment method");
    }
  }

  function startEdit(pm: PaymentMethod) {
    setEditingId(pm.id);
    setEditName(pm.name);
    setEditBaseType(pm.base_type);
    setEditColor(pm.color);
    setError("");
  }

  async function saveEdit(id: number) {
    setError("");
    try {
      await api.updatePaymentMethod(id, {
        name: editName.trim(),
        base_type: editBaseType,
        color: editColor,
      });
      setEditingId(null);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update payment method");
    }
  }

  async function handleDelete(pm: PaymentMethod) {
    if (!window.confirm(`Delete "${pm.name}"? Historical transactions will still retain its name.`)) {
      return;
    }
    setError("");
    try {
      await api.deletePaymentMethod(pm.id);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete payment method");
    }
  }

  const existingLower = new Set(paymentMethods.map((m) => m.name.toLowerCase()));
  const availableSuggestions = QUICK_SUGGESTIONS.filter(
    (s) => !existingLower.has(s.name.toLowerCase()),
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Payment Methods</h1>
          <p className="page-subtitle">
            Manage predefined instruments and add your own cards or UPI apps
          </p>
        </div>
      </div>

      {error && (
        <div className="alert-error" style={{ marginBottom: 14 }}>
          {error}
        </div>
      )}

      <div className="charts-grid">
        <div className="card">
          <div className="card-title">
            <span>Add Custom Payment Method</span>
            <Plus size={16} color="#818cf8" />
          </div>
          <form onSubmit={handleCreate} className="form-grid">
            <div>
              <label className="field-label">Display Name</label>
              <input
                className="input"
                placeholder="e.g. HDFC Credit Card, Google Pay UPI"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="field-label">Instrument Type</label>
              <select
                className="select"
                value={baseType}
                onChange={(e) => setBaseType(e.target.value as BasePaymentType)}
              >
                {BASE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="field-label">Badge Color</label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: "50%",
                      background: c,
                      border: color === c ? "3px solid #fff" : "2px solid transparent",
                    }}
                    aria-label={`Select color ${c}`}
                  />
                ))}
              </div>
            </div>

            <button className="btn btn-primary" type="submit" disabled={saving}>
              <Plus size={16} />
              {saving ? "Adding..." : "Add Payment Method"}
            </button>
          </form>

          {availableSuggestions.length > 0 && (
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
              <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: 8 }}>
                Quick-add popular instruments:
              </div>
              <div className="chip-row">
                {availableSuggestions.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    className="chip"
                    onClick={() => handleQuickAdd(s)}
                  >
                    + {s.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-title">
            <span>Your Payment Instruments ({paymentMethods.length})</span>
            <CreditCard size={16} color="#94a3b8" />
          </div>

          <div className="tx-list">
            {paymentMethods.map((pm) => (
              <div key={pm.id} className="tx-item" style={{ padding: "11px 13px" }}>
                {editingId === pm.id ? (
                  <div className="form-grid" style={{ gap: 8 }}>
                    <input
                      className="input"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <select
                        className="select"
                        value={editBaseType}
                        onChange={(e) => setEditBaseType(e.target.value as BasePaymentType)}
                      >
                        {BASE_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => saveEdit(pm.id)}
                      >
                        <Check size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setEditingId(null)}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span
                        className="dot"
                        style={{ width: 12, height: 12, background: pm.color }}
                      />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: "0.92rem" }}>{pm.name}</div>
                        <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                          {pm.base_type} {pm.is_default ? "• Predefined" : "• Custom"}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => startEdit(pm)}
                        aria-label={`Edit ${pm.name}`}
                      >
                        <Pencil size={13} />
                      </button>
                      {paymentMethods.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(pm)}
                          aria-label={`Delete ${pm.name}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
