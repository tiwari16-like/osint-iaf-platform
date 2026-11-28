"""Pydantic schemas for Module 3: Social Media Monitor & Defence Analytics."""

from typing import Literal

from pydantic import BaseModel, Field

PlatformType = Literal["X", "Telegram", "Reddit"]
ThreatLevel = Literal["Critical", "Elevated", "Routine"]
ThreatStance = Literal[
    "Hostile",
    "Disinfo-Alert",
    "Fear-Panic",
    "Neutral",
    "Verified-Info",
]


class SocialPostOut(BaseModel):
    """Enriched social media post with defence-analyst credibility and CIB flags."""

    id: str
    platform: PlatformType
    handle: str
    account_age_days: int
    verified_source: bool
    narrative: str
    region: str
    text: str
    timestamp: str
    sentiment_score: float = Field(..., ge=-1.0, le=1.0)
    stance: ThreatStance
    amplification_score: int = Field(..., ge=0, le=100)
    threat_level: ThreatLevel
    flag_reasons: list[str]
    is_simulated: bool = True


class NarrativeClusterOut(BaseModel):
    """Aggregated analytics for a tracked information narrative."""

    narrative: str
    post_count: int
    avg_amplification: float
    avg_sentiment: float
    critical_count: int
    dominant_stance: ThreatStance
    velocity_per_hour: float


class HourlyPointOut(BaseModel):
    """Hourly signal volume and anomaly spike status."""

    hour_label: str
    total_posts: int
    high_risk_posts: int
    avg_sentiment: float
    is_spike: bool


class PlatformBreakdownOut(BaseModel):
    """Per-platform signal volume and risk metrics."""

    platform: PlatformType
    post_count: int
    avg_amplification: float
    critical_count: int


class StanceBreakdownOut(BaseModel):
    """Distribution of posts across defence-relevant threat stances."""

    stance: ThreatStance
    count: int


class SocialAnalyticsSummary(BaseModel):
    """Top-level social analytics payload for the defence analyst dashboard."""

    adapter_mode: str
    total_posts: int
    critical_alerts: int
    avg_amplification: float
    avg_sentiment: float
    dominant_narrative: str
    narrative_clusters: list[NarrativeClusterOut]
    hourly_timeline: list[HourlyPointOut]
    platform_breakdown: list[PlatformBreakdownOut]
    stance_breakdown: list[StanceBreakdownOut]


class SocialAnalyzeRequest(BaseModel):
    """Analyst-submitted social signal for immediate threat/CIB scoring."""

    text: str = Field(..., min_length=3, max_length=2000)
    platform: PlatformType = "X"
    handle: str = Field(default="@unverified_handle", min_length=2, max_length=64)
    account_age_days: int = Field(default=12, ge=0, le=10000)
    verified_source: bool = False
    region: str = Field(default="Western Sector", min_length=2, max_length=64)
    narrative: str = Field(default="Analyst Ad-Hoc Check", min_length=2, max_length=100)


class SocialAnalyzeResponse(BaseModel):
    """Live analysis result with an actionable analyst note."""

    post: SocialPostOut
    analyst_note: str
