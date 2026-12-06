import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api, getApiUrl, setApiUrl, setStoredToken } from "../api";
import type { User } from "../types";
import { COLORS } from "../theme";

interface Props {
  onAuthenticated: (user: User) => void;
}

export function AuthScreen({ onAuthenticated }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [monthlyBudget, setMonthlyBudget] = useState("45000");

  const [showServerUrl, setShowServerUrl] = useState(false);
  const [serverUrl, setServerUrl] = useState(getApiUrl());

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function applyServerUrlIfNeeded() {
    if (serverUrl.trim() !== getApiUrl()) {
      await setApiUrl(serverUrl);
    }
  }

  async function handleSubmit() {
    setError("");
    setLoading(true);
    try {
      await applyServerUrlIfNeeded();
      const res =
        mode === "login"
          ? await api.login({ email, password })
          : await api.register({
              full_name: fullName,
              email,
              password,
              currency: "INR",
              monthly_budget: monthlyBudget ? Number(monthlyBudget) : null,
            });
      await setStoredToken(res.access_token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin() {
    setError("");
    setLoading(true);
    try {
      await applyServerUrlIfNeeded();
      const res = await api.login({
        email: "demo@smartspend.app",
        password: "demo1234",
      });
      await setStoredToken(res.access_token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.heroHeader}>
          <View style={styles.logoMark}>
            <Text style={styles.logoSymbol}>₹</Text>
          </View>
          <Text style={styles.appTitle}>SmartSpend</Text>
          <Text style={styles.appSubtitle}>
            Effortless expense clarity with item-level AI splits.
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.segmented}>
            <TouchableOpacity
              style={[styles.segBtn, mode === "login" && styles.segActive]}
              onPress={() => {
                setMode("login");
                setError("");
              }}
            >
              <Text style={[styles.segText, mode === "login" && styles.segTextActive]}>
                Sign In
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.segBtn, mode === "register" && styles.segActive]}
              onPress={() => {
                setMode("register");
                setError("");
              }}
            >
              <Text style={[styles.segText, mode === "register" && styles.segTextActive]}>
                Create Account
              </Text>
            </TouchableOpacity>
          </View>

          {error ? <Text style={styles.errorBox}>{error}</Text> : null}

          <View style={styles.form}>
            {mode === "register" && (
              <View style={styles.field}>
                <Text style={styles.label}>Full name</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Aarav Sharma"
                  placeholderTextColor={COLORS.textDim}
                  value={fullName}
                  onChangeText={setFullName}
                />
              </View>
            )}

            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="you@example.com"
                placeholderTextColor={COLORS.textDim}
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                secureTextEntry
                placeholder={mode === "register" ? "Minimum 6 characters" : "Enter password"}
                placeholderTextColor={COLORS.textDim}
                value={password}
                onChangeText={setPassword}
              />
            </View>

            {mode === "register" && (
              <View style={styles.field}>
                <Text style={styles.label}>Monthly budget target (₹)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={monthlyBudget}
                  onChangeText={setMonthlyBudget}
                />
              </View>
            )}

            <TouchableOpacity
              style={[styles.primaryBtn, loading && { opacity: 0.65 }]}
              onPress={handleSubmit}
              disabled={loading}
            >
              <Text style={styles.primaryBtnText}>
                {loading ? "Connecting..." : mode === "login" ? "Continue" : "Create account"}
              </Text>
              <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.demoBtn} onPress={handleDemoLogin} disabled={loading}>
            <Ionicons name="sparkles-outline" size={16} color={COLORS.obsidian} />
            <Text style={styles.demoBtnText}>Try instant demo account</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.serverToggle}
          onPress={() => setShowServerUrl((v) => !v)}
        >
          <Ionicons name="server-outline" size={13} color={COLORS.textMuted} />
          <Text style={styles.serverToggleText}>API Server: {serverUrl}</Text>
        </TouchableOpacity>

        {showServerUrl && (
          <TextInput
            style={styles.serverInput}
            autoCapitalize="none"
            value={serverUrl}
            onChangeText={setServerUrl}
            placeholder="http://192.168.0.107:8000"
            placeholderTextColor={COLORS.textDim}
          />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    gap: 18,
  },
  heroHeader: {
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  logoMark: {
    width: 52,
    height: 52,
    borderRadius: 17,
    backgroundColor: COLORS.obsidian,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  logoSymbol: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "800",
  },
  appTitle: {
    color: COLORS.text,
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.6,
  },
  appSubtitle: {
    color: COLORS.textMuted,
    fontSize: 13.5,
    textAlign: "center",
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 20,
    gap: 16,
    shadowColor: "#0F172A",
    shadowOpacity: 0.05,
    shadowRadius: 14,
    elevation: 3,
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
    paddingVertical: 9,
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
  errorBox: {
    backgroundColor: COLORS.dangerSoft,
    color: COLORS.danger,
    padding: 11,
    borderRadius: 12,
    fontSize: 13,
    fontWeight: "500",
  },
  form: {
    gap: 12,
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
    fontSize: 14.5,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.obsidian,
    height: 48,
    borderRadius: 14,
    marginTop: 4,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  demoBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 46,
    borderRadius: 14,
    backgroundColor: COLORS.bg,
  },
  demoBtnText: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: "600",
  },
  serverToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  serverToggleText: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  serverInput: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.text,
    fontSize: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
});
