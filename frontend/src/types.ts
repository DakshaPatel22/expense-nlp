export type TransactionType = "debit" | "credit";

export type BasePaymentType =
  | "UPI"
  | "Credit Card"
  | "Debit Card"
  | "Cash"
  | "Net Banking"
  | "Other";

export type DatePreset =
  | "today"
  | "yesterday"
  | "last_7_days"
  | "last_30_days"
  | "current_month"
  | "previous_month"
  | "custom";

export type Granularity = "auto" | "daily" | "weekly" | "monthly";

export interface User {
  id: number;
  full_name: string;
  email: string;
  currency: string;
  monthly_budget: number | null;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface PaymentMethod {
  id: number;
  name: string;
  base_type: BasePaymentType;
  is_default: boolean;
  color: string;
  created_at: string;
}

export interface Allocation {
  category: string;
  items: string[];
  allocated_amount: number;
  percentage: number;
}

export interface Transaction {
  id: number;
  amount: number;
  type: TransactionType;
  tx_date: string;
  payment_method_id: number | null;
  payment_method_name: string;
  payment_method_color: string;
  notes: string;
  primary_category: string;
  ai_source: string;
  allocations: Allocation[];
  created_at: string;
  updated_at: string;
}

export interface CategoryBreakdownItem {
  category: string;
  amount: number;
  percentage: number;
  transaction_count: number;
  items: string[];
}

export interface PaymentMethodBreakdownItem {
  payment_method_id: number | null;
  name: string;
  base_type: string;
  color: string;
  debit_amount: number;
  credit_amount: number;
  transaction_count: number;
  percentage: number;
}

export interface TrendPoint {
  bucket: string;
  label: string;
  expenses: number;
  income: number;
  net: number;
}

export interface DashboardAnalytics {
  date_range: {
    preset: string;
    start_date: string | null;
    end_date: string | null;
    granularity: "daily" | "weekly" | "monthly";
  };
  summary: {
    total_income: number;
    total_expenses: number;
    net_cash_flow: number;
    transaction_count: number;
    debit_count: number;
    credit_count: number;
    avg_daily_spend: number;
    top_category: CategoryBreakdownItem | null;
    top_payment_method: PaymentMethodBreakdownItem | null;
  };
  category_breakdown: CategoryBreakdownItem[];
  highest_categories: CategoryBreakdownItem[];
  payment_method_breakdown: PaymentMethodBreakdownItem[];
  trends: TrendPoint[];
  recent_transactions: Transaction[];
}

export interface CategorizePreviewResponse {
  primary_category: string;
  ai_source: string;
  allocations: Allocation[];
}

export interface GeminiConfigStatus {
  configured: boolean;
  model: string;
  mode: string;
}
