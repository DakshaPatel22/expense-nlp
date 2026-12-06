import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeModules, Platform } from "react-native";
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
const API_URL_KEY = "smartspend_api_url";

export function getDefaultApiUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
  if (envUrl) {
    return envUrl;
  }
  // Auto-detect Metro packager host IP when running in Expo Go on a physical phone
  const scriptURL: string | undefined = NativeModules?.SourceCode?.scriptURL;
  if (scriptURL) {
    const match = scriptURL.match(/^https?:\/\/([^:/]+)/i);
    const host = match?.[1];
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      return `http://${host}:8000`;
    }
  }
  if (Platform.OS === "android") {
    return "http://10.0.2.2:8000";
  }
  return "http://127.0.0.1:8000";
}

let cachedToken: string | null = null;
let cachedApiUrl: string = getDefaultApiUrl();

export async function initApiConfig(): Promise<{ token: string | null; apiUrl: string }> {
  const [t, u] = await Promise.all([
    AsyncStorage.getItem(TOKEN_KEY),
    AsyncStorage.getItem(API_URL_KEY),
  ]);
  cachedToken = t;
  cachedApiUrl = u?.trim() || getDefaultApiUrl();
  return { token: cachedToken, apiUrl: cachedApiUrl };
}

export function getApiUrl(): string {
  return cachedApiUrl;
}

export async function setApiUrl(url: string): Promise<string> {
  const cleaned = url.trim().replace(/\/+$/, "") || getDefaultApiUrl();
  cachedApiUrl = cleaned;
  await AsyncStorage.setItem(API_URL_KEY, cleaned);
  return cleaned;
}

export async function setStoredToken(token: string | null): Promise<void> {
  cachedToken = token;
  if (token) {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } else {
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (cachedToken) {
    headers["Authorization"] = `Bearer ${cachedToken}`;
  }

  let res: Response;
  try {
    res = await fetch(`${cachedApiUrl}${path}`, { ...options, headers });
  } catch {
    throw new Error(
      `Cannot reach server at ${cachedApiUrl}. Check that the FastAPI backend is running or update Server URL.`,
    );
  }

  if (res.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // ignore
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
    const parts: string[] = [];
    if (params.preset) parts.push(`preset=${encodeURIComponent(params.preset)}`);
    if (params.start_date) parts.push(`start_date=${encodeURIComponent(params.start_date)}`);
    if (params.end_date) parts.push(`end_date=${encodeURIComponent(params.end_date)}`);
    if (params.type) parts.push(`type=${encodeURIComponent(params.type)}`);
    if (params.category) parts.push(`category=${encodeURIComponent(params.category)}`);
    if (params.payment_method_id) parts.push(`payment_method_id=${params.payment_method_id}`);
    if (params.search) parts.push(`search=${encodeURIComponent(params.search)}`);
    return request<Transaction[]>(`/api/transactions?${parts.join("&")}`);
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
    const parts: string[] = [`preset=${encodeURIComponent(params.preset)}`];
    if (params.start_date) parts.push(`start_date=${encodeURIComponent(params.start_date)}`);
    if (params.end_date) parts.push(`end_date=${encodeURIComponent(params.end_date)}`);
    parts.push(`granularity=${encodeURIComponent(params.granularity)}`);
    return request<DashboardAnalytics>(`/api/analytics/dashboard?${parts.join("&")}`);
  },
};
