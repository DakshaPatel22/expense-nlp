import type {
  AuthResponse,
  CategorizePreviewResponse,
  DashboardAnalytics,
  DatePreset,
  GeminiConfigStatus,
  Granularity,
  PaymentMethod,
  Transaction,
  TransactionType,
  User,
} from "./types";

const TOKEN_KEY = "smartspend_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(path, { ...options, headers });
  if (res.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // ignore empty body
  }

  if (!res.ok) {
    const detail =
      data && typeof data === "object" && "detail" in data
        ? String((data as { detail: unknown }).detail)
        : `Request failed (${res.status})`;
    throw new Error(detail);
  }

  return data as T;
}

export const api = {
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    currency?: string;
    monthly_budget?: number | null;
  }) => request<AuthResponse>("/api/auth/register", { method: "POST", body: JSON.stringify(payload) }),

  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>("/api/auth/login", { method: "POST", body: JSON.stringify(payload) }),

  me: () => request<User>("/api/auth/me"),

  updateProfile: (payload: {
    full_name?: string;
    email?: string;
    currency?: string;
    monthly_budget?: number | null;
    current_password?: string;
    new_password?: string;
  }) => request<User>("/api/auth/profile", { method: "PUT", body: JSON.stringify(payload) }),

  getAiConfig: () => request<GeminiConfigStatus>("/api/auth/ai-config"),

  updateAiConfig: (api_key: string) =>
    request<GeminiConfigStatus>("/api/auth/ai-config", {
      method: "PUT",
      body: JSON.stringify({ api_key }),
    }),

  listPaymentMethods: () => request<PaymentMethod[]>("/api/payment-methods"),

  createPaymentMethod: (payload: { name: string; base_type: string; color: string }) =>
    request<PaymentMethod>("/api/payment-methods", { method: "POST", body: JSON.stringify(payload) }),

  updatePaymentMethod: (id: number, payload: { name?: string; base_type?: string; color?: string }) =>
    request<PaymentMethod>(`/api/payment-methods/${id}`, { method: "PUT", body: JSON.stringify(payload) }),

  deletePaymentMethod: (id: number) =>
    request<void>(`/api/payment-methods/${id}`, { method: "DELETE" }),

  previewCategorization: (payload: { amount: number; type: TransactionType; notes: string }) =>
    request<CategorizePreviewResponse>("/api/ai/categorize", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listTransactions: (params: {
    preset?: DatePreset;
    start_date?: string;
    end_date?: string;
    type?: TransactionType | "";
    category?: string;
    payment_method_id?: number | "";
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params.preset) qs.set("preset", params.preset);
    if (params.start_date) qs.set("start_date", params.start_date);
    if (params.end_date) qs.set("end_date", params.end_date);
    if (params.type) qs.set("type", params.type);
    if (params.category) qs.set("category", params.category);
    if (params.payment_method_id) qs.set("payment_method_id", String(params.payment_method_id));
    if (params.search) qs.set("search", params.search);
    return request<Transaction[]>(`/api/transactions?${qs.toString()}`);
  },

  createTransaction: (payload: {
    amount: number;
    type: TransactionType;
    tx_date: string;
    payment_method_id: number;
    notes: string;
    allocations?: { category: string; items: string[]; allocated_amount: number }[];
  }) => request<Transaction>("/api/transactions", { method: "POST", body: JSON.stringify(payload) }),

  updateTransaction: (
    id: number,
    payload: {
      amount?: number;
      type?: TransactionType;
      tx_date?: string;
      payment_method_id?: number;
      notes?: string;
      allocations?: { category: string; items: string[]; allocated_amount: number }[];
      reanalyze?: boolean;
    },
  ) => request<Transaction>(`/api/transactions/${id}`, { method: "PUT", body: JSON.stringify(payload) }),

  deleteTransaction: (id: number) =>
    request<void>(`/api/transactions/${id}`, { method: "DELETE" }),

  getDashboardAnalytics: (params: {
    preset: DatePreset;
    start_date?: string;
    end_date?: string;
    granularity: Granularity;
  }) => {
    const qs = new URLSearchParams();
    qs.set("preset", params.preset);
    if (params.start_date) qs.set("start_date", params.start_date);
    if (params.end_date) qs.set("end_date", params.end_date);
    qs.set("granularity", params.granularity);
    return request<DashboardAnalytics>(`/api/analytics/dashboard?${qs.toString()}`);
  },
};
