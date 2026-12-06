from __future__ import annotations

from datetime import date, timedelta


def resolve_date_range(
    preset: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    today: date | None = None,
) -> tuple[str | None, str | None, str]:
    """
    Resolve a date preset or custom range into (start_iso, end_iso, normalized_preset).
    Supports: today, yesterday, last_7_days, last_30_days, current_month, previous_month, custom, all.
    """
    ref = today or date.today()
    key = (preset or "").strip().lower()

    if key == "today":
        iso = ref.isoformat()
        return iso, iso, "today"
    if key == "yesterday":
        y = (ref - timedelta(days=1)).isoformat()
        return y, y, "yesterday"
    if key == "last_7_days":
        return (ref - timedelta(days=6)).isoformat(), ref.isoformat(), "last_7_days"
    if key == "last_30_days":
        return (ref - timedelta(days=29)).isoformat(), ref.isoformat(), "last_30_days"
    if key == "current_month":
        first = ref.replace(day=1)
        return first.isoformat(), ref.isoformat(), "current_month"
    if key == "previous_month":
        first_this = ref.replace(day=1)
        last_prev = first_this - timedelta(days=1)
        first_prev = last_prev.replace(day=1)
        return first_prev.isoformat(), last_prev.isoformat(), "previous_month"
    if key == "all":
        return None, None, "all"

    if start_date or end_date:
        s = start_date or None
        e = end_date or None
        if s and e and s > e:
            s, e = e, s
        return s, e, "custom"

    # Default to last 30 days when unspecified
    return (ref - timedelta(days=29)).isoformat(), ref.isoformat(), "last_30_days"
