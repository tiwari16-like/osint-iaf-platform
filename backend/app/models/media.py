"""SQLAlchemy ORM model for Module 4: Image & Video Forensics."""

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def _utc_now() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


class MediaAnalysisRecord(Base):
    """Persisted forensic inspection record for uploaded or URL-fetched media."""

    __tablename__ = "media_analyses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    media_type: Mapped[str] = mapped_column(String(20), nullable=False, default="image", index=True)
    source_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    sha256_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    phash_hex: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    width: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    height: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    format_name: Mapped[str] = mapped_column(String(40), nullable=False, default="UNKNOWN")
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    exif_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    gps_latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    gps_longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    ela_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    manipulation_risk_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0, index=True)
    deepfake_risk_tier: Mapped[str] = mapped_column(String(20), nullable=False, default="LOW")

    recycled_match_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("media_analyses.id", ondelete="SET NULL"), nullable=True
    )
    recycled_match_filename: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    hamming_distance: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    anomaly_flags_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    forensic_summary: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now, index=True
    )
