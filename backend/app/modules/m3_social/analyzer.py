"""Deterministic social analytics engine for sentiment, stance, and CIB detection."""

from collections import Counter, defaultdict
from datetime import datetime, timezone
import re
from typing import Any

try:
    from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

    _VADER = SentimentIntensityAnalyzer()
except Exception:  # pragma: no cover
    _VADER = None

from app.modules.m3_social.adapters import fetch_social_stream
from app.modules.m3_social.mock_stream import get_simulated_stream
from app.schemas.social import (
    HourlyPointOut,
    NarrativeClusterOut,
    PlatformBreakdownOut,
    PlatformType,
    SocialAnalyticsSummary,
    SocialAnalyzeRequest,
    SocialAnalyzeResponse,
    SocialPostOut,
    StanceBreakdownOut,
    ThreatLevel,
    ThreatStance,
)

HOSTILE_TERMS = {
    "breach",
    "blackout",
    "jamming",
    "strike",
    "attack",
    "scramble",
    "hostile",
    "compromised",
}
DISINFO_TERMS = {
    "exposed",
    "leaked",
    "allegedly",
    "share now",
    "before deleted",
    "media hides",
    "viral",
    "rumors",
    "unconfirmed",
}
PANIC_TERMS = {"panic", "urgent", "breaking", "emergency", "outage", "fear"}
VERIFIED_CALM_TERMS = {
    "confirmed",
    "normal",
    "routine",
    "restored",
    "official",
    "cross-checked",
    "matches",
    "stable",
    "smoothly",
    "2021",
}
URGENCY_MARKERS = {"URGENT", "BREAKING", "EXPOSED", "SHARE NOW", "ALERT"}
MEDIA_CLAIM_TERMS = {"video", "footage", "clip", "leaked", "audio"}


def _tokenize(text: str) -> set[str]:
    """Normalize text into lowercase alphanumeric tokens for similarity checks."""
    return set(re.findall(r"[a-z0-9]{3,}", text.lower()))


def _jaccard(tokens_a: set[str], tokens_b: set[str]) -> float:
    """Compute Jaccard token overlap between two token sets."""
    if not tokens_a or not tokens_b:
        return 0.0
    union = tokens_a | tokens_b
    return len(tokens_a & tokens_b) / len(union)


def _parse_iso_ts(raw_ts: str) -> datetime:
    """Parse an ISO-8601 UTC timestamp safely."""
    return datetime.fromisoformat(raw_ts.replace("Z", "+00:00"))


def score_sentiment_and_stance(text: str, verified_source: bool) -> tuple[float, ThreatStance]:
    """Compute bounded sentiment polarity [-1, 1] and defence threat stance."""
    lower = text.lower()
    hostile_hits = sum(1 for term in HOSTILE_TERMS if term in lower)
    disinfo_hits = sum(1 for term in DISINFO_TERMS if term in lower)
    panic_hits = sum(1 for term in PANIC_TERMS if term in lower)
    calm_hits = sum(1 for term in VERIFIED_CALM_TERMS if term in lower)

    raw_score = (calm_hits * 0.28) - (hostile_hits * 0.25) - (disinfo_hits * 0.18) - (panic_hits * 0.14)
    if verified_source and calm_hits > 0:
        raw_score += 0.15
    if _VADER is not None:
        vader_compound = float(_VADER.polarity_scores(text)["compound"])
        raw_score = (raw_score * 0.65) + (vader_compound * 0.35)
    sentiment = round(max(-1.0, min(1.0, raw_score)), 2)

    if verified_source and calm_hits > 0 and disinfo_hits == 0:
        stance: ThreatStance = "Verified-Info"
    elif disinfo_hits >= 2 or ("allegedly" in lower and "leaked" in lower):
        stance = "Disinfo-Alert"
    elif hostile_hits >= 2:
        stance = "Hostile"
    elif panic_hits >= 2 or "panic" in lower:
        stance = "Fear-Panic"
    elif calm_hits >= 2 and sentiment >= 0.2:
        stance = "Verified-Info"
    else:
        stance = "Neutral"

    return sentiment, stance


def detect_amplification(
    post: dict[str, Any],
    peer_posts: list[dict[str, Any]],
) -> tuple[int, ThreatLevel, list[str]]:
    """Score coordinated inauthentic amplification (0-100) with explainable flags."""
    reasons: list[str] = []
    score = 10

    text = str(post["text"])
    lower = text.lower()
    tokens = _tokenize(text)
    post_ts = _parse_iso_ts(str(post["timestamp"]))
    post_id = str(post["id"])
    narrative = str(post["narrative"])

    clone_matches = 0
    burst_matches = 0
    for peer in peer_posts:
        if str(peer["id"]) == post_id:
            continue
        if _jaccard(tokens, _tokenize(str(peer["text"]))) >= 0.68:
            clone_matches += 1
        delta_minutes = abs((post_ts - _parse_iso_ts(str(peer["timestamp"]))).total_seconds()) / 60.0
        if str(peer["narrative"]) == narrative and delta_minutes <= 10.0:
            burst_matches += 1

    if clone_matches > 0:
        score += 35
        reasons.append("COPY_PASTA_CLONE")

    if burst_matches > 0:
        score += 22
        reasons.append("SYNCHRONIZED_BURST")

    account_age = int(post["account_age_days"])
    verified = bool(post["verified_source"])
    if account_age < 30 and not verified:
        score += 20
        reasons.append("LOW_TRUST_AMPLIFIER")

    if any(marker in text for marker in URGENCY_MARKERS):
        score += 12
        reasons.append("URGENCY_MANIPULATION")

    if any(term in lower for term in MEDIA_CLAIM_TERMS) and not verified:
        score += 10
        reasons.append("UNVERIFIED_MEDIA_CLAIM")

    if verified:
        score = max(5, score - 25)

    bounded = max(0, min(100, score))
    if bounded >= 70:
        level: ThreatLevel = "Critical"
    elif bounded >= 40:
        level = "Elevated"
    else:
        level = "Routine"

    return bounded, level, reasons


def enrich_posts(raw_posts: list[dict[str, Any]]) -> list[SocialPostOut]:
    """Run sentiment, stance, and CIB scoring across a batch of raw posts."""
    enriched: list[SocialPostOut] = []
    for item in raw_posts:
        sentiment, stance = score_sentiment_and_stance(
            str(item["text"]),
            bool(item["verified_source"]),
        )
        amp_score, threat_level, reasons = detect_amplification(item, raw_posts)
        enriched.append(
            SocialPostOut(
                id=str(item["id"]),
                platform=item["platform"],
                handle=str(item["handle"]),
                account_age_days=int(item["account_age_days"]),
                verified_source=bool(item["verified_source"]),
                narrative=str(item["narrative"]),
                region=str(item["region"]),
                text=str(item["text"]),
                timestamp=str(item["timestamp"]),
                sentiment_score=sentiment,
                stance=stance,
                amplification_score=amp_score,
                threat_level=threat_level,
                flag_reasons=reasons,
                is_simulated=bool(item.get("is_simulated", True)),
            )
        )

    enriched.sort(key=lambda p: (p.amplification_score, p.timestamp), reverse=True)
    return enriched


def get_enriched_stream(adapter: str = "auto") -> tuple[str, list[SocialPostOut]]:
    """Load and enrich the social stream via the selected adapter."""
    mode, raw_posts = fetch_social_stream(adapter)
    return mode, enrich_posts(raw_posts)


def build_analytics_summary(
    posts: list[SocialPostOut],
    adapter_mode: str = "simulated",
) -> SocialAnalyticsSummary:
    """Aggregate KPIs, narrative clusters, hourly spikes, and platform metrics."""
    if not posts:
        return SocialAnalyticsSummary(
            adapter_mode=adapter_mode,
            total_posts=0,
            critical_alerts=0,
            avg_amplification=0.0,
            avg_sentiment=0.0,
            dominant_narrative="None",
            narrative_clusters=[],
            hourly_timeline=[],
            platform_breakdown=[],
            stance_breakdown=[],
        )

    total = len(posts)
    critical_alerts = sum(1 for p in posts if p.threat_level == "Critical")
    avg_amp = round(sum(p.amplification_score for p in posts) / total, 1)
    avg_sent = round(sum(p.sentiment_score for p in posts) / total, 2)

    # Narrative clustering
    by_narrative: dict[str, list[SocialPostOut]] = defaultdict(list)
    for post in posts:
        by_narrative[post.narrative].append(post)

    clusters: list[NarrativeClusterOut] = []
    for narrative, items in by_narrative.items():
        timestamps = [_parse_iso_ts(p.timestamp) for p in items]
        span_hours = max(1.0, (max(timestamps) - min(timestamps)).total_seconds() / 3600.0)
        stance_counts = Counter(p.stance for p in items)
        dominant_stance = stance_counts.most_common(1)[0][0]
        clusters.append(
            NarrativeClusterOut(
                narrative=narrative,
                post_count=len(items),
                avg_amplification=round(sum(p.amplification_score for p in items) / len(items), 1),
                avg_sentiment=round(sum(p.sentiment_score for p in items) / len(items), 2),
                critical_count=sum(1 for p in items if p.threat_level == "Critical"),
                dominant_stance=dominant_stance,
                velocity_per_hour=round(len(items) / span_hours, 2),
            )
        )
    clusters.sort(key=lambda c: (c.critical_count, c.avg_amplification, c.post_count), reverse=True)

    # Hourly timeline with anomaly spike threshold
    by_hour: dict[str, list[SocialPostOut]] = defaultdict(list)
    for post in posts:
        hour_key = _parse_iso_ts(post.timestamp).strftime("%H:00Z")
        by_hour[hour_key].append(post)

    mean_hourly = total / max(1, len(by_hour))
    spike_threshold = max(3.0, mean_hourly * 1.4)

    timeline: list[HourlyPointOut] = []
    for hour_label in sorted(by_hour.keys()):
        items = by_hour[hour_label]
        timeline.append(
            HourlyPointOut(
                hour_label=hour_label,
                total_posts=len(items),
                high_risk_posts=sum(1 for p in items if p.threat_level in ("Critical", "Elevated")),
                avg_sentiment=round(sum(p.sentiment_score for p in items) / len(items), 2),
                is_spike=len(items) >= spike_threshold,
            )
        )

    # Platform breakdown
    platforms: list[PlatformType] = ["X", "Telegram", "Reddit"]
    platform_rows: list[PlatformBreakdownOut] = []
    for plat in platforms:
        items = [p for p in posts if p.platform == plat]
        if items:
            platform_rows.append(
                PlatformBreakdownOut(
                    platform=plat,
                    post_count=len(items),
                    avg_amplification=round(sum(p.amplification_score for p in items) / len(items), 1),
                    critical_count=sum(1 for p in items if p.threat_level == "Critical"),
                )
            )

    stance_counter = Counter(p.stance for p in posts)
    stance_rows = [
        StanceBreakdownOut(stance=stance, count=count)
        for stance, count in stance_counter.most_common()
    ]

    return SocialAnalyticsSummary(
        adapter_mode=adapter_mode,
        total_posts=total,
        critical_alerts=critical_alerts,
        avg_amplification=avg_amp,
        avg_sentiment=avg_sent,
        dominant_narrative=clusters[0].narrative,
        narrative_clusters=clusters,
        hourly_timeline=timeline,
        platform_breakdown=platform_rows,
        stance_breakdown=stance_rows,
    )


def analyze_single_post(payload: SocialAnalyzeRequest) -> SocialAnalyzeResponse:
    """Analyze an ad-hoc analyst post against existing simulated stream context."""
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    raw_candidate: dict[str, Any] = {
        "id": "soc-live-check",
        "platform": payload.platform,
        "handle": payload.handle,
        "account_age_days": payload.account_age_days,
        "verified_source": payload.verified_source,
        "narrative": payload.narrative,
        "region": payload.region,
        "text": payload.text,
        "timestamp": now_iso,
    }
    peers = get_simulated_stream()
    sentiment, stance = score_sentiment_and_stance(payload.text, payload.verified_source)
    amp_score, threat_level, reasons = detect_amplification(raw_candidate, peers)

    analyzed = SocialPostOut(
        **raw_candidate,
        sentiment_score=sentiment,
        stance=stance,
        amplification_score=amp_score,
        threat_level=threat_level,
        flag_reasons=reasons,
        is_simulated=False,
    )

    if threat_level == "Critical":
        note = (
            f"High-priority CIB/disinfo risk ({amp_score}/100). Triggers: {', '.join(reasons) or 'Hostile tone'}. "
            "Cross-verify against official NOTAM/sensor telemetry before escalation."
        )
    elif threat_level == "Elevated":
        note = (
            f"Elevated signal ({amp_score}/100) classified as {stance}. "
            "Monitor narrative velocity and corroborate with independent open-source feeds."
        )
    else:
        note = (
            f"Routine signal ({amp_score}/100) with stance {stance}. "
            "No coordinated amplification pattern detected against active baseline."
        )

    return SocialAnalyzeResponse(post=analyzed, analyst_note=note)
