import React, { useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api, getApiUrl, setApiUrl } from "../api";
import type { GeminiConfigStatus, User } from "../types";
import { COLORS } from "../theme";

interface Props {
  user: User;
  onUserUpdated: (user: User) => void;
  onLogout: () => void;
}

export function AccountScreen({ user, onUserUpdated, onLogout }: Props) {
  const [fullName, setFullName] = useState(user.full_name);
  const [email, setEmail] = useState(user.email);
  const [currency, setCurrency] = useState(user.currency || "INR");
  const [monthlyBudget, setMonthlyBudget] = useState(
    user.monthly_budget != null ? String(user.monthly_budget) : "",
  );
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");

  const [aiStatus, setAiStatus] = useState<GeminiConfigStatus | null>(null);
  const [geminiKey, setGeminiKey] = useState("");
  const [aiMsg, setAiMsg] = useState("");

  const [serverUrl, setServerUrl] = useState(getApiUrl());
  const [serverMsg, setServerMsg] = useState("");

  useEffect(() => {
    api.getAiConfig().then(setAiStatus).catch(() => {});
  }, []);

  async function handleSaveProfile() {
    setProfileMsg("");
    setProfileErr("");
    setSavingProfile(true);
    try {
      const updated = await api.updateProfile({
        full_name: fullName.trim(),
        email: email.trim(),
        currency,
        monthly_budget: monthlyBudget ? Number(monthlyBudget) : null,
        current_password: newPassword ? currentPassword : undefined,
        new_password: newPassword || undefined,
      });
      onUserUpdated(updated);
      setCurrentPassword("");
      setNewPassword("");
      setProfileMsg("Profile saved.");
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : "Failed to save profile");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveAi() {
    setAiMsg("");
    try {
      const status = await api.updateAiConfig(geminiKey);
      setAiStatus(status);
      setGeminiKey("");
      setAiMsg(
        status.configured
          ? "Gemini API key configured."
          : "Gemini API key cleared. Using Local NLP.",
      );
    } catch (err) {
      setAiMsg(err instanceof Error ? err.message : "Could not update AI settings");
    }
  }

  async function handleSaveServer() {
    const saved = await setApiUrl(serverUrl);
    setServerUrl(saved);
    setServerMsg(`Server URL set to ${saved}`);
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Account</Text>
          <Text style={styles.subtitle}>{user.email}</Text>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
          <Ionicons name="log-out-outline" size={16} color={COLORS.danger} />
          <Text style={styles.logoutText}>Sign out</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Profile &amp; budget</Text>
        {profileErr ? <Text style={styles.errorBox}>{profileErr}</Text> : null}
        {profileMsg ? <Text style={styles.successBox}>{profileMsg}</Text> : null}

        <View style={styles.field}>
          <Text style={styles.label}>Full name</Text>
          <TextInput style={styles.input} value={fullName} onChangeText={setFullName} />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Currency</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {["INR", "USD", "EUR", "GBP"].map((c) => (
              <TouchableOpacity
                key={c}
                style={[styles.chip, currency === c && styles.chipActive]}
                onPress={() => setCurrency(c)}
              >
                <Text style={[styles.chipText, currency === c && styles.chipTextActive]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Monthly budget target</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            placeholder="Optional"
            placeholderTextColor={COLORS.textDim}
            value={monthlyBudget}
            onChangeText={setMonthlyBudget}
          />
        </View>

        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>Current password</Text>
            <TextInput
              style={styles.input}
              secureTextEntry
              placeholder="Optional"
              placeholderTextColor={COLORS.textDim}
              value={currentPassword}
              onChangeText={setCurrentPassword}
            />
          </View>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>New password</Text>
            <TextInput
              style={styles.input}
              secureTextEntry
              placeholder="Optional"
              placeholderTextColor={COLORS.textDim}
              value={newPassword}
              onChangeText={setNewPassword}
            />
          </View>
        </View>

        <TouchableOpacity
          style={[styles.primaryBtn, savingProfile && { opacity: 0.6 }]}
          onPress={handleSaveProfile}
          disabled={savingProfile}
        >
          <Text style={styles.primaryBtnText}>{savingProfile ? "Saving..." : "Save changes"}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>AI categorization</Text>
        <View style={styles.aiPill}>
          <Ionicons name="sparkles" size={15} color={COLORS.accent} />
          <View style={{ flex: 1 }}>
            <Text style={styles.aiMode}>{aiStatus?.mode ?? "Local NLP & Rule Engine"}</Text>
            <Text style={styles.aiSub}>
              Built-in Local NLP works offline; add an optional Gemini key for LLM parsing.
            </Text>
          </View>
        </View>

        {aiMsg ? <Text style={styles.successBox}>{aiMsg}</Text> : null}

        <TextInput
          style={styles.input}
          secureTextEntry
          placeholder={
            aiStatus?.configured ? "Replace key, or submit blank to clear" : "Gemini API key (optional)"
          }
          placeholderTextColor={COLORS.textDim}
          value={geminiKey}
          onChangeText={setGeminiKey}
        />
        <TouchableOpacity style={styles.secondaryBtn} onPress={handleSaveAi}>
          <Text style={styles.secondaryBtnText}>
            {geminiKey.trim() ? "Save Gemini key" : "Use Local NLP only"}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Backend server</Text>
        {serverMsg ? <Text style={styles.successBox}>{serverMsg}</Text> : null}
        <TextInput
          style={styles.input}
          autoCapitalize="none"
          value={serverUrl}
          onChangeText={setServerUrl}
          placeholder="http://192.168.0.107:8000"
          placeholderTextColor={COLORS.textDim}
        />
        <TouchableOpacity style={styles.secondaryBtn} onPress={handleSaveServer}>
          <Text style={styles.secondaryBtnText}>Update server URL</Text>
        </TouchableOpacity>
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
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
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
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.dangerSoft,
  },
  logoutText: {
    color: COLORS.danger,
    fontSize: 12.5,
    fontWeight: "700",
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
  field: {
    gap: 5,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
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
    paddingHorizontal: 13,
    paddingVertical: 7,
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
  secondaryBtn: {
    backgroundColor: COLORS.surfaceMuted,
    height: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: "600",
  },
  errorBox: {
    backgroundColor: COLORS.dangerSoft,
    color: COLORS.danger,
    padding: 10,
    borderRadius: 12,
    fontSize: 13,
  },
  successBox: {
    backgroundColor: COLORS.successSoft,
    color: COLORS.success,
    padding: 10,
    borderRadius: 12,
    fontSize: 13,
    fontWeight: "500",
  },
  aiPill: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: COLORS.accentSoft,
    padding: 12,
    borderRadius: 14,
  },
  aiMode: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  aiSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
});
