import { useState, type FormEvent } from "react";
import { Sparkles, ShieldCheck, ArrowRight } from "lucide-react";
import { api, setStoredToken } from "../api";
import type { User } from "../types";

interface Props {
  onAuthenticated: (user: User) => void;
}

export function AuthScreen({ onAuthenticated }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [monthlyBudget, setMonthlyBudget] = useState("45000");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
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
      setStoredToken(res.access_token);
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
      const res = await api.login({
        email: "demo@smartspend.app",
        password: "demo1234",
      });
      setStoredToken(res.access_token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="brand" style={{ padding: 0, marginBottom: 18 }}>
          <div className="brand-icon">₹</div>
          <div>
            <div className="brand-title" style={{ fontSize: "1.2rem" }}>
              SmartSpend AI
            </div>
            <div className="brand-sub">Intelligent Expense Tracking &amp; Analytics</div>
          </div>
        </div>

        <div className="segmented" style={{ marginBottom: 18 }}>
          <button
            type="button"
            className={mode === "login" ? "active-credit" : ""}
            style={
              mode === "login"
                ? { background: "rgba(99, 102, 241, 0.25)", color: "#fff" }
                : undefined
            }
            onClick={() => {
              setMode("login");
              setError("");
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            style={
              mode === "register"
                ? { background: "rgba(99, 102, 241, 0.25)", color: "#fff" }
                : undefined
            }
            onClick={() => {
              setMode("register");
              setError("");
            }}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="alert-error" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-grid">
          {mode === "register" && (
            <div>
              <label className="field-label">Full Name</label>
              <input
                className="input"
                type="text"
                placeholder="e.g. Aarav Sharma"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
          )}

          <div>
            <label className="field-label">Email Address</label>
            <input
              className="input"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="field-label">Password</label>
            <input
              className="input"
              type="password"
              placeholder={mode === "register" ? "Minimum 6 characters" : "Enter password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {mode === "register" && (
            <div>
              <label className="field-label">Monthly Budget Target (₹, optional)</label>
              <input
                className="input"
                type="number"
                min={0}
                step="100"
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
              />
            </div>
          )}

          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
            <ArrowRight size={16} />
          </button>
        </form>

        <div
          style={{
            margin: "18px 0",
            borderTop: "1px solid var(--border)",
            paddingTop: 16,
            display: "grid",
            gap: 10,
          }}
        >
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleDemoLogin}
            disabled={loading}
          >
            <Sparkles size={16} color="#818cf8" />
            Explore Instant Demo Account
          </button>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              fontSize: "0.75rem",
              color: "var(--text-dim)",
            }}
          >
            <ShieldCheck size={14} />
            <span>Pre-seeded with realistic ₹ transactions &amp; AI splits</span>
          </div>
        </div>
      </div>
    </div>
  );
}
