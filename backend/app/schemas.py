from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field, field_validator


TransactionType = Literal["debit", "credit"]
BasePaymentType = Literal["UPI", "Credit Card", "Debit Card", "Cash", "Net Banking", "Other"]


class UserRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=4, max_length=150)
    password: str = Field(..., min_length=6, max_length=128)
    currency: str = Field(default="INR", min_length=3, max_length=5)
    monthly_budget: float | None = Field(default=None, ge=0)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Please provide a valid email address")
        return cleaned


class UserLoginRequest(BaseModel):
    email: str = Field(..., min_length=4, max_length=150)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return v.strip().lower()


class UserProfileUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=100)
    email: str | None = Field(default=None, min_length=4, max_length=150)
    currency: str | None = Field(default=None, min_length=3, max_length=5)
    monthly_budget: float | None = Field(default=None, ge=0)
    current_password: str | None = Field(default=None, min_length=1, max_length=128)
    new_password: str | None = Field(default=None, min_length=6, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip().lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Please provide a valid email address")
        return cleaned


class UserOut(BaseModel):
    id: int
    full_name: str
    email: str
    currency: str
    monthly_budget: float | None
    created_at: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class PaymentMethodCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=60)
    base_type: BasePaymentType = "UPI"
    color: str = Field(default="#6366f1", pattern=r"^#[0-9A-Fa-f]{6}$")


class PaymentMethodUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=60)
    base_type: BasePaymentType | None = None
    color: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")


class PaymentMethodOut(BaseModel):
    id: int
    name: str
    base_type: str
    is_default: bool
    color: str
    created_at: str


class AllocationInput(BaseModel):
    category: str = Field(..., min_length=1, max_length=80)
    items: list[str] = Field(default_factory=list)
    allocated_amount: float = Field(..., gt=0)


class AllocationOut(BaseModel):
    category: str
    items: list[str]
    allocated_amount: float
    percentage: float


class CategorizePreviewRequest(BaseModel):
    amount: float = Field(..., gt=0)
    type: TransactionType = "debit"
    notes: str = Field(default="", max_length=1000)


class CategorizePreviewResponse(BaseModel):
    primary_category: str
    ai_source: str
    allocations: list[AllocationOut]


class TransactionCreate(BaseModel):
    amount: float = Field(..., gt=0)
    type: TransactionType = "debit"
    tx_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    payment_method_id: int
    notes: str = Field(default="", max_length=1000)
    allocations: list[AllocationInput] | None = None


class TransactionUpdate(BaseModel):
    amount: float | None = Field(default=None, gt=0)
    type: TransactionType | None = None
    tx_date: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    payment_method_id: int | None = None
    notes: str | None = Field(default=None, max_length=1000)
    allocations: list[AllocationInput] | None = None
    reanalyze: bool = False


class TransactionOut(BaseModel):
    id: int
    amount: float
    type: TransactionType
    tx_date: str
    payment_method_id: int | None
    payment_method_name: str
    payment_method_color: str
    notes: str
    primary_category: str
    ai_source: str
    allocations: list[AllocationOut]
    created_at: str
    updated_at: str


class GeminiConfigRequest(BaseModel):
    api_key: str = Field(default="", max_length=300)


class GeminiConfigStatus(BaseModel):
    configured: bool
    model: str
    mode: str
