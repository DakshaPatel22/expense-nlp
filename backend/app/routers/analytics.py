from __future__ import annotations

from collections import defaultdict
from datetime import date, timedelta
import json
from fastapi import APIRouter, Depends, Query

from ..database import db_session
from ..date_utils import resolve_date_range
from ..deps import get_current_user
from .transactions import fetch_transactions_with_allocations

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


def _determine_granularity(granularity: str, start_iso: str | None, end_iso: str | None) -> str:
    g = (granularity or "auto").strip().lower()
    if g in ("daily", "weekly", "monthly"):
        return g
    if start_iso and end_iso:
        span_days = (date.fromisoformat(end_iso) - date.fromisoformat(start_iso)).days + 1
        if span_days <= 35:
            return "daily"
        if span_days <= 140:
            return "weekly"
        return "monthly"
    return "monthly"


def _bucket_key_and_label(tx_date_str: str, granularity: str) -> tuple[str, str]:
    d = date.fromisoformat(tx_date_str)
    if granularity == "daily":
        return d.isoformat(), d.strftime("%d %b")
    if granularity == "weekly":
        week_start = d - timedelta(days=d.weekday())
        return week_start.isoformat(), f"{week_start.strftime('%d %b')}"
    # monthly
    return d.strftime("%Y-%m"), d.strftime("%b %Y")


def _build_trend_series(
    tx_rows: list,
    granularity: str,
    start_iso: str | None,
    end_iso: str | None,
) -> list[dict]:
    buckets: dict[str, dict] = {}

    # Pre-populate continuous buckets when start & end are known
    if start_iso and end_iso:
        cur = date.fromisoformat(start_iso)
        end_d = date.fromisoformat(end_iso)
        if granularity == "daily" and (end_d - cur).days <= 90:
            while cur <= end_d:
                k, lbl = _bucket_key_and_label(cur.isoformat(), "daily")
                buckets[k] = {"bucket": k, "label": lbl, "expenses": 0.0, "income": 0.0, "net": 0.0}
                cur += timedelta(days=1)
        elif granularity == "weekly" and (end_d - cur).days <= 366:
            cur = cur - timedelta(days=cur.weekday())
            while cur <= end_d:
                k, lbl = _bucket_key_and_label(cur.isoformat(), "weekly")
                buckets[k] = {"bucket": k, "label": lbl, "expenses": 0.0, "income": 0.0, "net": 0.0}
                cur += timedelta(days=7)
        elif granularity == "monthly":
            cur = cur.replace(day=1)
            end_m = end_d.replace(day=1)
            while cur <= end_m:
                k, lbl = _bucket_key_and_label(cur.isoformat(), "monthly")
                buckets[k] = {"bucket": k, "label": lbl, "expenses": 0.0, "income": 0.0, "net": 0.0}
                if cur.month == 12:
                    cur = cur.replace(year=cur.year + 1, month=1)
                else:
                    cur = cur.replace(month=cur.month + 1)

    for r in tx_rows:
        k, lbl = _bucket_key_and_label(r["tx_date"], granularity)
        if k not in buckets:
            buckets[k] = {"bucket": k, "label": lbl, "expenses": 0.0, "income": 0.0, "net": 0.0}
        amt = float(r["amount"])
        if r["type"] == "credit":
            buckets[k]["income"] += amt
        else:
            buckets[k]["expenses"] += amt

    ordered = [buckets[k] for k in sorted(buckets.keys())]
    for b in ordered:
        b["expenses"] = round(b["expenses"], 2)
        b["income"] = round(b["income"], 2)
        b["net"] = round(b["income"] - b["expenses"], 2)
    return ordered


@router.get("/dashboard")
def get_dashboard_analytics(
    preset: str | None = Query(default="last_30_days"),
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
    granularity: str = Query(default="auto"),
    current_user: dict = Depends(get_current_user),
) -> dict:
    user_id = int(current_user["id"])
    s_date, e_date, normalized_preset = resolve_date_range(
        preset=preset,
        start_date=start_date,
        end_date=end_date,
    )
    resolved_granularity = _determine_granularity(granularity, s_date, e_date)

    clauses = ["t.user_id = ?"]
    params: list = [user_id]
    if s_date:
        clauses.append("t.tx_date >= ?")
        params.append(s_date)
    if e_date:
        clauses.append("t.tx_date <= ?")
        params.append(e_date)
    where_sql = " AND ".join(clauses)

    with db_session() as conn:
        tx_rows = conn.execute(
            f"""
            SELECT t.*, pm.name AS pm_live_name, pm.color AS pm_live_color, pm.base_type AS pm_base_type
            FROM transactions t
            LEFT JOIN payment_methods pm ON pm.id = t.payment_method_id
            WHERE {where_sql}
            ORDER BY t.tx_date DESC, t.id DESC
            """,
            params,
        ).fetchall()

        alloc_rows = conn.execute(
            f"""
            SELECT ta.transaction_id, ta.category, ta.items_json, ta.allocated_amount
            FROM transaction_allocations ta
            JOIN transactions t ON t.id = ta.transaction_id
            WHERE {where_sql} AND t.type = 'debit'
            """,
            params,
        ).fetchall()

        recent_transactions = fetch_transactions_with_allocations(conn, tx_rows[:10])

    total_income = 0.0
    total_expenses = 0.0
    debit_count = 0
    credit_count = 0

    pm_agg: dict[str, dict] = {}
    for r in tx_rows:
        amt = float(r["amount"])
        pm_id = r["payment_method_id"]
        pm_name = r["pm_live_name"] or r["payment_method_name"]
        pm_color = r["pm_live_color"] or "#6366f1"
        pm_base = r["pm_base_type"] or "Other"
        pm_key = str(pm_id) if pm_id is not None else f"deleted:{pm_name}"

        if pm_key not in pm_agg:
            pm_agg[pm_key] = {
                "payment_method_id": pm_id,
                "name": pm_name,
                "base_type": pm_base,
                "color": pm_color,
                "debit_amount": 0.0,
                "credit_amount": 0.0,
                "transaction_count": 0,
            }
        pm_agg[pm_key]["transaction_count"] += 1

        if r["type"] == "credit":
            total_income += amt
            credit_count += 1
            pm_agg[pm_key]["credit_amount"] += amt
        else:
            total_expenses += amt
            debit_count += 1
            pm_agg[pm_key]["debit_amount"] += amt

    total_income = round(total_income, 2)
    total_expenses = round(total_expenses, 2)
    net_cash_flow = round(total_income - total_expenses, 2)

    cat_agg: dict[str, dict] = defaultdict(
        lambda: {"amount": 0.0, "tx_ids": set(), "items": []}
    )
    for ar in alloc_rows:
        cat = ar["category"]
        cat_agg[cat]["amount"] += float(ar["allocated_amount"])
        cat_agg[cat]["tx_ids"].add(int(ar["transaction_id"]))
        try:
            items = json.loads(ar["items_json"] or "[]")
        except json.JSONDecodeError:
            items = []
        for it in items:
            if it not in cat_agg[cat]["items"] and len(cat_agg[cat]["items"]) < 8:
                cat_agg[cat]["items"].append(it)

    category_breakdown = []
    for cat, data in cat_agg.items():
        amt = round(data["amount"], 2)
        pct = round((amt / total_expenses) * 100.0, 1) if total_expenses > 0 else 0.0
        category_breakdown.append(
            {
                "category": cat,
                "amount": amt,
                "percentage": pct,
                "transaction_count": len(data["tx_ids"]),
                "items": data["items"],
            }
        )
    category_breakdown.sort(key=lambda c: c["amount"], reverse=True)

    payment_method_breakdown = []
    for entry in pm_agg.values():
        debit_amt = round(entry["debit_amount"], 2)
        credit_amt = round(entry["credit_amount"], 2)
        pct = round((debit_amt / total_expenses) * 100.0, 1) if total_expenses > 0 else 0.0
        payment_method_breakdown.append(
            {
                "payment_method_id": entry["payment_method_id"],
                "name": entry["name"],
                "base_type": entry["base_type"],
                "color": entry["color"],
                "debit_amount": debit_amt,
                "credit_amount": credit_amt,
                "transaction_count": entry["transaction_count"],
                "percentage": pct,
            }
        )
    payment_method_breakdown.sort(key=lambda p: (p["debit_amount"], p["credit_amount"]), reverse=True)

    span_days = 1
    if s_date and e_date:
        span_days = max(1, (date.fromisoformat(e_date) - date.fromisoformat(s_date)).days + 1)
    elif tx_rows:
        dates = [date.fromisoformat(r["tx_date"]) for r in tx_rows]
        span_days = max(1, (max(dates) - min(dates)).days + 1)

    trends = _build_trend_series(tx_rows, resolved_granularity, s_date, e_date)

    return {
        "date_range": {
            "preset": normalized_preset,
            "start_date": s_date,
            "end_date": e_date,
            "granularity": resolved_granularity,
        },
        "summary": {
            "total_income": total_income,
            "total_expenses": total_expenses,
            "net_cash_flow": net_cash_flow,
            "transaction_count": len(tx_rows),
            "debit_count": debit_count,
            "credit_count": credit_count,
            "avg_daily_spend": round(total_expenses / span_days, 2),
            "top_category": category_breakdown[0] if category_breakdown else None,
            "top_payment_method": (
                payment_method_breakdown[0]
                if payment_method_breakdown and payment_method_breakdown[0]["debit_amount"] > 0
                else None
            ),
        },
        "category_breakdown": category_breakdown,
        "highest_categories": category_breakdown[:5],
        "payment_method_breakdown": payment_method_breakdown,
        "trends": trends,
        "recent_transactions": [t.model_dump() for t in recent_transactions],
    }
