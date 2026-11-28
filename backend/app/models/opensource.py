"""SQLAlchemy ORM models for Module 2: Open-Source Content Analysis & Watchlists."""

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def _utc_now() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


class Watchlist(Base):
    """Analyst-configured keyword/topic watchlist for open-source monitoring."""

    __tablename__ = "osint_watchlists"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False, unique=True)
    topic: Mapped[str] = mapped_column(String(80), nullable=False, default="Airspace & Defence")
    keywords_csv: Mapped[str] = mapped_column(Text, nullable=False)
    sector: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )


class OsintArticle(Base):
    """Ingested open-source news/RSS article with extracted entities and dedup metadata."""

    __tablename__ = "osint_articles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(320), nullable=False)
    url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True, index=True)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    source_name: Mapped[str] = mapped_column(String(160), nullable=False)
    source_domain: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    topic: Mapped[str] = mapped_column(String(80), nullable=False, default="General OSINT", index=True)
    sector: Mapped[str] = mapped_column(String(80), nullable=False, default="All Sectors", index=True)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    raw_text: Mapped[str] = mapped_column(Text, nullable=False)
    watchlist_matches_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    entities_locations_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    entities_orgs_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    entities_assets_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    sentiment_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    credibility_score: Mapped[float] = mapped_column(Float, nullable=False, default=55.0, index=True)
    is_duplicate: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    duplicate_of_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("osint_articles.id", ondelete="SET NULL"), nullable=True
    )
    ingestion_mode: Mapped[str] = mapped_column(String(32), nullable=False, default="seeded_fallback")
    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    published_at: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now, index=True
    )
