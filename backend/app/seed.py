from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
import json
import sqlite3

from .categorizer import categorize_with_local_nlp
from .database import PREDEFINED_PAYMENT_METHODS, db_session
from .security import hash_password


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def seed_default_payment_methods(conn: sqlite3.Connection, user_id: int) -> dict[str, int]:
    """Ensure predefined payment methods exist for a user and return name -> id mapping."""
    now = now_iso()
    for name, base_type, color in PREDEFINED_PAYMENT_METHODS:
        conn.execute(
            """
            INSERT OR IGNORE INTO payment_methods (user_id, name, base_type, is_default, color, created_at)
            VALUES (?, ?, ?, 1, ?, ?)
            """,
            (user_id, name, base_type, color, now),
        )
    rows = conn.execute(
        "SELECT id, name FROM payment_methods WHERE user_id = ?",
        (user_id,),
    ).fetchall()
    return {row["name"]: int(row["id"]) for row in rows}


def ensure_demo_user() -> None:
    """Create a realistic demo user with sample transactions if it does not already exist."""
    demo_email = "demo@smartspend.app"
    with db_session() as conn:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (demo_email,)).fetchone()
        if existing is not None:
            return

        now = now_iso()
        cur = conn.execute(
            """
            INSERT INTO users (full_name, email, password_hash, currency, monthly_budget, created_at, updated_at)
            VALUES (?, ?, ?, 'INR', ?, ?, ?)
            """,
            ("Aarav Sharma", demo_email, hash_password("demo1234"), 45000.0, now, now),
        )
        user_id = int(cur.lastrowid)
        method_ids = seed_default_payment_methods(conn, user_id)

        custom_methods = [
            ("HDFC Credit Card", "Credit Card", "#ec4899"),
            ("Google Pay UPI", "UPI", "#6366f1"),
            ("PhonePe UPI", "UPI", "#8b5cf6"),
            ("SBI Debit Card", "Debit Card", "#0ea5e9"),
            ("RuPay Credit Card UPI", "UPI", "#14b8a6"),
        ]
        for name, base_type, color in custom_methods:
            conn.execute(
                """
                INSERT OR IGNORE INTO payment_methods (user_id, name, base_type, is_default, color, created_at)
                VALUES (?, ?, ?, 0, ?, ?)
                """,
                (user_id, name, base_type, color, now),
            )
        rows = conn.execute("SELECT id, name FROM payment_methods WHERE user_id = ?", (user_id,)).fetchall()
        method_ids = {r["name"]: int(r["id"]) for r in rows}

        today = date.today()
        sample_entries = [
            (today, 450.0, "debit", "Google Pay UPI", "Purchased paneer, shampoo, cooking oil, and bread from Zepto for ₹450."),
            (today - timedelta(days=1), 120.0, "debit", "PhonePe UPI", "Paid ₹120 for a Zepto order containing paneer, shampoo, and oil."),
            (today - timedelta(days=1), 340.0, "debit", "HDFC Credit Card", "Swiggy dinner biryani and coke"),
            (today - timedelta(days=2), 265.0, "debit", "RuPay Credit Card UPI", "Uber ride to office and metro card recharge"),
            (today - timedelta(days=3), 1850.0, "debit", "SBI Debit Card", "Apollo pharmacy paracetamol, vitamin c, and sunscreen"),
            (today - timedelta(days=4), 68000.0, "credit", "Net Banking", "Monthly salary credit"),
            (today - timedelta(days=5), 999.0, "debit", "HDFC Credit Card", "Jio fiber broadband bill and mobile recharge"),
            (today - timedelta(days=6), 649.0, "debit", "Credit Card", "Netflix and Spotify monthly subscription"),
            (today - timedelta(days=8), 1420.0, "debit", "Google Pay UPI", "Blinkit order milk, eggs, bananas, detergent, and toothpaste"),
            (today - timedelta(days=11), 2400.0, "debit", "HDFC Credit Card", "Myntra shirt and sneakers"),
            (today - timedelta(days=14), 520.0, "debit", "Cash", "Lunch at cafe with coffee and sandwich"),
            (today - timedelta(days=18), 3200.0, "credit", "UPI", "Freelance UI design reimbursement and cashback"),
            (today - timedelta(days=22), 2150.0, "debit", "Net Banking", "Electricity bill payment"),
            (today - timedelta(days=33), 65000.0, "credit", "Net Banking", "Previous month salary credit"),
            (today - timedelta(days=35), 3100.0, "debit", "HDFC Credit Card", "Dmart groceries rice, atta, dal, dishwash, and soap"),
        ]

        for tx_d, amt, tx_type, pm_name, notes in sample_entries:
            pm_id = method_ids.get(pm_name) or next(iter(method_ids.values()))
            primary_cat, allocs, source = (
                *categorize_with_local_nlp(amt, tx_type, notes),
                "local-nlp",
            )
            tx_cur = conn.execute(
                """
                INSERT INTO transactions (
                    user_id, amount, type, tx_date, payment_method_id, payment_method_name,
                    notes, primary_category, ai_source, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (user_id, amt, tx_type, tx_d.isoformat(), pm_id, pm_name, notes, primary_cat, source, now, now),
            )
            tx_id = int(tx_cur.lastrowid)
            for alloc in allocs:
                conn.execute(
                    """
                    INSERT INTO transaction_allocations (transaction_id, category, items_json, allocated_amount, percentage)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (
                        tx_id,
                        alloc["category"],
                        json.dumps(alloc["items"]),
                        alloc["allocated_amount"],
                        alloc["percentage"],
                    ),
                )
