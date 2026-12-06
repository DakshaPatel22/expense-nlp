import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../api";
import type { BasePaymentType, PaymentMethod } from "../types";
import { COLORS } from "../theme";

const BASE_TYPES: BasePaymentType[] = [
  "UPI",
  "Credit Card",
  "Debit Card",
  "Cash",
  "Net Banking",
  "Other",
];

const BADGE_COLORS = [
  "#111318",
  "#2563EB",
  "#059669",
  "#DB2777",
  "#D97706",
  "#7C3AED",
  "#0891B2",
  "#E11D48",
];

const QUICK_SUGGESTIONS: { name: string; base_type: BasePaymentType; color: string }[] = [
  { name: "HDFC Credit Card", base_type: "Credit Card", color: "#DB2777" },
  { name: "SBI Debit Card", base_type: "Debit Card", color: "#2563EB" },
  { name: "RuPay Credit Card UPI", base_type: "UPI", color: "#0891B2" },
  { name: "Google Pay UPI", base_type: "UPI", color: "#059669" },
  { name: "PhonePe UPI", base_type: "UPI", color: "#7C3AED" },
];

interface Props {
  paymentMethods: PaymentMethod[];
  onChanged: () => void;
}

export function PaymentMethodsScreen({ paymentMethods, onChanged }: Props) {
  const [name, setName] = useState("");
  const [baseType, setBaseType] = useState<BasePaymentType>("UPI");
  const [color, setColor] = useState("#2563EB");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editBaseType, setEditBaseType] = useState<BasePaymentType>("UPI");

  async function handleCreate() {
    if (!name.trim()) return;
    setError("");
    setSaving(true);
    try {
      await api.createPaymentMethod({ name: name.trim(), base_type: baseType, color });
      setName("");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add instrument");
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickAdd(item: { name: string; base_type: BasePaymentType; color: string }) {
    setError("");
    try {
      await api.createPaymentMethod(item);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add instrument");
    }
  }

  async function saveEdit(id: number) {
    if (!editName.trim()) return;
    setError("");
    try {
      await api.updatePaymentMethod(id, {
        name: editName.trim(),
        base_type: editBaseType,
      });
      setEditingId(null);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update instrument");
    }
  }

  function confirmDelete(pm: PaymentMethod) {
    Alert.alert(
      "Remove payment method",
      `Remove "${pm.name}"? Past transactions will keep its name.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              await api.deletePaymentMethod(pm.id);
              onChanged();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not delete method");
            }
          },
        },
      ],
    );
  }

  const existingLower = new Set(paymentMethods.map((m) => m.name.toLowerCase()));
  const availableSuggestions = QUICK_SUGGESTIONS.filter(
    (s) => !existingLower.has(s.name.toLowerCase()),
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={styles.container}>
      <View>
        <Text style={styles.title}>Wallet &amp; Cards</Text>
        <Text style={styles.subtitle}>Predefined and custom payment instruments</Text>
      </View>

      {error ? <Text style={styles.errorBox}>{error}</Text> : null}

      {/* Grouped Instruments Card */}
      <View style={styles.groupedCard}>
        {paymentMethods.map((pm, idx) => (
          <View
            key={pm.id}
            style={[styles.itemRow, idx < paymentMethods.length - 1 && styles.divider]}
          >
            {editingId === pm.id ? (
              <View style={{ flex: 1, gap: 8 }}>
                <TextInput style={styles.input} value={editName} onChangeText={setEditName} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {BASE_TYPES.map((t) => (
                    <TouchableOpacity
                      key={t}
                      style={[styles.chip, editBaseType === t && styles.chipActive]}
                      onPress={() => setEditBaseType(t)}
                    >
                      <Text style={[styles.chipText, editBaseType === t && styles.chipTextActive]}>
                        {t}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TouchableOpacity style={styles.saveSmallBtn} onPress={() => saveEdit(pm.id)}>
                    <Text style={{ color: "#fff", fontWeight: "700", fontSize: 12 }}>Save</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.cancelSmallBtn} onPress={() => setEditingId(null)}>
                    <Text style={{ color: COLORS.textSecondary, fontWeight: "600", fontSize: 12 }}>
                      Cancel
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <>
                <View style={styles.itemLeft}>
                  <View style={[styles.cardBadge, { backgroundColor: pm.color }]}>
                    <Ionicons
                      name={pm.base_type === "Cash" ? "cash-outline" : pm.base_type === "UPI" ? "qr-code-outline" : "card-outline"}
                      size={17}
                      color="#FFFFFF"
                    />
                  </View>
                  <View>
                    <Text style={styles.itemName}>{pm.name}</Text>
                    <Text style={styles.itemSub}>
                      {pm.base_type} {pm.is_default ? "· Default" : "· Custom"}
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: "row", gap: 6 }}>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => {
                      setEditingId(pm.id);
                      setEditName(pm.name);
                      setEditBaseType(pm.base_type);
                    }}
                  >
                    <Ionicons name="pencil" size={14} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                  {paymentMethods.length > 1 && (
                    <TouchableOpacity
                      style={[styles.iconBtn, { backgroundColor: COLORS.dangerSoft }]}
                      onPress={() => confirmDelete(pm)}
                    >
                      <Ionicons name="trash-outline" size={14} color={COLORS.danger} />
                    </TouchableOpacity>
                  )}
                </View>
              </>
            )}
          </View>
        ))}
      </View>

      {/* Add Custom Instrument */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Add custom instrument</Text>

        <TextInput
          style={styles.input}
          placeholder="e.g. HDFC Credit Card, Google Pay UPI"
          placeholderTextColor={COLORS.textDim}
          value={name}
          onChangeText={setName}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {BASE_TYPES.map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.chip, baseType === t && styles.chipActive]}
              onPress={() => setBaseType(t)}
            >
              <Text style={[styles.chipText, baseType === t && styles.chipTextActive]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.colorRow}>
          {BADGE_COLORS.map((c) => (
            <TouchableOpacity
              key={c}
              style={[
                styles.colorDot,
                { backgroundColor: c },
                color === c && styles.colorDotSelected,
              ]}
              onPress={() => setColor(c)}
            />
          ))}
        </View>

        <TouchableOpacity
          style={[styles.primaryBtn, saving && { opacity: 0.6 }]}
          onPress={handleCreate}
          disabled={saving}
        >
          <Text style={styles.primaryBtnText}>{saving ? "Adding..." : "Add instrument"}</Text>
        </TouchableOpacity>

        {availableSuggestions.length > 0 && (
          <View style={styles.quickBox}>
            <Text style={styles.quickLabel}>One-tap suggestions</Text>
            <View style={styles.quickWrap}>
              {availableSuggestions.map((s) => (
                <TouchableOpacity key={s.name} style={styles.chip} onPress={() => handleQuickAdd(s)}>
                  <Text style={styles.chipText}>+ {s.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 32,
    gap: 16,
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
  errorBox: {
    backgroundColor: COLORS.dangerSoft,
    color: COLORS.danger,
    padding: 11,
    borderRadius: 12,
    fontSize: 13,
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
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 13,
    paddingHorizontal: 16,
    gap: 10,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  itemLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  cardBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  itemName: {
    color: COLORS.text,
    fontSize: 14.5,
    fontWeight: "600",
  },
  itemSub: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 1,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 18,
    gap: 13,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  input: {
    backgroundColor: COLORS.bg,
    borderRadius: 13,
    paddingHorizontal: 13,
    paddingVertical: 11,
    color: COLORS.text,
    fontSize: 14,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.bg,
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
  colorRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  colorDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  colorDotSelected: {
    borderWidth: 3,
    borderColor: COLORS.bg,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  primaryBtn: {
    backgroundColor: COLORS.obsidian,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  quickBox: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 12,
    gap: 8,
  },
  quickLabel: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: "600",
  },
  quickWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  saveSmallBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: COLORS.obsidian,
  },
  cancelSmallBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: COLORS.surfaceMuted,
  },
});
