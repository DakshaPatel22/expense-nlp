from __future__ import annotations

import sqlite3
from fastapi import APIRouter, Depends, HTTPException, status

from ..config import GEMINI_MODEL, get_gemini_api_key, set_gemini_api_key
from ..database import db_session
from ..deps import get_current_user
from ..schemas import (
    AuthResponse,
    GeminiConfigRequest,
    GeminiConfigStatus,
    UserLoginRequest,
    UserOut,
    UserProfileUpdateRequest,
    UserRegisterRequest,
)
from ..security import create_access_token, hash_password, verify_password
from ..seed import now_iso, seed_default_payment_methods

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _row_to_user(row: sqlite3.Row | dict) -> UserOut:
    return UserOut(
        id=int(row["id"]),
        full_name=row["full_name"],
        email=row["email"],
        currency=row["currency"],
        monthly_budget=row["monthly_budget"],
        created_at=row["created_at"],
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegisterRequest) -> AuthResponse:
    now = now_iso()
    pw_hash = hash_password(payload.password)

    with db_session() as conn:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (payload.email,)).fetchone()
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists",
            )

        cur = conn.execute(
            """
            INSERT INTO users (full_name, email, password_hash, currency, monthly_budget, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.full_name.strip(),
                payload.email,
                pw_hash,
                payload.currency.upper(),
                payload.monthly_budget,
                now,
                now,
            ),
        )
        user_id = int(cur.lastrowid)
        seed_default_payment_methods(conn, user_id)

        user_row = conn.execute(
            "SELECT id, full_name, email, currency, monthly_budget, created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()

    token = create_access_token(user_id=user_id, email=payload.email)
    return AuthResponse(access_token=token, user=_row_to_user(user_row))


@router.post("/login", response_model=AuthResponse)
def login(payload: UserLoginRequest) -> AuthResponse:
    with db_session() as conn:
        row = conn.execute(
            "SELECT id, full_name, email, password_hash, currency, monthly_budget, created_at FROM users WHERE email = ?",
            (payload.email,),
        ).fetchone()

    if row is None or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    token = create_access_token(user_id=int(row["id"]), email=row["email"])
    return AuthResponse(access_token=token, user=_row_to_user(row))


@router.get("/me", response_model=UserOut)
def get_me(current_user: dict = Depends(get_current_user)) -> UserOut:
    return _row_to_user(current_user)


@router.put("/profile", response_model=UserOut)
def update_profile(
    payload: UserProfileUpdateRequest,
    current_user: dict = Depends(get_current_user),
) -> UserOut:
    user_id = int(current_user["id"])
    with db_session() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="User not found")

        new_email = payload.email if payload.email is not None else row["email"]
        if new_email != row["email"]:
            dup = conn.execute("SELECT id FROM users WHERE email = ? AND id != ?", (new_email, user_id)).fetchone()
            if dup is not None:
                raise HTTPException(status_code=409, detail="Email is already in use")

        new_password_hash = row["password_hash"]
        if payload.new_password is not None:
            if not payload.current_password or not verify_password(payload.current_password, row["password_hash"]):
                raise HTTPException(status_code=400, detail="Current password is incorrect")
            new_password_hash = hash_password(payload.new_password)

        new_name = payload.full_name.strip() if payload.full_name is not None else row["full_name"]
        new_currency = payload.currency.upper() if payload.currency is not None else row["currency"]
        new_budget = payload.monthly_budget if "monthly_budget" in payload.model_fields_set else row["monthly_budget"]

        conn.execute(
            """
            UPDATE users
            SET full_name = ?, email = ?, password_hash = ?, currency = ?, monthly_budget = ?, updated_at = ?
            WHERE id = ?
            """,
            (new_name, new_email, new_password_hash, new_currency, new_budget, now_iso(), user_id),
        )
        updated = conn.execute(
            "SELECT id, full_name, email, currency, monthly_budget, created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()

    return _row_to_user(updated)


@router.get("/ai-config", response_model=GeminiConfigStatus)
def get_ai_config(_: dict = Depends(get_current_user)) -> GeminiConfigStatus:
    configured = bool(get_gemini_api_key())
    return GeminiConfigStatus(
        configured=configured,
        model=GEMINI_MODEL,
        mode="Gemini API + Local NLP Fallback" if configured else "Local NLP & Rule Engine",
    )


@router.put("/ai-config", response_model=GeminiConfigStatus)
def update_ai_config(
    payload: GeminiConfigRequest,
    _: dict = Depends(get_current_user),
) -> GeminiConfigStatus:
    set_gemini_api_key(payload.api_key)
    configured = bool(get_gemini_api_key())
    return GeminiConfigStatus(
        configured=configured,
        model=GEMINI_MODEL,
        mode="Gemini API + Local NLP Fallback" if configured else "Local NLP & Rule Engine",
    )
