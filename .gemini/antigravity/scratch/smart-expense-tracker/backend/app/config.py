from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BASE_DIR / ".env"
load_dotenv(ENV_PATH)

DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

DB_PATH = os.getenv("EXPENSE_DB_PATH", str(DATA_DIR / "expenses.db"))
SECRET_KEY = os.getenv("EXPENSE_SECRET_KEY", "smartspend-dev-secret-change-in-prod-9f2a8c")
TOKEN_TTL_SECONDS = int(os.getenv("EXPENSE_TOKEN_TTL_SECONDS", str(60 * 60 * 24 * 7)))
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")


def get_gemini_api_key() -> str:
    """Return the currently configured Gemini API key from environment or .env."""
    return os.getenv("GEMINI_API_KEY", "").strip()


def set_gemini_api_key(api_key: str) -> None:
    """Update Gemini API key in process environment and local .env file."""
    cleaned = api_key.strip()
    if cleaned:
        os.environ["GEMINI_API_KEY"] = cleaned
    else:
        os.environ.pop("GEMINI_API_KEY", None)

    existing_lines: list[str] = []
    if ENV_PATH.exists():
        existing_lines = ENV_PATH.read_text(encoding="utf-8").splitlines()

    filtered = [line for line in existing_lines if not line.startswith("GEMINI_API_KEY=")]
    if cleaned:
        filtered.append(f"GEMINI_API_KEY={cleaned}")
    ENV_PATH.write_text("\n".join(filtered) + ("\n" if filtered else ""), encoding="utf-8")
