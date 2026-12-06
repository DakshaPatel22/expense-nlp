# SmartSpend AI — Personal Expense Tracking & Analytics

A mobile-first PWA and full-stack personal finance application powered by **FastAPI + SQLite** and **React + TypeScript + Recharts**, featuring **Hybrid AI/NLP multi-category expense splitting**.

## Features Implemented (MVP)

- **User Authentication & Account Management**
  - Registration, login, PBKDF2-HMAC-SHA256 password hashing, HMAC-SHA256 signed bearer tokens.
  - Per-user data isolation for transactions, allocations, and payment methods.
  - Personal profile management (name, email, currency, monthly budget target, password change).
- **Customizable Payment Methods**
  - Predefined instruments seeded automatically (`UPI`, `Credit Card`, `Debit Card`, `Cash`, `Net Banking`).
  - Create, rename, color-code, and delete custom payment methods (e.g., `HDFC Credit Card`, `SBI Debit Card`, `RuPay Credit Card UPI`, `Google Pay UPI`, `PhonePe UPI`).
- **AI-Powered Intelligent Expense Categorization**
  - Hybrid engine: uses **Gemini API** (`gemini-2.5-flash`) when `GEMINI_API_KEY` is configured (via `.env` or Account Settings), and automatically falls back to a built-in **Smart Local NLP & Item-Splitting Engine** (works 100% offline with zero API keys).
  - Extracts individual products/services from natural-language notes and splits a single transaction across multiple categories while retaining the exact original total.
  - Supports manual split customization as well.
- **Interactive Analytics Dashboard & Date Filtering**
  - Presets: `Today`, `Yesterday`, `Last 7 Days`, `Last 30 Days`, `Current Month`, `Previous Month`, and `Custom Range`.
  - KPIs: Total Income, Total Expenses, Net Cash Flow, Top Category, Daily Average, and Budget Utilization.
  - Visualizations: Category Pie Chart, Category Bar Chart, and Daily/Weekly/Monthly Trend Line Chart, plus Payment-Method Breakdown and Recent Transaction Summaries.

## Running Locally

### 1. Backend (FastAPI + SQLite)

```powershell
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Mobile App (React Native / Expo)

```powershell
cd mobile
npx expo start
```

- Scan the QR code with **Expo Go** on Android/iOS (or press `a` for Android emulator / `i` for iOS simulator).
- Default backend URLs: `http://10.0.2.2:8000` (Android emulator) or `http://127.0.0.1:8000` (iOS simulator / Web). On a physical phone, tap **API Server** on the Sign-In screen (or in **Account & AI**) and enter your PC's LAN IP (e.g. `http://192.168.1.10:8000`) while running Uvicorn with `--host 0.0.0.0 --port 8000`.

### 3. Web PWA Frontend (React + Vite)

```powershell
cd frontend
npm run dev
```

Open `http://127.0.0.1:5173` in your browser. You can register a new account or click **"Explore Instant Demo Account"** (`demo@smartspend.app` / `demo1234`).

## Running Tests

```powershell
cd backend
.\.venv\Scripts\pytest.exe tests/test_api.py -v
```
