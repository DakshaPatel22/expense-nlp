from __future__ import annotations

import json
import re
from collections import defaultdict
from typing import Any

import httpx

from .config import GEMINI_MODEL, get_gemini_api_key

ALLOWED_CATEGORIES = [
    "Food & Groceries",
    "Dining & Takeout",
    "Personal Care",
    "Household Essentials",
    "Transport & Fuel",
    "Bills & Utilities",
    "Shopping & Apparel",
    "Health & Pharmacy",
    "Entertainment",
    "Subscriptions",
    "Education",
    "Travel",
    "Salary & Income",
    "Transfers & Refunds",
    "Other",
]

# Multi-word phrases are matched before single tokens.
PHRASE_CATEGORY_MAP: list[tuple[str, str]] = [
    # Household Essentials (oil disambiguation first)
    ("cooking oil", "Household Essentials"),
    ("sunflower oil", "Household Essentials"),
    ("mustard oil", "Household Essentials"),
    ("olive oil", "Household Essentials"),
    ("groundnut oil", "Household Essentials"),
    ("vegetable oil", "Household Essentials"),
    ("refined oil", "Household Essentials"),
    ("edible oil", "Household Essentials"),
    ("dishwash", "Household Essentials"),
    ("dish soap", "Household Essentials"),
    ("washing powder", "Household Essentials"),
    ("laundry detergent", "Household Essentials"),
    ("fabric softener", "Household Essentials"),
    ("floor cleaner", "Household Essentials"),
    ("toilet cleaner", "Household Essentials"),
    ("garbage bag", "Household Essentials"),
    ("trash bag", "Household Essentials"),
    ("aluminum foil", "Household Essentials"),
    ("aluminium foil", "Household Essentials"),
    ("paper towel", "Household Essentials"),
    ("tissue paper", "Household Essentials"),
    ("air freshener", "Household Essentials"),
    ("mosquito repellent", "Household Essentials"),
    # Personal Care
    ("hair oil", "Personal Care"),
    ("coconut oil", "Personal Care"),
    ("almond oil", "Personal Care"),
    ("beard oil", "Personal Care"),
    ("body wash", "Personal Care"),
    ("face wash", "Personal Care"),
    ("hand wash", "Personal Care"),
    ("skin care", "Personal Care"),
    ("hair care", "Personal Care"),
    ("lip balm", "Personal Care"),
    ("shaving cream", "Personal Care"),
    ("sanitary pad", "Personal Care"),
    ("salon haircut", "Personal Care"),
    # Food & Groceries
    ("ice cream", "Food & Groceries"),
    ("peanut butter", "Food & Groceries"),
    ("green tea", "Food & Groceries"),
    ("olive", "Food & Groceries"),
    ("dry fruits", "Food & Groceries"),
    ("cold drink", "Food & Groceries"),
    ("soft drink", "Food & Groceries"),
    # Transport & Fuel
    ("engine oil", "Transport & Fuel"),
    ("motor oil", "Transport & Fuel"),
    ("metro card", "Transport & Fuel"),
    ("metro recharge", "Transport & Fuel"),
    ("auto rickshaw", "Transport & Fuel"),
    ("cab ride", "Transport & Fuel"),
    ("fuel refill", "Transport & Fuel"),
    ("petrol pump", "Transport & Fuel"),
    ("fastag", "Transport & Fuel"),
    # Bills & Utilities
    ("electricity bill", "Bills & Utilities"),
    ("power bill", "Bills & Utilities"),
    ("water bill", "Bills & Utilities"),
    ("gas bill", "Bills & Utilities"),
    ("gas cylinder", "Bills & Utilities"),
    ("lpg cylinder", "Bills & Utilities"),
    ("wifi bill", "Bills & Utilities"),
    ("broadband bill", "Bills & Utilities"),
    ("internet bill", "Bills & Utilities"),
    ("mobile recharge", "Bills & Utilities"),
    ("phone recharge", "Bills & Utilities"),
    ("dth recharge", "Bills & Utilities"),
    ("house rent", "Bills & Utilities"),
    ("society maintenance", "Bills & Utilities"),
    # Health & Pharmacy
    ("vitamin c", "Health & Pharmacy"),
    ("vitamin d", "Health & Pharmacy"),
    ("blood test", "Health & Pharmacy"),
    ("doctor consultation", "Health & Pharmacy"),
    ("health checkup", "Health & Pharmacy"),
    ("cough syrup", "Health & Pharmacy"),
    ("eye drops", "Health & Pharmacy"),
    ("first aid", "Health & Pharmacy"),
    # Entertainment & Subscriptions
    ("movie ticket", "Entertainment"),
    ("movie tickets", "Entertainment"),
    ("gym membership", "Subscriptions"),
    ("cloud storage", "Subscriptions"),
    # Travel
    ("flight ticket", "Travel"),
    ("train ticket", "Travel"),
    ("bus ticket", "Travel"),
    ("hotel booking", "Travel"),
]

KEYWORD_CATEGORY_MAP: dict[str, str] = {
    # Food & Groceries
    "paneer": "Food & Groceries",
    "bread": "Food & Groceries",
    "milk": "Food & Groceries",
    "curd": "Food & Groceries",
    "yogurt": "Food & Groceries",
    "cheese": "Food & Groceries",
    "butter": "Food & Groceries",
    "ghee": "Food & Groceries",
    "eggs": "Food & Groceries",
    "egg": "Food & Groceries",
    "rice": "Food & Groceries",
    "atta": "Food & Groceries",
    "flour": "Food & Groceries",
    "dal": "Food & Groceries",
    "lentils": "Food & Groceries",
    "sugar": "Food & Groceries",
    "salt": "Food & Groceries",
    "spices": "Food & Groceries",
    "masala": "Food & Groceries",
    "tea": "Food & Groceries",
    "coffee": "Food & Groceries",
    "fruits": "Food & Groceries",
    "fruit": "Food & Groceries",
    "apple": "Food & Groceries",
    "banana": "Food & Groceries",
    "bananas": "Food & Groceries",
    "mango": "Food & Groceries",
    "vegetables": "Food & Groceries",
    "veggies": "Food & Groceries",
    "onion": "Food & Groceries",
    "onions": "Food & Groceries",
    "tomato": "Food & Groceries",
    "tomatoes": "Food & Groceries",
    "potato": "Food & Groceries",
    "potatoes": "Food & Groceries",
    "spinach": "Food & Groceries",
    "chicken": "Food & Groceries",
    "fish": "Food & Groceries",
    "mutton": "Food & Groceries",
    "tofu": "Food & Groceries",
    "oats": "Food & Groceries",
    "cereal": "Food & Groceries",
    "biscuits": "Food & Groceries",
    "chips": "Food & Groceries",
    "snacks": "Food & Groceries",
    "chocolate": "Food & Groceries",
    "juice": "Food & Groceries",
    "water": "Food & Groceries",
    "groceries": "Food & Groceries",
    "grocery": "Food & Groceries",
    "noodles": "Food & Groceries",
    "pasta": "Food & Groceries",
    "jam": "Food & Groceries",
    "honey": "Food & Groceries",
    "sauce": "Food & Groceries",
    "ketchup": "Food & Groceries",
    # Dining & Takeout
    "biryani": "Dining & Takeout",
    "pizza": "Dining & Takeout",
    "burger": "Dining & Takeout",
    "sandwich": "Dining & Takeout",
    "dosa": "Dining & Takeout",
    "idli": "Dining & Takeout",
    "thali": "Dining & Takeout",
    "lunch": "Dining & Takeout",
    "dinner": "Dining & Takeout",
    "breakfast": "Dining & Takeout",
    "brunch": "Dining & Takeout",
    "cafe": "Dining & Takeout",
    "restaurant": "Dining & Takeout",
    "latte": "Dining & Takeout",
    "cappuccino": "Dining & Takeout",
    "espresso": "Dining & Takeout",
    "boba": "Dining & Takeout",
    "takeout": "Dining & Takeout",
    "coke": "Dining & Takeout",
    "momos": "Dining & Takeout",
    "rolls": "Dining & Takeout",
    # Personal Care
    "shampoo": "Personal Care",
    "conditioner": "Personal Care",
    "soap": "Personal Care",
    "facewash": "Personal Care",
    "bodywash": "Personal Care",
    "moisturizer": "Personal Care",
    "sunscreen": "Personal Care",
    "lotion": "Personal Care",
    "toothpaste": "Personal Care",
    "toothbrush": "Personal Care",
    "mouthwash": "Personal Care",
    "deodorant": "Personal Care",
    "deo": "Personal Care",
    "perfume": "Personal Care",
    "razor": "Personal Care",
    "trimmer": "Personal Care",
    "comb": "Personal Care",
    "haircut": "Personal Care",
    "salon": "Personal Care",
    "spa": "Personal Care",
    "serum": "Personal Care",
    "cleanser": "Personal Care",
    "skincare": "Personal Care",
    "cosmetics": "Personal Care",
    # Household Essentials
    "oil": "Household Essentials",
    "detergent": "Household Essentials",
    "surf": "Household Essentials",
    "tide": "Household Essentials",
    "ariel": "Household Essentials",
    "vim": "Household Essentials",
    "harpic": "Household Essentials",
    "lizol": "Household Essentials",
    "cleaner": "Household Essentials",
    "sponge": "Household Essentials",
    "scrubber": "Household Essentials",
    "mop": "Household Essentials",
    "broom": "Household Essentials",
    "tissues": "Household Essentials",
    "napkins": "Household Essentials",
    "foil": "Household Essentials",
    "bulb": "Household Essentials",
    "batteries": "Household Essentials",
    "battery": "Household Essentials",
    "candle": "Household Essentials",
    "candles": "Household Essentials",
    "bucket": "Household Essentials",
    "hangers": "Household Essentials",
    "utensils": "Household Essentials",
    # Transport & Fuel
    "uber": "Transport & Fuel",
    "ola": "Transport & Fuel",
    "rapido": "Transport & Fuel",
    "cab": "Transport & Fuel",
    "taxi": "Transport & Fuel",
    "auto": "Transport & Fuel",
    "rickshaw": "Transport & Fuel",
    "metro": "Transport & Fuel",
    "petrol": "Transport & Fuel",
    "diesel": "Transport & Fuel",
    "fuel": "Transport & Fuel",
    "parking": "Transport & Fuel",
    "toll": "Transport & Fuel",
    "commute": "Transport & Fuel",
    # Bills & Utilities
    "electricity": "Bills & Utilities",
    "wifi": "Bills & Utilities",
    "broadband": "Bills & Utilities",
    "internet": "Bills & Utilities",
    "recharge": "Bills & Utilities",
    "airtel": "Bills & Utilities",
    "jio": "Bills & Utilities",
    "vodafone": "Bills & Utilities",
    "bescom": "Bills & Utilities",
    "rent": "Bills & Utilities",
    "maintenance": "Bills & Utilities",
    "cylinder": "Bills & Utilities",
    "utility": "Bills & Utilities",
    "utilities": "Bills & Utilities",
    "postpaid": "Bills & Utilities",
    # Shopping & Apparel
    "shirt": "Shopping & Apparel",
    "tshirt": "Shopping & Apparel",
    "jeans": "Shopping & Apparel",
    "shoes": "Shopping & Apparel",
    "sneakers": "Shopping & Apparel",
    "jacket": "Shopping & Apparel",
    "dress": "Shopping & Apparel",
    "kurta": "Shopping & Apparel",
    "socks": "Shopping & Apparel",
    "watch": "Shopping & Apparel",
    "bag": "Shopping & Apparel",
    "backpack": "Shopping & Apparel",
    "earphones": "Shopping & Apparel",
    "headphones": "Shopping & Apparel",
    "charger": "Shopping & Apparel",
    "cable": "Shopping & Apparel",
    "mouse": "Shopping & Apparel",
    "keyboard": "Shopping & Apparel",
    # Health & Pharmacy
    "medicine": "Health & Pharmacy",
    "medicines": "Health & Pharmacy",
    "paracetamol": "Health & Pharmacy",
    "dolo": "Health & Pharmacy",
    "tablet": "Health & Pharmacy",
    "tablets": "Health & Pharmacy",
    "capsule": "Health & Pharmacy",
    "syrup": "Health & Pharmacy",
    "bandaid": "Health & Pharmacy",
    "bandage": "Health & Pharmacy",
    "pharmacy": "Health & Pharmacy",
    "clinic": "Health & Pharmacy",
    "hospital": "Health & Pharmacy",
    "doctor": "Health & Pharmacy",
    "dentist": "Health & Pharmacy",
    "vitamins": "Health & Pharmacy",
    "supplement": "Health & Pharmacy",
    "protein": "Health & Pharmacy",
    # Entertainment
    "movie": "Entertainment",
    "cinema": "Entertainment",
    "pvr": "Entertainment",
    "inox": "Entertainment",
    "concert": "Entertainment",
    "gaming": "Entertainment",
    "game": "Entertainment",
    "bowling": "Entertainment",
    "book": "Entertainment",
    "books": "Entertainment",
    # Subscriptions
    "netflix": "Subscriptions",
    "spotify": "Subscriptions",
    "prime": "Subscriptions",
    "hotstar": "Subscriptions",
    "youtube": "Subscriptions",
    "icloud": "Subscriptions",
    "subscription": "Subscriptions",
    "membership": "Subscriptions",
    "gym": "Subscriptions",
    # Education
    "course": "Education",
    "tuition": "Education",
    "udemy": "Education",
    "coursera": "Education",
    "exam": "Education",
    "stationery": "Education",
    "notebook": "Education",
    "notebooks": "Education",
    "pen": "Education",
    # Travel
    "flight": "Travel",
    "indigo": "Travel",
    "airlines": "Travel",
    "hotel": "Travel",
    "airbnb": "Travel",
    "irctc": "Travel",
    "train": "Travel",
    "makemytrip": "Travel",
    "vacation": "Travel",
    "trip": "Travel",
    # Salary & Income / Transfers
    "salary": "Salary & Income",
    "payroll": "Salary & Income",
    "stipend": "Salary & Income",
    "bonus": "Salary & Income",
    "freelance": "Salary & Income",
    "dividend": "Salary & Income",
    "interest": "Salary & Income",
    "income": "Salary & Income",
    "refund": "Transfers & Refunds",
    "cashback": "Transfers & Refunds",
    "reimbursement": "Transfers & Refunds",
    "transfer": "Transfers & Refunds",
}

MERCHANT_CONTEXT_MAP: dict[str, str] = {
    "zepto": "Food & Groceries",
    "blinkit": "Food & Groceries",
    "instamart": "Food & Groceries",
    "bigbasket": "Food & Groceries",
    "dmart": "Food & Groceries",
    "jiomart": "Food & Groceries",
    "grofers": "Food & Groceries",
    "kirana": "Food & Groceries",
    "zomato": "Dining & Takeout",
    "swiggy": "Dining & Takeout",
    "starbucks": "Dining & Takeout",
    "dominos": "Dining & Takeout",
    "mcdonalds": "Dining & Takeout",
    "kfc": "Dining & Takeout",
    "uber": "Transport & Fuel",
    "ola": "Transport & Fuel",
    "rapido": "Transport & Fuel",
    "apollo": "Health & Pharmacy",
    "pharmeasy": "Health & Pharmacy",
    "1mg": "Health & Pharmacy",
    "medplus": "Health & Pharmacy",
    "myntra": "Shopping & Apparel",
    "ajio": "Shopping & Apparel",
    "amazon": "Shopping & Apparel",
    "flipkart": "Shopping & Apparel",
    "nykaa": "Personal Care",
    "bookmyshow": "Entertainment",
}


def allocate_exact_amounts(
    total_amount: float,
    weighted_buckets: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """
    Distribute total_amount across category buckets in exact paise/cents so that
    sum(allocated_amount) == round(total_amount, 2) and percentages sum cleanly.
    """
    total_cents = max(1, round(float(total_amount) * 100))
    if not weighted_buckets:
        return [
            {
                "category": "Other",
                "items": [],
                "allocated_amount": round(total_cents / 100.0, 2),
                "percentage": 100.0,
            }
        ]

    total_weight = sum(max(0.0001, float(b.get("weight", 1.0))) for b in weighted_buckets)
    raw_cents = [
        (max(0.0001, float(b.get("weight", 1.0))) / total_weight) * total_cents
        for b in weighted_buckets
    ]
    floored = [int(x) for x in raw_cents]
    remainder = total_cents - sum(floored)

    # Distribute remainder cents by largest fractional parts
    order = sorted(
        range(len(weighted_buckets)),
        key=lambda i: (raw_cents[i] - floored[i], raw_cents[i]),
        reverse=True,
    )
    for idx in order[:remainder]:
        floored[idx] += 1

    # Ensure every non-empty bucket gets at least 1 cent if total_cents >= len(buckets)
    if total_cents >= len(weighted_buckets):
        for i in range(len(floored)):
            if floored[i] == 0:
                donor = max(range(len(floored)), key=lambda j: floored[j])
                if floored[donor] > 1:
                    floored[donor] -= 1
                    floored[i] += 1

    results: list[dict[str, Any]] = []
    for bucket, cents in zip(weighted_buckets, floored):
        pct = round((cents / total_cents) * 100.0, 1)
        results.append(
            {
                "category": bucket["category"],
                "items": bucket.get("items", []),
                "allocated_amount": round(cents / 100.0, 2),
                "percentage": pct,
            }
        )

    # Sort descending by allocated_amount for clean presentation
    results.sort(key=lambda r: r["allocated_amount"], reverse=True)
    return results


def _format_item_name(raw: str) -> str:
    cleaned = re.sub(r"\s+", " ", raw).strip(" .,-:;!?")
    if not cleaned:
        return ""
    return " ".join(word.capitalize() if not word.isupper() else word for word in cleaned.split(" "))


def _extract_merchant_context(lower_text: str) -> str | None:
    for merchant, cat in MERCHANT_CONTEXT_MAP.items():
        if re.search(rf"\b{re.escape(merchant)}\b", lower_text):
            return cat
    return None


def _match_phrase_or_keyword(token_lower: str) -> str | None:
    for phrase, cat in PHRASE_CATEGORY_MAP:
        if phrase in token_lower:
            return cat

    words = re.findall(r"[a-z0-9]+", token_lower)
    for w in words:
        if w in KEYWORD_CATEGORY_MAP:
            return KEYWORD_CATEGORY_MAP[w]
        if w.endswith("s") and len(w) > 3 and w[:-1] in KEYWORD_CATEGORY_MAP:
            return KEYWORD_CATEGORY_MAP[w[:-1]]
    return None


def _extract_candidate_items(notes: str) -> list[tuple[str, float | None]]:
    """
    Parse natural-language descriptions like:
    - "Paid ₹120 for a Zepto order containing paneer, shampoo, and oil."
    - "Purchased paneer, shampoo, cooking oil, and bread from Zepto for ₹450."
    - "Bought milk 60, eggs 80 and detergent 160"
    """
    text = notes.strip()
    if not text:
        return []

    # Narrow down to item list after markers like "containing", "including", "with", "items:"
    marker_match = re.search(
        r"\b(?:containing|including|includes|items\s*:|order\s+of|bought|purchased|ordered)\b",
        text,
        flags=re.IGNORECASE,
    )
    if marker_match:
        # Only slice if "containing"/"including"/"items:" or if "bought/purchased/ordered" starts near beginning
        keyword = marker_match.group(0).lower()
        if keyword in ("containing", "including", "includes", "order of") or "items" in keyword:
            text = text[marker_match.end() :]
        else:
            # e.g., "Purchased paneer, shampoo... from Zepto for ₹450"
            text = text[marker_match.end() :]

    # Remove trailing merchant / payment / total amount clauses
    text = re.sub(
        r"\b(?:from|at|on|via|through)\s+[A-Za-z0-9\s&.-]{1,40}?(?=\s+(?:for|worth|costing|total)\b|$)",
        "",
        text,
        flags=re.IGNORECASE,
    )
    text = re.sub(
        r"\b(?:for|worth|costing|total(?:ing)?|amount)\s*(?:₹|rs\.?|inr)?\s*\d+(?:[.,]\d+)?\b.*$",
        "",
        text,
        flags=re.IGNORECASE,
    )
    text = re.sub(r"^(?:paid\s*)?(?:₹|rs\.?|inr)\s*\d+(?:[.,]\d+)?\s*(?:for)?\s*", "", text, flags=re.IGNORECASE)

    # Split into item chunks (handles Oxford comma ", and ...")
    raw_chunks = re.split(
        r"\s*,\s*(?:and\b\s*)?|\s+&\s+|\s+\+\s+|\s+\band\b\s+|;|\n",
        text,
        flags=re.IGNORECASE,
    )

    items: list[tuple[str, float | None]] = []
    for chunk in raw_chunks:
        part = chunk.strip(" .,-:;!?")
        if not part:
            continue

        # Extract optional inline price e.g. "paneer 90" or "paneer ₹90" or "paneer (90)"
        inline_price: float | None = None
        price_match = re.search(r"(?:\(|-|:|\s)(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d{1,2})?)\)?$", part, flags=re.IGNORECASE)
        if price_match:
            val = float(price_match.group(1))
            if val > 0:
                inline_price = val
                part = part[: price_match.start()].strip(" .,-:;!?()")

        # Strip leading filler words & quantities
        part = re.sub(
            r"^(?:a|an|the|some|my|our|new|fresh|pack\s+of|bottle\s+of|box\s+of|kg\s+of|\d+\s*(?:kg|g|ml|l|pcs?|x)\s+(?:of\s+)?)\b\s*",
            "",
            part,
            flags=re.IGNORECASE,
        ).strip(" .,-:;!?")

        if part and len(part) <= 60:
            items.append((part, inline_price))

    return items


def categorize_with_local_nlp(
    amount: float,
    tx_type: str,
    notes: str,
) -> tuple[str, list[dict[str, Any]]]:
    """Deterministic NLP & item-splitting engine for transaction categorization."""
    cleaned_notes = notes.strip()
    lower = cleaned_notes.lower()

    if tx_type == "credit":
        cat = _match_phrase_or_keyword(lower)
        if cat not in ("Salary & Income", "Transfers & Refunds"):
            if any(w in lower for w in ("salary", "paycheck", "client", "project", "freelance", "dividend", "interest", "bonus", "stipend")):
                cat = "Salary & Income"
            elif any(w in lower for w in ("refund", "cashback", "return", "upi", "friend", "split", "reimburse", "transfer")):
                cat = "Transfers & Refunds"
            else:
                cat = "Salary & Income"
        label = _format_item_name(cleaned_notes) if cleaned_notes and len(cleaned_notes) <= 45 else cat
        allocations = allocate_exact_amounts(
            amount,
            [{"category": cat, "items": [label] if label else [], "weight": 1.0}],
        )
        return allocations[0]["category"], allocations

    # Debit path
    merchant_ctx = _extract_merchant_context(lower)
    candidates = _extract_candidate_items(cleaned_notes)

    # Check if we actually have a multi-item list or recognizable items
    grouped: dict[str, dict[str, Any]] = {}
    matched_count = 0

    if len(candidates) >= 2 or (len(candidates) == 1 and _match_phrase_or_keyword(candidates[0][0].lower())):
        has_inline_prices = any(price is not None for _, price in candidates) and all(
            price is not None for _, price in candidates
        )
        for item_raw, inline_price in candidates:
            item_lower = item_raw.lower()
            cat = _match_phrase_or_keyword(item_lower)
            if cat is None:
                # If merchant context is grocery/dining, inherit context for unknown items in list
                cat = merchant_ctx or "Other"
            else:
                matched_count += 1

            display_name = _format_item_name(item_raw)
            if cat not in grouped:
                grouped[cat] = {"category": cat, "items": [], "weight": 0.0}
            if display_name and display_name not in grouped[cat]["items"]:
                grouped[cat]["items"].append(display_name)
            grouped[cat]["weight"] += float(inline_price) if (has_inline_prices and inline_price) else 1.0

    # If list extraction yielded only uncategorized items, try full-note keyword/merchant match
    if not grouped or (matched_count == 0 and len(candidates) <= 1):
        full_cat = _match_phrase_or_keyword(lower) or merchant_ctx or "Other"
        label = _format_item_name(cleaned_notes) if cleaned_notes and len(cleaned_notes) <= 45 else full_cat
        allocations = allocate_exact_amounts(
            amount,
            [{"category": full_cat, "items": [label] if label else [], "weight": 1.0}],
        )
        return allocations[0]["category"], allocations

    buckets = list(grouped.values())
    allocations = allocate_exact_amounts(amount, buckets)
    return allocations[0]["category"], allocations


async def categorize_with_gemini(
    amount: float,
    tx_type: str,
    notes: str,
    api_key: str,
) -> tuple[str, list[dict[str, Any]]] | None:
    """Call Gemini REST API with structured JSON output to extract items and split categories."""
    if not api_key or not notes.strip():
        return None

    categories_list = ", ".join(ALLOWED_CATEGORIES)
    prompt = (
        "You are a personal finance expense categorization engine.\n"
        f"Transaction type: {tx_type}\n"
        f"Total amount: {amount:.2f}\n"
        f"Transaction notes: {notes!r}\n\n"
        f"Allowed categories: [{categories_list}]\n\n"
        "Instructions:\n"
        "1. Identify all individual products, services, or activities mentioned in the notes.\n"
        "2. Assign each item to the single most appropriate category from Allowed categories.\n"
        "   - Example: 'paneer', 'bread', 'milk' -> 'Food & Groceries'\n"
        "   - Example: 'shampoo', 'soap', 'hair oil' -> 'Personal Care'\n"
        "   - Example: 'cooking oil', 'detergent', 'dishwash' -> 'Household Essentials'\n"
        "   - Example: 'biryani', 'coffee at cafe' -> 'Dining & Takeout'\n"
        "3. Group items by category and provide a relative positive numeric weight (use exact item price if explicitly stated, otherwise proportional to item count).\n"
        "4. Return strict JSON matching: "
        '{"allocations": [{"category": "<Allowed Category>", "items": ["Item 1"], "weight": 1.0}]}'
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={api_key}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
        },
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code != 200:
                return None
            data = resp.json()
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(text)
            raw_allocs = parsed.get("allocations", [])
            if not isinstance(raw_allocs, list) or not raw_allocs:
                return None

            merged: dict[str, dict[str, Any]] = defaultdict(lambda: {"category": "Other", "items": [], "weight": 0.0})
            for entry in raw_allocs:
                cat = str(entry.get("category", "Other")).strip()
                if cat not in ALLOWED_CATEGORIES:
                    cat = "Other"
                items = [str(it).strip() for it in entry.get("items", []) if str(it).strip()]
                weight = max(0.01, float(entry.get("weight", max(1, len(items)))))
                merged[cat]["category"] = cat
                for it in items:
                    formatted = _format_item_name(it)
                    if formatted and formatted not in merged[cat]["items"]:
                        merged[cat]["items"].append(formatted)
                merged[cat]["weight"] += weight

            allocations = allocate_exact_amounts(amount, list(merged.values()))
            return allocations[0]["category"], allocations
    except Exception:
        return None


async def categorize_transaction(
    amount: float,
    tx_type: str,
    notes: str,
) -> tuple[str, list[dict[str, Any]], str]:
    """
    Hybrid categorization entry point:
    Uses Gemini API if GEMINI_API_KEY is configured; falls back cleanly to Local NLP.
    Returns (primary_category, allocations, ai_source).
    """
    api_key = get_gemini_api_key()
    if api_key and notes.strip():
        gemini_result = await categorize_with_gemini(amount, tx_type, notes, api_key)
        if gemini_result is not None:
            primary_cat, allocs = gemini_result
            return primary_cat, allocs, "gemini"

    primary_cat, allocs = categorize_with_local_nlp(amount, tx_type, notes)
    return primary_cat, allocs, "local-nlp"
