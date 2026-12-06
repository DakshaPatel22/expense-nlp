import React, { useEffect, useState } from "react";
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../api";
import type { Allocation, PaymentMethod, Transaction, TransactionType } from "../types";
import {
  ALL_CATEGORIES,
  COLORS,
  formatMoney,
  getCategoryColor,
  getCategoryTint,
  todayIso,
  yesterdayIso,
} from "../theme";

interface Props {
  visible: boolean;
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
  visible,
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

  const [preview, setPreview] = useState<{ ai_source: string; allocations: Allocation[] } | null>(
    null,
  );
  const [analyzing, setAnalyzing] = useState(false);

  const [manualOverride, setManualOverride] = useState(false);
  const [manualRows, setManualRows] = useState<
    { category: string; itemsText: string; allocated_amount: string }[]
  >([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setError("");
    if (editing) {
      setAmount(String(editing.amount));
      setTxType(editing.type);
      setTxDate(editing.tx_date);
      setPaymentMethodId(editing.payment_method_id ?? paymentMethods[0]?.id ?? 0);
      setNotes(editing.notes);
      setPreview({ ai_source: editing.ai_source, allocations: editing.allocations });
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
  }, [visible, editing, paymentMethods]);

  useEffect(() => {
    if (!visible || manualOverride) return;
    const num = Number(amount);
    if (!num || num <= 0 || !notes.trim()) return;

    const timer = setTimeout(async () => {
      setAnalyzing(true);
      try {
        const res = await api.previewCategorization({ amount: num, type: txType, notes });
        setPreview({ ai_source: res.ai_source, allocations: res.allocations });
      } catch {
        // ignore transient error
      } finally {
        setAnalyzing(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [visible, amount, txType, notes, manualOverride]);

  async function runAnalyzeNow() {
    const num = Number(amount) || 100;
    setAnalyzing(true);
    try {
      const res = await api.previewCategorization({ amount: num, type: txType, notes });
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

  function handleDelete() {
    if (!editing) return;
    Alert.alert("Delete transaction", `Remove "${editing.notes || editing.primary_category}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await api.deleteTransaction(editing.id);
          onSaved();
          onClose();
        },
      },
    ]);
  }

  async function handleSave() {
    setError("");
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setError("Enter a valid amount greater than 0.");
      return;
    }
    if (!paymentMethodId) {
      setError("Select a payment method.");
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
      setError("Include at least one category allocation above 0.");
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
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.sheet}>
          <View style={styles.grabber} />
          <View style={styles.header}>
            <Text style={styles.title}>
              {editing ? "Edit transaction" : "New transaction"}
            </Text>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Ionicons name="close" size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {error ? <Text style={styles.errorBox}>{error}</Text> : null}

            {/* Segmented Debit / Credit */}
            <View style={styles.segmented}>
              <TouchableOpacity
                style={[styles.segBtn, txType === "debit" && styles.segActive]}
                onPress={() => setTxType("debit")}
              >
                <Text style={[styles.segText, txType === "debit" && styles.segTextActive]}>
                  Expense
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.segBtn, txType === "credit" && styles.segActive]}
                onPress={() => setTxType("credit")}
              >
                <Text style={[styles.segText, txType === "credit" && styles.segTextActive]}>
                  Income
                </Text>
              </TouchableOpacity>
            </View>

            {/* Hero Centered Amount Input */}
            <View style={styles.amountStage}>
              <Text style={styles.currencyPrefix}>₹</Text>
              <TextInput
                style={styles.heroAmountInput}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={COLORS.textDim}
                value={amount}
                onChangeText={setAmount}
              />
            </View>

            {/* Date Row */}
            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Date</Text>
                <View style={{ flexDirection: "row", gap: 6 }}>
                  <TouchableOpacity style={styles.tinyChip} onPress={() => setTxDate(todayIso())}>
                    <Text style={styles.tinyChipText}>Today</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.tinyChip} onPress={() => setTxDate(yesterdayIso())}>
                    <Text style={styles.tinyChipText}>Yesterday</Text>
                  </TouchableOpacity>
                </View>
              </View>
              <TextInput
                style={styles.input}
                value={txDate}
                onChangeText={setTxDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={COLORS.textDim}
              />
            </View>

            {/* Payment Method */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Payment method</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
                {paymentMethods.map((pm) => {
                  const selected = pm.id === paymentMethodId;
                  return (
                    <TouchableOpacity
                      key={pm.id}
                      style={[
                        styles.pmChip,
                        selected && { backgroundColor: COLORS.obsidian, borderColor: COLORS.obsidian },
                      ]}
                      onPress={() => setPaymentMethodId(pm.id)}
                    >
                      <View style={[styles.dot, { backgroundColor: pm.color }]} />
                      <Text style={[styles.pmChipText, selected && { color: "#FFFFFF" }]}>
                        {pm.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Natural Language Notes */}
            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>What was this for?</Text>
                <TouchableOpacity
                  style={styles.analyzeBtn}
                  onPress={runAnalyzeNow}
                  disabled={analyzing || !notes.trim()}
                >
                  <Ionicons name="sparkles" size={12} color={COLORS.accent} />
                  <Text style={styles.analyzeText}>{analyzing ? "Splitting..." : "Auto-split"}</Text>
                </TouchableOpacity>
              </View>
              <TextInput
                style={[styles.input, { minHeight: 74, textAlignVertical: "top" }]}
                multiline
                placeholder="e.g. Purchased paneer, shampoo, cooking oil, and bread from Zepto for ₹450."
                placeholderTextColor={COLORS.textDim}
                value={notes}
                onChangeText={setNotes}
              />

              {!editing && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6, marginTop: 8 }}
                >
                  {SAMPLE_PROMPTS.map((sample, idx) => (
                    <TouchableOpacity
                      key={idx}
                      style={styles.tinyChip}
                      onPress={() => {
                        setNotes(sample);
                        if (!amount) {
                          const m = sample.match(/₹(\d+)/);
                          setAmount(m ? m[1] : "350");
                        }
                      }}
                    >
                      <Text style={styles.tinyChipText}>Sample {idx + 1}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>

            {/* AI Category Split Card */}
            {(preview || analyzing) && !manualOverride && (
              <View style={styles.aiCard}>
                <View style={styles.labelRow}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Ionicons name="sparkles" size={14} color={COLORS.accent} />
                    <Text style={styles.aiTitle}>
                      {preview?.ai_source === "gemini" ? "Gemini AI split" : "Smart item split"}
                    </Text>
                  </View>
                  <TouchableOpacity style={styles.tinyChip} onPress={enableManualEdit}>
                    <Text style={styles.tinyChipText}>Edit split</Text>
                  </TouchableOpacity>
                </View>

                {/* Stacked Proportional Bar */}
                {preview && preview.allocations.length > 0 && (
                  <View style={styles.stackedBar}>
                    {preview.allocations.map((a, idx) => (
                      <View
                        key={idx}
                        style={{
                          flex: Math.max(5, a.percentage),
                          backgroundColor: getCategoryColor(a.category),
                        }}
                      />
                    ))}
                  </View>
                )}

                {preview?.allocations.map((alloc, i) => (
                  <View
                    key={i}
                    style={[
                      styles.allocRowCard,
                      { backgroundColor: getCategoryTint(alloc.category) },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <View
                          style={[styles.dot, { backgroundColor: getCategoryColor(alloc.category) }]}
                        />
                        <Text style={styles.allocCat}>{alloc.category}</Text>
                      </View>
                      {alloc.items.length > 0 && (
                        <Text style={styles.allocItems}>{alloc.items.join(", ")}</Text>
                      )}
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={styles.allocAmt}>
                        {formatMoney(alloc.allocated_amount, currency)}
                      </Text>
                      <Text style={styles.allocPct}>{alloc.percentage}%</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {/* Manual Split Override */}
            {manualOverride && (
              <View style={styles.aiCard}>
                <View style={styles.labelRow}>
                  <Text style={styles.aiTitle}>Custom split</Text>
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    <TouchableOpacity
                      style={styles.tinyChip}
                      onPress={() =>
                        setManualRows((prev) => [
                          ...prev,
                          { category: "Other", itemsText: "", allocated_amount: "0" },
                        ])
                      }
                    >
                      <Text style={styles.tinyChipText}>+ Row</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.tinyChip}
                      onPress={() => setManualOverride(false)}
                    >
                      <Text style={styles.tinyChipText}>Use AI</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {manualRows.map((row, idx) => (
                  <View key={idx} style={styles.manualRow}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                      {ALL_CATEGORIES.map((c) => (
                        <TouchableOpacity
                          key={c}
                          style={[
                            styles.tinyChip,
                            row.category === c && {
                              borderColor: getCategoryColor(c),
                              backgroundColor: COLORS.obsidian,
                            },
                          ]}
                          onPress={() =>
                            setManualRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, category: c } : r)),
                            )
                          }
                        >
                          <Text
                            style={[
                              styles.tinyChipText,
                              row.category === c && { color: "#FFFFFF" },
                            ]}
                          >
                            {c}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      <TextInput
                        style={[styles.input, { flex: 1.5, paddingVertical: 8 }]}
                        placeholder="Items (comma-sep)"
                        placeholderTextColor={COLORS.textDim}
                        value={row.itemsText}
                        onChangeText={(v) =>
                          setManualRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, itemsText: v } : r)),
                          )
                        }
                      />
                      <TextInput
                        style={[styles.input, { flex: 1, paddingVertical: 8 }]}
                        keyboardType="decimal-pad"
                        value={row.allocated_amount}
                        onChangeText={(v) =>
                          setManualRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, allocated_amount: v } : r)),
                          )
                        }
                      />
                    </View>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            {editing && (
              <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
                <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.saveBtn, saving && { opacity: 0.6 }]}
              onPress={handleSave}
              disabled={saving}
            >
              <Text style={styles.saveText}>
                {saving ? "Saving..." : editing ? "Save changes" : "Save transaction"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(17, 19, 24, 0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: "93%",
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 22,
  },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.borderStrong,
    alignSelf: "center",
    marginBottom: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  title: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    gap: 16,
    paddingBottom: 16,
  },
  errorBox: {
    backgroundColor: COLORS.dangerSoft,
    color: COLORS.danger,
    padding: 10,
    borderRadius: 12,
    fontSize: 13,
    fontWeight: "500",
  },
  segmented: {
    flexDirection: "row",
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: "center",
  },
  segActive: {
    backgroundColor: COLORS.surface,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 1,
  },
  segText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: "600",
  },
  segTextActive: {
    color: COLORS.text,
    fontWeight: "700",
  },
  amountStage: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    gap: 4,
  },
  currencyPrefix: {
    color: COLORS.textMuted,
    fontSize: 28,
    fontWeight: "700",
  },
  heroAmountInput: {
    color: COLORS.text,
    fontSize: 44,
    fontWeight: "800",
    letterSpacing: -1.5,
    minWidth: 70,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: "600",
  },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  input: {
    backgroundColor: COLORS.bg,
    borderRadius: 13,
    paddingHorizontal: 13,
    paddingVertical: 11,
    color: COLORS.text,
    fontSize: 14,
  },
  tinyChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: "transparent",
  },
  tinyChipText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "600",
  },
  pmChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pmChipText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: "600",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  analyzeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.accentSoft,
  },
  analyzeText: {
    color: COLORS.accent,
    fontSize: 11.5,
    fontWeight: "700",
  },
  aiCard: {
    backgroundColor: COLORS.surfaceTint,
    borderRadius: 16,
    padding: 13,
    gap: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  aiTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  stackedBar: {
    height: 6,
    borderRadius: 999,
    overflow: "hidden",
    flexDirection: "row",
    gap: 2,
  },
  allocRowCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 12,
    gap: 10,
  },
  allocCat: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "600",
  },
  allocItems: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    marginLeft: 14,
    marginTop: 2,
  },
  allocAmt: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  allocPct: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  manualRow: {
    gap: 6,
    padding: 9,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  deleteBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.dangerSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.obsidian,
  },
  saveText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 15,
  },
});
