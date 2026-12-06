export const COLORS = {
  // Warm porcelain canvas + crisp white cards + obsidian hero (Wise / Copilot / Apple Wallet)
  bg: "#F4F5F8",
  surface: "#FFFFFF",
  surfaceMuted: "#ECEEF3",
  surfaceTint: "#F8F9FC",
  obsidian: "#111318",
  obsidianSoft: "#1B1F28",
  border: "#E6E8EF",
  borderStrong: "#D4D8E3",
  text: "#111318",
  textSecondary: "#4B5565",
  textMuted: "#6B7280",
  textDim: "#9CA3AF",
  primary: "#111318",
  accent: "#2563EB",
  accentSoft: "#EFF6FF",
  success: "#059669",
  successSoft: "#ECFDF5",
  danger: "#E11D48",
  dangerSoft: "#FFF1F2",
  warning: "#D97706",
  warningSoft: "#FFFBEB",
};

export const CATEGORY_META: Record<
  string,
  { color: string; tint: string; icon: string }
> = {
  "Food & Groceries": { color: "#059669", tint: "#ECFDF5", icon: "basket-outline" },
  "Dining & Takeout": { color: "#EA580C", tint: "#FFF7ED", icon: "restaurant-outline" },
  "Personal Care": { color: "#DB2777", tint: "#FDF2F8", icon: "sparkles-outline" },
  "Household Essentials": { color: "#0891B2", tint: "#ECFEFF", icon: "home-outline" },
  "Transport & Fuel": { color: "#4F46E5", tint: "#EEF2FF", icon: "car-outline" },
  "Bills & Utilities": { color: "#D97706", tint: "#FFFBEB", icon: "flash-outline" },
  "Shopping & Apparel": { color: "#7C3AED", tint: "#F5F3FF", icon: "bag-handle-outline" },
  "Health & Pharmacy": { color: "#E11D48", tint: "#FFF1F2", icon: "medkit-outline" },
  Entertainment: { color: "#9333EA", tint: "#FAF5FF", icon: "film-outline" },
  Subscriptions: { color: "#2563EB", tint: "#EFF6FF", icon: "repeat-outline" },
  Education: { color: "#0D9488", tint: "#F0FDFA", icon: "book-outline" },
  Travel: { color: "#0284C7", tint: "#F0F9FF", icon: "airplane-outline" },
  "Salary & Income": { color: "#16A34A", tint: "#F0FDF4", icon: "arrow-down-circle-outline" },
  "Transfers & Refunds": { color: "#475569", tint: "#F1F5F9", icon: "swap-horizontal-outline" },
  Other: { color: "#64748B", tint: "#F8FAFC", icon: "ellipse-outline" },
};

export const ALL_CATEGORIES = Object.keys(CATEGORY_META);

export function getCategoryColor(category: string): string {
  return CATEGORY_META[category]?.color ?? "#4F46E5";
}

export function getCategoryTint(category: string): string {
  return CATEGORY_META[category]?.tint ?? "#EEF2FF";
}

export function getCategoryIcon(category: string): string {
  return CATEGORY_META[category]?.icon ?? "pricetag-outline";
}

export function formatMoney(amount: number, currency = "INR"): string {
  const symbol =
    currency === "USD"
      ? "$"
      : currency === "EUR"
        ? "€"
        : currency === "GBP"
          ? "£"
          : "₹";
  const abs = Math.abs(amount);
  const formatted =
    abs % 1 === 0
      ? abs.toLocaleString("en-IN", { maximumFractionDigits: 0 })
      : abs.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${amount < 0 ? "-" : ""}${symbol}${formatted}`;
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(d).padStart(2, "0")} ${months[m - 1] ?? ""}`;
}

export function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function yesterdayIso(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
