"""NLP utilities for Module 2: entity extraction, VADER sentiment, and deduplication."""

from __future__ import annotations

import hashlib
import re
from typing import Dict, List, Optional, Tuple

try:
    from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

    _VADER = SentimentIntensityAnalyzer()
except Exception:  # pragma: no cover - safe fallback if VADER unavailable
    _VADER = None

# Strategic gazetteer mapping known Indian & regional locations to (sector, lat, lon)
LOCATION_GAZETTEER: Dict[str, Tuple[str, float, float]] = {
    "leh": ("Northern Sector", 34.1526, 77.5771),
    "ladakh": ("Northern Sector", 34.2268, 77.5619),
    "srinagar": ("Northern Sector", 34.0837, 74.7973),
    "siachen": ("Northern Sector", 35.4212, 77.1095),
    "pathankot": ("Western Sector", 32.2643, 75.6421),
    "ambala": ("Western Sector", 30.3782, 76.7767),
    "jodhpur": ("Western Sector", 26.2389, 73.0243),
    "jaisalmer": ("Western Sector", 26.9157, 70.9083),
    "bhuj": ("Western Sector", 23.2420, 69.6669),
    "jamnagar": ("Western Sector", 22.4707, 70.0577),
    "hindon": ("Central Command", 28.7077, 77.3600),
    "new delhi": ("Central Command", 28.6139, 77.2090),
    "delhi": ("Central Command", 28.6139, 77.2090),
    "prayagraj": ("Central Command", 25.4358, 81.8463),
    "gwalior": ("Central Command", 26.2183, 78.1828),
    "tezpur": ("North-East Sector", 26.6528, 92.7926),
    "tawang": ("North-East Sector", 27.5861, 91.8594),
    "hasimara": ("North-East Sector", 26.7440, 89.3490),
    "chabua": ("North-East Sector", 27.4622, 95.1180),
    "bagdogra": ("North-East Sector", 26.6812, 88.3286),
    "bengaluru": ("Southern Sector", 12.9716, 77.5946),
    "thiruvananthapuram": ("Southern Sector", 8.5241, 76.9366),
    "visakhapatnam": ("Eastern Maritime", 17.6868, 83.2185),
    "mumbai": ("Western Maritime", 19.0760, 72.8777),
    "karwar": ("Western Maritime", 14.8136, 74.1297),
    "car nicobar": ("Island Command", 9.1578, 92.8195),
    "port blair": ("Island Command", 11.6234, 92.7265),
    "arabian sea": ("Western Maritime", 17.5000, 66.5000),
    "bay of bengal": ("Eastern Maritime", 14.5000, 87.5000),
    "indian ocean": ("Maritime Domain", 5.0000, 78.0000),
    "strait of malacca": ("Maritime Domain", 2.5000, 101.2000),
    "aksai chin": ("Northern Sector", 35.1000, 79.1000),
}

KNOWN_ORGS = [
    ("IAF", "Indian Air Force (IAF)"),
    ("Indian Air Force", "Indian Air Force (IAF)"),
    ("DRDO", "DRDO"),
    ("HAL", "Hindustan Aeronautics Ltd (HAL)"),
    ("ISRO", "ISRO"),
    ("MoD", "Ministry of Defence (MoD)"),
    ("Ministry of Defence", "Ministry of Defence (MoD)"),
    ("PIB", "Press Information Bureau (PIB)"),
    ("DGCA", "DGCA"),
    ("CERT-In", "CERT-In"),
    ("Indian Navy", "Indian Navy"),
    ("Indian Army", "Indian Army"),
    ("Indian Coast Guard", "Indian Coast Guard"),
    ("BRO", "Border Roads Organisation (BRO)"),
    ("NATO", "NATO"),
    ("QUAD", "QUAD"),
    ("PLAAF", "PLAAF"),
    ("PLA", "PLA"),
]

KNOWN_ASSETS = [
    "Rafale",
    "Su-30MKI",
    "Tejas",
    "LCA",
    "S-400",
    "Akash",
    "BrahMos",
    "C-17",
    "C-130J",
    "P-8I",
    "MQ-9B",
    "Heron",
    "Netra",
    "AWACS",
    "NOTAM",
    "ADS-B",
    "GNSS",
    "UAV",
    "EW",
    "SAR",
]


def compute_content_hash(title: str, text: str) -> str:
    """Compute canonical SHA-256 hash for exact duplicate detection."""
    normalized = re.sub(r"\s+", " ", f"{title} {text}".strip().lower())
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def tokenize(text: str) -> set[str]:
    """Extract normalized alphanumeric tokens (>=3 chars) for Jaccard similarity."""
    return set(re.findall(r"[a-z0-9]{3,}", text.lower()))


def jaccard_similarity(tokens_a: set[str], tokens_b: set[str]) -> float:
    """Calculate Jaccard similarity between two token sets."""
    if not tokens_a or not tokens_b:
        return 0.0
    return len(tokens_a & tokens_b) / len(tokens_a | tokens_b)


def analyze_sentiment(text: str) -> float:
    """Compute bounded [-1, 1] compound sentiment using VADER with safe lexical fallback."""
    if _VADER is not None:
        scores = _VADER.polarity_scores(text)
        return round(float(scores["compound"]), 3)

    lower = text.lower()
    neg = sum(1 for w in ("breach", "threat", "jamming", "outage", "hostile", "attack", "crash") if w in lower)
    pos = sum(1 for w in ("confirmed", "successful", "exercise", "routine", "stable", "ready") if w in lower)
    raw = (pos * 0.25) - (neg * 0.25)
    return round(max(-1.0, min(1.0, raw)), 3)


def extract_entities(text: str) -> Dict[str, List[str]]:
    """Extract defence locations, organizations, and strategic assets from text."""
    lower = text.lower()

    locations: List[str] = []
    seen_loc = set()
    for loc_key in LOCATION_GAZETTEER:
        if re.search(rf"\b{re.escape(loc_key)}\b", lower):
            pretty = loc_key.title()
            if pretty not in seen_loc:
                seen_loc.add(pretty)
                locations.append(pretty)

    orgs: List[str] = []
    seen_org = set()
    for needle, canonical in KNOWN_ORGS:
        if re.search(rf"\b{re.escape(needle.lower())}\b", lower):
            if canonical not in seen_org:
                seen_org.add(canonical)
                orgs.append(canonical)

    # Also capture capitalized "X Command" / "X Ministry" patterns
    for match in re.findall(r"\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2}\s+(?:Command|Ministry|Force|Fleet))\b", text):
        if match not in seen_org and len(orgs) < 10:
            seen_org.add(match)
            orgs.append(match)

    assets: List[str] = []
    for asset in KNOWN_ASSETS:
        if re.search(rf"\b{re.escape(asset.lower())}\b", lower):
            assets.append(asset)

    return {
        "locations": locations,
        "organizations": orgs,
        "assets": assets,
    }


def resolve_geo_context(
    locations: List[str],
    explicit_sector: Optional[str] = None,
) -> Tuple[str, Optional[float], Optional[float]]:
    """Resolve operational sector and coordinates from extracted locations."""
    for loc in locations:
        entry = LOCATION_GAZETTEER.get(loc.lower())
        if entry is not None:
            sector, lat, lon = entry
            return explicit_sector or sector, lat, lon

    sector_defaults: Dict[str, Tuple[float, float]] = {
        "Northern Sector": (34.1526, 77.5771),
        "Western Sector": (26.9157, 70.9083),
        "North-East Sector": (26.6528, 92.7926),
        "Central Command": (28.6139, 77.2090),
        "Southern Sector": (12.9716, 77.5946),
        "Eastern Maritime": (17.6868, 83.2185),
        "Western Maritime": (19.0760, 72.8777),
        "Island Command": (11.6234, 92.7265),
    }
    if explicit_sector and explicit_sector in sector_defaults:
        lat, lon = sector_defaults[explicit_sector]
        return explicit_sector, lat, lon

    return explicit_sector or "Central Command", 28.6139, 77.2090


def match_watchlists(text: str, active_keywords: List[str]) -> List[str]:
    """Match normalized text against active watchlist keywords."""
    lower = text.lower()
    hits: List[str] = []
    seen = set()
    for kw in active_keywords:
        clean = kw.strip().lower()
        if clean and clean in lower and clean not in seen:
            seen.add(clean)
            hits.append(kw.strip())
    return hits
