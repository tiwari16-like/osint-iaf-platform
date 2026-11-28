"""FastAPI router for Module 3: Social Media Monitor & Defence Analytics."""

from typing import Optional

from fastapi import APIRouter, Query

from app.modules.m3_social.analyzer import (
    analyze_single_post,
    build_analytics_summary,
    get_enriched_stream,
)
from app.schemas.social import (
    PlatformType,
    SocialAnalyticsSummary,
    SocialAnalyzeRequest,
    SocialAnalyzeResponse,
    SocialPostOut,
    ThreatLevel,
)

router = APIRouter(prefix="/api/v1/social", tags=["Module 3: Social Analytics"])


@router.get("/analytics", response_model=SocialAnalyticsSummary)
async def get_social_analytics(
    adapter: str = Query(default="auto", description="Adapter mode: auto, simulated, reddit_live"),
) -> SocialAnalyticsSummary:
    """Return aggregated KPIs, narrative clusters, hourly spikes, and platform metrics."""
    mode, posts = get_enriched_stream(adapter=adapter)
    return build_analytics_summary(posts, adapter_mode=mode)


@router.get("/feed", response_model=list[SocialPostOut])
async def get_social_feed(
    adapter: str = Query(default="auto"),
    platform: Optional[PlatformType] = Query(default=None),
    threat_level: Optional[ThreatLevel] = Query(default=None),
    narrative: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None, max_length=120),
) -> list[SocialPostOut]:
    """Return enriched social signals filtered by platform, risk level, narrative, or query."""
    _, posts = get_enriched_stream(adapter=adapter)
    if platform:
        posts = [p for p in posts if p.platform == platform]
    if threat_level:
        posts = [p for p in posts if p.threat_level == threat_level]
    if narrative:
        posts = [p for p in posts if p.narrative == narrative]
    if q:
        needle = q.strip().lower()
        posts = [
            p
            for p in posts
            if needle in p.text.lower()
            or needle in p.handle.lower()
            or needle in p.region.lower()
        ]
    return posts


@router.post("/analyze", response_model=SocialAnalyzeResponse)
async def analyze_social_signal(payload: SocialAnalyzeRequest) -> SocialAnalyzeResponse:
    """Evaluate a custom social post for threat stance, sentiment, and CIB risk."""
    return analyze_single_post(payload)
