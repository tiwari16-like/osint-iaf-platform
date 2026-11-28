"""SQLAlchemy ORM models for Module 1: Source Credibility Engine."""

from datetime import datetime, timezone
from typing import List, Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utc_now() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


class Source(Base):
    """Monitored OSINT source (news domain, social handle, official feed, or blog)."""

    __tablename__ = "sources"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    domain_or_handle: Mapped[str] = mapped_column(
        String(255), nullable=False, unique=True, index=True
    )
    source_type: Mapped[str] = mapped_column(String(40), nullable=False, default="news", index=True)
    country_or_region: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now, onupdate=_utc_now
    )

    assessments: Mapped[List["CredibilityAssessment"]] = relationship(
        back_populates="source",
        cascade="all, delete-orphan",
        order_by="desc(CredibilityAssessment.created_at)",
    )


class CredibilityWeightProfile(Base):
    """Configurable weights for the 5 credibility scoring dimensions."""

    __tablename__ = "credibility_weight_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False, unique=True, default="default")
    w_domain_reputation: Mapped[float] = mapped_column(Float, nullable=False, default=0.30)
    w_historical_accuracy: Mapped[float] = mapped_column(Float, nullable=False, default=0.25)
    w_corroboration: Mapped[float] = mapped_column(Float, nullable=False, default=0.20)
    w_transparency: Mapped[float] = mapped_column(Float, nullable=False, default=0.15)
    w_timeliness_consistency: Mapped[float] = mapped_column(Float, nullable=False, default=0.10)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now, onupdate=_utc_now
    )


class CredibilityAssessment(Base):
    """Point-in-time credibility score and NATO Admiralty grading for a source."""

    __tablename__ = "credibility_assessments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    source_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("sources.id", ondelete="CASCADE"), nullable=False, index=True
    )
    domain_reputation: Mapped[float] = mapped_column(Float, nullable=False)
    historical_accuracy: Mapped[float] = mapped_column(Float, nullable=False)
    corroboration: Mapped[float] = mapped_column(Float, nullable=False)
    transparency: Mapped[float] = mapped_column(Float, nullable=False)
    timeliness_consistency: Mapped[float] = mapped_column(Float, nullable=False)

    weighted_score: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    admiralty_source_grade: Mapped[str] = mapped_column(String(1), nullable=False)
    admiralty_info_grade: Mapped[str] = mapped_column(String(1), nullable=False)
    admiralty_code: Mapped[str] = mapped_column(String(2), nullable=False)
    risk_tier: Mapped[str] = mapped_column(String(32), nullable=False)
    rationale: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    assessed_by: Mapped[str] = mapped_column(String(80), nullable=False, default="analyst")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now, index=True
    )

    source: Mapped["Source"] = relationship(back_populates="assessments")
