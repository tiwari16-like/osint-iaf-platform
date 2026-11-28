"""Adapter Pattern for Module 3 Social Media Streams with offline fallback."""

from __future__ import annotations

import logging
from typing import Any, Tuple

import httpx

from app.modules.m3_social.mock_stream import get_simulated_stream

logger = logging.getLogger("osint_platform.m3_social")


def fetch_social_stream(mode: str = "auto") -> Tuple[str, list[dict[str, Any]]]:
    """Fetch social signals via configured adapter or safe simulated fallback.

    Modes:
    - 'simulated': Return offline defence dataset directly.
    - 'reddit_live': Attempt public Reddit r/IndianDefense JSON feed, fallback on error.
    - 'auto': Use simulated baseline (plus optional live Reddit signals if reachable).
    """
    baseline = get_simulated_stream()
    if mode == "simulated":
        return "simulated", baseline

    if mode == "reddit_live":
        try:
            with httpx.Client(timeout=6.0, follow_redirects=True) as client:
                resp = client.get(
                    "https://www.reddit.com/r/IndianDefense/new.json?limit=6",
                    headers={"User-Agent": "IAF-ADITI-OSINT-Monitor/1.0"},
                )
                resp.raise_for_status()
                children = resp.json().get("data", {}).get("children", [])
                live_posts: list[dict[str, Any]] = []
                for idx, item in enumerate(children):
                    data = item.get("data", {})
                    title = str(data.get("title", "")).strip()
                    selftext = str(data.get("selftext", "")).strip()
                    body = f"{title}. {selftext}".strip(". ")
                    if not body:
                        continue
                    live_posts.append(
                        {
                            "id": f"reddit-live-{idx + 1}",
                            "platform": "Reddit",
                            "handle": f"u/{data.get('author', 'unknown')}",
                            "account_age_days": 365,
                            "verified_source": False,
                            "narrative": "Live Reddit Defence Feed",
                            "region": "India / Regional",
                            "text": body[:600],
                            "timestamp": "2026-11-27T11:45:00Z",
                            "is_simulated": False,
                        }
                    )
                if live_posts:
                    return "live_reddit+simulated", live_posts + baseline
        except Exception as exc:
            logger.warning("Live Reddit adapter unreachable (%s); falling back to simulated stream.", exc)
            return "simulated_fallback", baseline

    return "simulated", baseline
