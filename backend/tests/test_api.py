from __future__ import annotations

from datetime import date, timedelta
import os
from pathlib import Path
import sys

import pytest
from fastapi.testclient import TestClient

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "test_expenses.db"
    monkeypatch.setenv("EXPENSE_DB_PATH", str(db_file))
    monkeypatch.setenv("GEMINI_API_KEY", "")

    import app.config as cfg
    import app.database as db
    from app.main import app

    cfg.DB_PATH = str(db_file)
    db.DB_PATH = str(db_file)
    db.init_db(str(db_file))

    with TestClient(app) as c:
        yield c


def _register_user(client: TestClient, email: str = "alice@example.com", name: str = "Alice"):
    res = client.post(
        "/api/auth/register",
        json={
            "full_name": name,
            "email": email,
            "password": "password123",
            "currency": "INR",
            "monthly_budget": 30000,
        },
    )
    assert res.status_code == 201, res.text
    data = res.json()
    return data["access_token"], data["user"]


def test_auth_and_predefined_payment_methods(client: TestClient):
    token, user = _register_user(client)
    assert user["email"] == "alice@example.com"
    headers = {"Authorization": f"Bearer {token}"}

    # Duplicate email blocked
    dup = client.post(
        "/api/auth/register",
        json={"full_name": "Alice 2", "email": "alice@example.com", "password": "password123"},
    )
    assert dup.status_code == 409

    # Login succeeds
    login_res = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "password123"},
    )
    assert login_res.status_code == 200

    # Predefined payment methods seeded
    pm_res = client.get("/api/payment-methods", headers=headers)
    assert pm_res.status_code == 200
    names = [m["name"] for m in pm_res.json()]
    for expected in ["UPI", "Credit Card", "Debit Card", "Cash", "Net Banking"]:
        assert expected in names

    # Update profile & password
    upd = client.put(
        "/api/auth/profile",
        headers=headers,
        json={"full_name": "Alice Patel", "monthly_budget": 40000},
    )
    assert upd.status_code == 200
    assert upd.json()["full_name"] == "Alice Patel"
    assert upd.json()["monthly_budget"] == 40000


def test_custom_payment_methods_and_user_isolation(client: TestClient):
    token_a, _ = _register_user(client, "usera@example.com", "User A")
    token_b, _ = _register_user(client, "userb@example.com", "User B")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    create_pm = client.post(
        "/api/payment-methods",
        headers=headers_a,
        json={"name": "HDFC Credit Card", "base_type": "Credit Card", "color": "#ec4899"},
    )
    assert create_pm.status_code == 201
    pm_id = create_pm.json()["id"]

    # User B cannot rename or delete User A's payment method
    assert client.put(f"/api/payment-methods/{pm_id}", headers=headers_b, json={"name": "Hacked"}).status_code == 404
    assert client.delete(f"/api/payment-methods/{pm_id}", headers=headers_b).status_code == 404

    # Create transaction with custom payment method, then rename it
    tx = client.post(
        "/api/transactions",
        headers=headers_a,
        json={
            "amount": 250,
            "type": "debit",
            "tx_date": date.today().isoformat(),
            "payment_method_id": pm_id,
            "notes": "Coffee at Starbucks",
        },
    )
    assert tx.status_code == 201
    assert tx.json()["payment_method_name"] == "HDFC Credit Card"

    # Rename method -> transaction reflects new name
    ren = client.put(
        f"/api/payment-methods/{pm_id}",
        headers=headers_a,
        json={"name": "HDFC Millennia CC"},
    )
    assert ren.status_code == 200
    tx_after = client.get(f"/api/transactions/{tx.json()['id']}", headers=headers_a)
    assert tx_after.json()["payment_method_name"] == "HDFC Millennia CC"

    # Delete custom method -> transaction preserves snapshot name
    assert client.delete(f"/api/payment-methods/{pm_id}", headers=headers_a).status_code == 204
    tx_deleted_pm = client.get(f"/api/transactions/{tx.json()['id']}", headers=headers_a)
    assert tx_deleted_pm.status_code == 200
    assert tx_deleted_pm.json()["payment_method_name"] == "HDFC Millennia CC"


def test_ai_categorization_multi_item_splits(client: TestClient):
    token, _ = _register_user(client)
    headers = {"Authorization": f"Bearer {token}"}

    # PRD Example 1
    r1 = client.post(
        "/api/ai/categorize",
        headers=headers,
        json={
            "amount": 120,
            "type": "debit",
            "notes": "Paid ₹120 for a Zepto order containing paneer, shampoo, and oil.",
        },
    )
    assert r1.status_code == 200
    d1 = r1.json()
    cats1 = {a["category"]: a for a in d1["allocations"]}
    assert set(cats1.keys()) == {"Food & Groceries", "Personal Care", "Household Essentials"}
    assert "Paneer" in cats1["Food & Groceries"]["items"]
    assert "Shampoo" in cats1["Personal Care"]["items"]
    assert "Oil" in cats1["Household Essentials"]["items"]
    assert round(sum(a["allocated_amount"] for a in d1["allocations"]), 2) == 120.00

    # PRD Example 2
    r2 = client.post(
        "/api/ai/categorize",
        headers=headers,
        json={
            "amount": 450,
            "type": "debit",
            "notes": "Purchased paneer, shampoo, cooking oil, and bread from Zepto for ₹450.",
        },
    )
    assert r2.status_code == 200
    d2 = r2.json()
    cats2 = {a["category"]: a for a in d2["allocations"]}
    assert set(cats2.keys()) == {"Food & Groceries", "Personal Care", "Household Essentials"}
    assert set(cats2["Food & Groceries"]["items"]) == {"Paneer", "Bread"}
    assert cats2["Personal Care"]["items"] == ["Shampoo"]
    assert cats2["Household Essentials"]["items"] == ["Cooking Oil"]
    assert cats2["Food & Groceries"]["allocated_amount"] == 225.00
    assert cats2["Personal Care"]["allocated_amount"] == 112.50
    assert cats2["Household Essentials"]["allocated_amount"] == 112.50
    assert round(sum(a["allocated_amount"] for a in d2["allocations"]), 2) == 450.00

    # Inline prices
    r3 = client.post(
        "/api/ai/categorize",
        headers=headers,
        json={
            "amount": 300,
            "type": "debit",
            "notes": "Bought milk 60, eggs 80 and detergent 160 from Blinkit",
        },
    )
    assert r3.status_code == 200
    cats3 = {a["category"]: a for a in r3.json()["allocations"]}
    assert cats3["Food & Groceries"]["allocated_amount"] == 140.00
    assert cats3["Household Essentials"]["allocated_amount"] == 160.00


def test_transactions_crud_and_analytics_dashboard(client: TestClient):
    token, _ = _register_user(client)
    headers = {"Authorization": f"Bearer {token}"}
    methods = client.get("/api/payment-methods", headers=headers).json()
    upi_id = next(m["id"] for m in methods if m["name"] == "UPI")
    cc_id = next(m["id"] for m in methods if m["name"] == "Credit Card")

    today = date.today()
    yesterday = today - timedelta(days=1)

    # Create split debit today
    tx1 = client.post(
        "/api/transactions",
        headers=headers,
        json={
            "amount": 450,
            "type": "debit",
            "tx_date": today.isoformat(),
            "payment_method_id": upi_id,
            "notes": "Purchased paneer, shampoo, cooking oil, and bread from Zepto for ₹450.",
        },
    )
    assert tx1.status_code == 201
    tx1_id = tx1.json()["id"]

    # Create credit yesterday
    tx2 = client.post(
        "/api/transactions",
        headers=headers,
        json={
            "amount": 5000,
            "type": "credit",
            "tx_date": yesterday.isoformat(),
            "payment_method_id": cc_id,
            "notes": "Freelance project payout",
        },
    )
    assert tx2.status_code == 201

    # Dashboard for last 7 days
    dash = client.get("/api/analytics/dashboard?preset=last_7_days&granularity=daily", headers=headers)
    assert dash.status_code == 200
    body = dash.json()
    assert body["summary"]["total_income"] == 5000.0
    assert body["summary"]["total_expenses"] == 450.0
    assert body["summary"]["net_cash_flow"] == 4550.0
    cat_sum = round(sum(c["amount"] for c in body["category_breakdown"]), 2)
    assert cat_sum == 450.0

    # Dashboard for today only should exclude yesterday's credit
    dash_today = client.get("/api/analytics/dashboard?preset=today", headers=headers).json()
    assert dash_today["summary"]["total_income"] == 0.0
    assert dash_today["summary"]["total_expenses"] == 450.0

    # Edit transaction amount rescales allocations cleanly
    upd = client.put(
        f"/api/transactions/{tx1_id}",
        headers=headers,
        json={"amount": 900},
    )
    assert upd.status_code == 200
    assert round(sum(a["allocated_amount"] for a in upd.json()["allocations"]), 2) == 900.0

    # Filter by category & search
    filtered = client.get("/api/transactions?category=Personal%20Care&search=shampoo", headers=headers)
    assert filtered.status_code == 200
    assert len(filtered.json()) == 1

    # Delete transaction
    assert client.delete(f"/api/transactions/{tx1_id}", headers=headers).status_code == 204
    assert len(client.get("/api/transactions?type=debit", headers=headers).json()) == 0
