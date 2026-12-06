from __future__ import annotations

import sqlite3
from fastapi import APIRouter, Depends, HTTPException, status

from ..database import db_session
from ..deps import get_current_user
from ..schemas import PaymentMethodCreate, PaymentMethodOut, PaymentMethodUpdate
from ..seed import now_iso

router = APIRouter(prefix="/api/payment-methods", tags=["payment-methods"])


def _row_to_method(row: sqlite3.Row) -> PaymentMethodOut:
    return PaymentMethodOut(
        id=int(row["id"]),
        name=row["name"],
        base_type=row["base_type"],
        is_default=bool(row["is_default"]),
        color=row["color"],
        created_at=row["created_at"],
    )


@router.get("", response_model=list[PaymentMethodOut])
def list_payment_methods(current_user: dict = Depends(get_current_user)) -> list[PaymentMethodOut]:
    user_id = int(current_user["id"])
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT id, name, base_type, is_default, color, created_at
            FROM payment_methods
            WHERE user_id = ?
            ORDER BY is_default DESC, id ASC
            """,
            (user_id,),
        ).fetchall()
    return [_row_to_method(r) for r in rows]


@router.post("", response_model=PaymentMethodOut, status_code=status.HTTP_201_CREATED)
def create_payment_method(
    payload: PaymentMethodCreate,
    current_user: dict = Depends(get_current_user),
) -> PaymentMethodOut:
    user_id = int(current_user["id"])
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Payment method name cannot be empty")

    with db_session() as conn:
        dup = conn.execute(
            "SELECT id FROM payment_methods WHERE user_id = ? AND LOWER(name) = LOWER(?)",
            (user_id, name),
        ).fetchone()
        if dup is not None:
            raise HTTPException(status_code=409, detail="A payment method with this name already exists")

        cur = conn.execute(
            """
            INSERT INTO payment_methods (user_id, name, base_type, is_default, color, created_at)
            VALUES (?, ?, ?, 0, ?, ?)
            """,
            (user_id, name, payload.base_type, payload.color, now_iso()),
        )
        row = conn.execute("SELECT * FROM payment_methods WHERE id = ?", (cur.lastrowid,)).fetchone()

    return _row_to_method(row)


@router.put("/{method_id}", response_model=PaymentMethodOut)
def update_payment_method(
    method_id: int,
    payload: PaymentMethodUpdate,
    current_user: dict = Depends(get_current_user),
) -> PaymentMethodOut:
    user_id = int(current_user["id"])
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM payment_methods WHERE id = ? AND user_id = ?",
            (method_id, user_id),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Payment method not found")

        new_name = payload.name.strip() if payload.name is not None else row["name"]
        if not new_name:
            raise HTTPException(status_code=400, detail="Payment method name cannot be empty")

        if new_name.lower() != row["name"].lower():
            dup = conn.execute(
                "SELECT id FROM payment_methods WHERE user_id = ? AND LOWER(name) = LOWER(?) AND id != ?",
                (user_id, new_name, method_id),
            ).fetchone()
            if dup is not None:
                raise HTTPException(status_code=409, detail="A payment method with this name already exists")

        new_base_type = payload.base_type if payload.base_type is not None else row["base_type"]
        new_color = payload.color if payload.color is not None else row["color"]

        conn.execute(
            "UPDATE payment_methods SET name = ?, base_type = ?, color = ? WHERE id = ? AND user_id = ?",
            (new_name, new_base_type, new_color, method_id, user_id),
        )
        # Keep historical transactions synced to renamed method
        conn.execute(
            "UPDATE transactions SET payment_method_name = ? WHERE payment_method_id = ? AND user_id = ?",
            (new_name, method_id, user_id),
        )
        updated = conn.execute("SELECT * FROM payment_methods WHERE id = ?", (method_id,)).fetchone()

    return _row_to_method(updated)


@router.delete("/{method_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_payment_method(
    method_id: int,
    current_user: dict = Depends(get_current_user),
) -> None:
    user_id = int(current_user["id"])
    with db_session() as conn:
        total = conn.execute(
            "SELECT COUNT(*) AS cnt FROM payment_methods WHERE user_id = ?",
            (user_id,),
        ).fetchone()["cnt"]
        if total <= 1:
            raise HTTPException(
                status_code=400,
                detail="You must keep at least one payment method",
            )

        row = conn.execute(
            "SELECT id FROM payment_methods WHERE id = ? AND user_id = ?",
            (method_id, user_id),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Payment method not found")

        conn.execute("DELETE FROM payment_methods WHERE id = ? AND user_id = ?", (method_id, user_id))
