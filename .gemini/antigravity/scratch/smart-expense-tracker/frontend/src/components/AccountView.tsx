import { useEffect, useState, type FormEvent } from "react";
import { Sparkles, UserCheck, KeyRound, LogOut } from "lucide-react";
import { api } from "../api";
import type { GeminiConfigStatus, User } from "../types";

interface Props {
  user: User;
  onUserUpdated: (user: User) => void;
  onLogout: () => void;
}

export function AccountView({ user, onUserUpdated, onLogout }: Props) {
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

  useEffect(() => {
    api.getAiConfig().then(setAiStatus).catch(() => {});
  }, []);

  async function handleProfileSave(e: FormEvent) {
    e.preventDefault();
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
      setProfileMsg("Account details updated successfully.");
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveGeminiKey(e: FormEvent) {
    e.preventDefault();
    setAiMsg("");
    try {
      const status = await api.updateAiConfig(geminiKey);
      setAiStatus(status);
      setGeminiKey("");
      setAiMsg(
        status.configured
          ? "Gemini API key configured. Hybrid AI categorization is active."
          : "Gemini API key cleared. Using Smart Local NLP engine.",
      );
    } catch (err) {
      setAiMsg(err instanceof Error ? err.message : "Could not update AI settings");
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Account &amp; AI Settings</h1>
          <p className="page-subtitle">Manage your personal profile, budget, and AI engine</p>
        </div>
        <button type="button" className="btn btn-danger" onClick={onLogout}>
          <LogOut size={16} />
          Sign Out
        </button>
      </div>

      <div className="charts-grid">
        <div className="card">
          <div className="card-title">
            <span>Personal Information</span>
            <UserCheck size={16} color="#818cf8" />
          </div>

          {profileErr && (
            <div className="alert-error" style={{ marginBottom: 12 }}>
              {profileErr}
            </div>
          )}
          {profileMsg && (
            <div className="alert-success" style={{ marginBottom: 12 }}>
              {profileMsg}
            </div>
          )}

          <form onSubmit={handleProfileSave} className="form-grid">
            <div>
              <label className="field-label">Full Name</label>
              <input
                className="input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="field-label">Email Address</label>
              <input
                className="input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <label className="field-label">Currency</label>
                <select
                  className="select"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
              <div>
                <label className="field-label">Monthly Budget Target</label>
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="100"
                  placeholder="Optional"
                  value={monthlyBudget}
                  onChange={(e) => setMonthlyBudget(e.target.value)}
                />
              </div>
            </div>

            <div style={{ paddingTop: 10, borderTop: "1px solid var(--border)" }}>
              <div style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginBottom: 10 }}>
                Change Password (leave blank to keep current)
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <input
                  className="input"
                  type="password"
                  placeholder="Current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
                <input
                  className="input"
                  type="password"
                  placeholder="New password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
            </div>

            <button className="btn btn-primary" type="submit" disabled={savingProfile}>
              {savingProfile ? "Saving..." : "Save Profile Changes"}
            </button>
          </form>
        </div>

        <div className="card">
          <div className="card-title">
            <span>Hybrid AI Categorization Engine</span>
            <Sparkles size={16} color="#38bdf8" />
          </div>

          <div className="ai-box" style={{ marginBottom: 16 }}>
            <div style={{ fontSize: "0.88rem", fontWeight: 600, marginBottom: 4 }}>
              Active Mode: {aiStatus?.mode ?? "Local NLP & Rule Engine"}
            </div>
            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", lineHeight: 1.5 }}>
              SmartSpend uses a built-in Local NLP item-splitter out of the box—no API key
              needed. Optionally add a Gemini API key ({aiStatus?.model ?? "gemini-2.5-flash"})
              for LLM-powered categorization with automatic local fallback.
            </div>
          </div>

          {aiMsg && (
            <div className="alert-success" style={{ marginBottom: 12 }}>
              {aiMsg}
            </div>
          )}

          <form onSubmit={handleSaveGeminiKey} className="form-grid">
            <div>
              <label className="field-label">
                <KeyRound size={12} style={{ verticalAlign: "middle", marginRight: 5 }} />
                Gemini API Key ({aiStatus?.configured ? "Configured" : "Not Set"})
              </label>
              <input
                className="input"
                type="password"
                placeholder={
                  aiStatus?.configured
                    ? "Enter new key to replace, or submit empty to clear"
                    : "AIza... (optional)"
                }
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
              />
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn btn-primary" type="submit">
                {geminiKey.trim() ? "Save Gemini Key" : "Clear Key / Use Local NLP"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
