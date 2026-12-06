from __future__ import annotations

import json
import sqlite3
from fastapi import APIRouter, Depends, HTTPException, Query, status

from ..categorizer import allocate_exact_amounts, categorize_transaction
from ..database import db_session
from ..date_utils import resolve_date_range
from ..deps import get_current_user
from ..schemas import (
    AllocationInput,
    AllocationOut,
    CategorizePreviewRequest,
    CategorizePreviewResponse,
    TransactionCreate,
    TransactionOut,
    TransactionUpdate,
)
from ..seed import now_iso

router = APIRouter(tags=["transactions"])


def _normalize_manual_allocations(
    total_amount: float,
    allocations: list[AllocationInput],
) -> tuple[str, list[dict]]:
    buckets = [
        {
            "category": a.category.strip() or "Other",
            "items": [it.strip() for it in a.items if it.strip()],
            "weight": float(a.allocated_amount),
        }
        for a in allocations
    ]
    normalized = allocate_exact_amounts(total_amount, buckets)
    return normalized[0]["category"], normalized


def fetch_transactions_with_allocations(
    conn: sqlite3.Connection,
    tx_rows: list[sqlite3.Row],
) -> list[TransactionOut]:
    if not tx_rows:
        return []

    tx_ids = [int(r["id"]) for r in tx_rows]
    placeholders = ",".join("?" for _ in tx_ids)
    alloc_rows = conn.execute(
        f"""
        SELECT transaction_id, category, items_json, allocated_amount, percentage
        FROM transaction_allocations
        WHERE transaction_id IN ({placeholders})
        ORDER BY allocated_amount DESC, id ASC
        """,
        tx_ids,
    ).fetchall()

    alloc_map: dict[int, list[AllocationOut]] = {tid: [] for tid in tx_ids}
    for ar in alloc_rows:
        try:
            items = json.loads(ar["items_json"] or "[]")
        except json.JSONDecodeError:
            items = []
        alloc_map[int(ar["transaction_id"])].append(
            AllocationOut(
                category=ar["category"],
                items=items,
                allocated_amount=round(float(ar["allocated_amount"]), 2),
                percentage=round(float(ar["percentage"]), 1),
            )
        )

    results: list[TransactionOut] = []
    for r in tx_rows:
        tid = int(r["id"])
        pm_name = r["pm_live_name"] if "pm_live_name" in r.keys() and r["pm_live_name"] else r["payment_method_name"]
        pm_color = r["pm_live_color"] if "pm_live_color" in r.keys() and r["pm_live_color"] else "#6366f1"
        results.append(
            TransactionOut(
                id=tid,
                amount=round(float(r["amount"]), 2),
                type=r["type"],
                tx_date=r["tx_date"],
                payment_method_id=r["payment_method_id"],
                payment_method_name=pm_name,
                payment_method_color=pm_color,
                notes=r["notes"],
                primary_category=r["primary_category"],
                ai_source=r["ai_source"],
                allocations=alloc_map.get(tid, []),
                created_at=r["created_at"],
                updated_at=r["updated_at"],
            )
        )
    return results


@router.post("/api/ai/categorize", response_model=CategorizePreviewResponse)
async def preview_categorization(
    payload: CategorizePreviewRequest,
    _: dict = Depends(get_current_user),
) -> CategorizePreviewResponse:
    primary_cat, allocs, ai_source = await categorize_transaction(
        amount=payload.amount,
        tx_type=payload.type,
        notes=payload.notes,
    )
    return CategorizePreviewResponse(
        primary_category=primary_cat,
        ai_source=ai_source,
        allocations=[AllocationOut(**a) for a in allocs],
    )


@router.get("/api/transactions", response_model=list[TransactionOut])
def list_transactions(
    preset: str | None = Query(default=None),
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
    type: str | None = Query(default=None),
    category: str | None = Query(default=None),
    payment_method_id: int | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: dict = Depends(get_current_user),
) -> list[TransactionOut]:
    user_id = int(current_user["id"])
    clauses = ["t.user_id = ?"]
    params: list = [user_id]

    if preset or start_date or end_date:
        s_date, e_date, _ = resolve_date_range(preset=preset, start_date=start_date, end_date=end_date)
        if s_date:
            clauses.append("t.tx_date >= ?")
            params.append(s_date)
        if e_date:
            clauses.append("t.tx_date <= ?")
            params.append(e_date)

    if type in ("debit", "credit"):
        clauses.append("t.type = ?")
        params.append(type)

    if payment_method_id is not None:
        clauses.append("t.payment_method_id = ?")
        params.append(payment_method_id)

    if category:
        clauses.append(
            """
            (LOWER(t.primary_category) = LOWER(?)
             OR EXISTS (
                 SELECT 1 FROM transaction_allocations ta
                 WHERE ta.transaction_id = t.id AND LOWER(ta.category) = LOWER(?)
             ))
            """
        )
        params.extend([category.strip(), category.strip()])

    if search and search.strip():
        q = f"%{search.strip().lower()}%"
        clauses.append(
            """
            (LOWER(t.notes) LIKE ?
             OR LOWER(t.primary_category) LIKE ?
             OR LOWER(t.payment_method_name) LIKE ?
             OR EXISTS (
                 SELECT 1 FROM transaction_allocations ta
                 WHERE ta.transaction_id = t.id AND (LOWER(ta.items_json) LIKE ? OR LOWER(ta.category) LIKE ?)
             ))
            """
        )
        params.extend([q, q, q, q, q])

    where_sql = " AND ".join(clauses)
    with db_session() as conn:
        rows = conn.execute(
            f"""
            SELECT t.*, pm.name AS pm_live_name, pm.color AS pm_live_color
            FROM transactions t
            LEFT JOIN payment_methods pm ON pm.id = t.payment_method_id
            WHERE {where_sql}
            ORDER BY t.tx_date DESC, t.id DESC
            """,
            params,
        ).fetchall()
        return fetch_transactions_with_allocations(conn, rows)


@router.post("/api/transactions", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
async def create_transaction(
    payload: TransactionCreate,
    current_user: dict = Depends(get_current_user),
) -> TransactionOut:
    user_id = int(current_user["id"])
    amount = round(float(payload.amount), 2)

    with db_session() as conn:
        pm = conn.execute(
            "SELECT id, name, color FROM payment_methods WHERE id = ? AND user_id = ?",
            (payload.payment_method_id, user_id),
        ).fetchone()
    if pm is None:
        raise HTTPException(status_code=404, detail="Selected payment method not found")

    if payload.allocations:
        primary_cat, allocs = _normalize_manual_allocations(amount, payload.allocations)
        ai_source = "manual"
    else:
        primary_cat, allocs, ai_source = await categorize_transaction(
            amount=amount,
            tx_type=payload.type,
            notes=payload.notes,
        )

    now = now_iso()
    with db_session() as conn:
        cur = conn.execute(
            """
            INSERT INTO transactions (
                user_id, amount, type, tx_date, payment_method_id, payment_method_name,
                notes, primary_category, ai_source, created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                amount,
                payload.type,
                payload.tx_date,
                int(pm["id"]),
                pm["name"],
                payload.notes.strip(),
                primary_cat,
                ai_source,
                now,
                now,
            ),
        )
        tx_id = int(cur.lastrowid)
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
        row = conn.execute(
            """
            SELECT t.*, pm.name AS pm_live_name, pm.color AS pm_live_color
            FROM transactions t
            LEFT JOIN payment_methods pm ON pm.id = t.payment_method_id
            WHERE t.id = ?
            """,
            (tx_id,),
        ).fetchone()
        return fetch_transactions_with_allocations(conn, [row])[0]


@router.get("/api/transactions/{tx_id}", response_model=TransactionOut)
def get_transaction(
    tx_id: int,
    current_user: dict = Depends(get_current_user),
) -> TransactionOut:
    user_id = int(current_user["id"])
    with db_session() as conn:
        row = conn.execute(
            """
            SELECT t.*, pm.name AS pm_live_name, pm.color AS pm_live_color
            FROM transactions t
            LEFT JOIN payment_methods pm ON pm.id = t.payment_method_id
            WHERE t.id = ? AND t.user_id = ?
            """,
            (tx_id, user_id),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Transaction not found")
        return fetch_transactions_with_allocations(conn, [row])[0]


@router.put("/api/transactions/{tx_id}", response_model=TransactionOut)
async def update_transaction(
    tx_id: int,
    payload: TransactionUpdate,
    current_user: dict = Depends(get_current_user),
) -> TransactionOut:
    user_id = int(current_user["id"])
    with db_session() as conn:
        existing = conn.execute(
            "SELECT * FROM transactions WHERE id = ? AND user_id = ?",
            (tx_id, user_id),
        ).fetchone()
        if existing is None:
            raise HTTPException(status_code=404, detail="Transaction not found")

        existing_alloc_rows = conn.execute(
            "SELECT category, items_json, allocated_amount FROM transaction_allocations WHERE transaction_id = ? ORDER BY id ASC",
            (tx_id,),
        ).fetchall()

        new_amount = round(float(payload.amount), 2) if payload.amount is not None else round(float(existing["amount"]), 2)
        new_type = payload.type if payload.type is not None else existing["type"]
        new_date = payload.tx_date if payload.tx_date is not None else existing["tx_date"]
        new_notes = payload.notes.strip() if payload.notes is not None else existing["notes"]

        pm_id = existing["payment_method_id"]
        pm_name = existing["payment_method_name"]
        if payload.payment_method_id is not None:
            pm = conn.execute(
                "SELECT id, name FROM payment_methods WHERE id = ? AND user_id = ?",
                (payload.payment_method_id, user_id),
            ).fetchone()
            if pm is None:
                raise HTTPException(status_code=404, detail="Selected payment method not found")
            pm_id = int(pm["id"])
            pm_name = pm["name"]

    notes_changed = payload.notes is not None and new_notes != existing["notes"]
    type_changed = payload.type is not None and new_type != existing["type"]

    if payload.allocations is not None:
        primary_cat, allocs = _normalize_manual_allocations(new_amount, payload.allocations)
        ai_source = "manual"
    elif payload.reanalyze or notes_changed or type_changed:
        primary_cat, allocs, ai_source = await categorize_transaction(
            amount=new_amount,
            tx_type=new_type,
            notes=new_notes,
        )
    else:
        # Preserve existing category split proportions and rescale cleanly to new_amount
        buckets = []
        for ar in existing_alloc_rows:
            try:
                items = json.loads(ar["items_json"] or "[]")
            except json.JSONDecodeError:
                items = []
            buckets.append(
                {
                    "category": ar["category"],
                    "items": items,
                    "weight": max(0.01, float(ar["allocated_amount"])),
                }
            )
        if not buckets:
            buckets = [{"category": existing["primary_category"], "items": [], "weight": 1.0}]
        allocs = allocate_exact_amounts(new_amount, buckets)
        primary_cat = allocs[0]["category"]
        ai_source = existing["ai_source"]

    with db_session() as conn:
        conn.execute(
            """
            UPDATE transactions
            SET amount = ?, type = ?, tx_date = ?, payment_method_id = ?, payment_method_name = ?,
                notes = ?, primary_category = ?, ai_source = ?, updated_at = ?
            WHERE id = ? AND user_id = ?
            """,
            (
                new_amount,
                new_type,
                new_date,
                pm_id,
                pm_name,
                new_notes,
                primary_cat,
                ai_source,
                now_iso(),
                tx_id,
                user_id,
            ),
        )
        conn.execute("DELETE FROM transaction_allocations WHERE transaction_id = ?", (tx_id,))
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

        row = conn.execute(
            """
            SELECT t.*, pm.name AS pm_live_name, pm.color AS pm_live_color
            FROM transactions t
            LEFT JOIN payment_methods pm ON pm.id = t.payment_method_id
            WHERE t.id = ?
            """,
            (tx_id,),
        ).fetchone()
        return fetch_transactions_with_allocations(conn, [row])[0]


@router.delete("/api/transactions/{tx_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(
    tx_id: int,
    current_user: dict = Depends(get_current_user),
) -> None:
    user_id = int(current_user["id"])
    with db_session() as conn:
        res = conn.execute(
            "DELETE FROM transactions WHERE id = ? AND user_id = ?",
            (tx_id, user_id),
        )
        if res.rowcount == 0:
            raise HTTPException(status_code=404, detail="Transaction not found")
