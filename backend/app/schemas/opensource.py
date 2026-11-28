"""Pydantic v2 schemas for Module 2: Open-Source Content Analysis."""

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class WatchlistCreate(BaseModel):
    """Create or update a monitoring watchlist."""

    name: str = Field(min_length=2, max_length=120)
    topic: str = Field(default="Airspace & Defence", min_length=2, max_length=80)
    keywords: List[str] = Field(min_length=1)
    sector: Optional[str] = Field(default=None, max_length=80)


class WatchlistOut(BaseModel):
    """Serialized watchlist configuration."""

    id: int
    name: str
    topic: str
    keywords: List[str]
    sector: Optional[str] = None
    is_active: bool
    created_at: datetime


class OsintArticleOut(BaseModel):
    """Serialized open-source intelligence article with entities and dedup status."""

    id: int
    title: str
    url: Optional[str] = None
    content_hash: str
    source_name: str
    source_domain: str
    topic: str
    sector: str
    summary: str
    raw_text: str
    watchlist_matches: List[str]
    entities_locations: List[str]
    entities_orgs: List[str]
    entities_assets: List[str]
    sentiment_score: float
    credibility_score: float
    is_duplicate: bool
    duplicate_of_id: Optional[int] = None
    ingestion_mode: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    published_at: str
    created_at: datetime


class RssIngestRequest(BaseModel):
    """Request to ingest articles from an RSS/Atom feed URL with fallback support."""

    feed_url: str = Field(min_length=7, max_length=500)
    source_name: Optional[str] = Field(default=None, max_length=160)
    topic: str = Field(default="Defence & Aerospace", max_length=80)
    limit: int = Field(default=8, ge=1, le=25)


class ManualArticleAnalyzeRequest(BaseModel):
    """Request to ingest and analyze custom text or a specific web article URL."""

    title: str = Field(min_length=4, max_length=320)
    text: Optional[str] = Field(default=None, max_length=20000)
    url: Optional[str] = Field(default=None, max_length=500)
    source_name: str = Field(default="Analyst Submission", min_length=2, max_length=160)
    source_domain: Optional[str] = Field(default=None, max_length=160)
    topic: str = Field(default="Defence & Aerospace", max_length=80)
    sector: Optional[str] = Field(default=None, max_length=80)


class IngestSummaryOut(BaseModel):
    """Ingestion batch outcome showing added vs deduplicated counts."""

    mode: str
    ingested_count: int
    duplicate_count: int
    message: str
    articles: List[OsintArticleOut]


class OpensourceOverviewOut(BaseModel):
    """Aggregate KPIs for Module 2 Open-Source Content Analysis."""

    total_articles: int
    unique_articles: int
    duplicate_articles: int
    active_watchlists: int
    top_locations: List[dict[str, object]]
    top_organizations: List[dict[str, object]]
    top_watchlist_hits: List[dict[str, object]]
