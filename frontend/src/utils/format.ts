export const CATEGORY_COLORS: Record<string, string> = {
  "Food & Groceries": "#10b981",
  "Dining & Takeout": "#f97316",
  "Personal Care": "#ec4899",
  "Household Essentials": "#06b6d4",
  "Transport & Fuel": "#6366f1",
  "Bills & Utilities": "#f59e0b",
  "Shopping & Apparel": "#8b5cf6",
  "Health & Pharmacy": "#ef4444",
  "Entertainment": "#a855f7",
  "Subscriptions": "#3b82f6",
  "Education": "#14b8a6",
  "Travel": "#0ea5e9",
  "Salary & Income": "#22c55e",
  "Transfers & Refunds": "#64748b",
  "Other": "#94a3b8",
};

export const ALL_CATEGORIES = Object.keys(CATEGORY_COLORS);

export function getCategoryColor(category: string): string {
  return CATEGORY_COLORS[category] ?? "#6366f1";
}

export function formatMoney(amount: number, currency = "INR"): string {
  const locale = currency === "INR" ? "en-IN" : "en-US";
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `₹${amount.toFixed(2)}`;
  }
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function todayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
