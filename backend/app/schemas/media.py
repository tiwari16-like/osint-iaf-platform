"""Pydantic v2 schemas for Module 4: Image & Video Forensics."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field

MediaType = Literal["image", "video"]
RiskTier = Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]


class MediaUrlAnalyzeRequest(BaseModel):
    """Request payload to fetch and forensically analyze media from a URL."""

    url: str = Field(min_length=8, max_length=500)
    label: Optional[str] = Field(default=None, max_length=120)


class MediaAnalysisOut(BaseModel):
    """Full forensic analysis report for an image or video."""

    id: int
    filename: str
    media_type: MediaType
    source_url: Optional[str] = None
    sha256_hash: str
    phash_hex: str
    width: int
    height: int
    format_name: str
    file_size_bytes: int
    exif_metadata: Dict[str, Any]
    gps_latitude: Optional[float] = None
    gps_longitude: Optional[float] = None
    ela_score: float
    manipulation_risk_score: float
    deepfake_risk_tier: RiskTier
    recycled_match_id: Optional[int] = None
    recycled_match_filename: Optional[str] = None
    hamming_distance: Optional[int] = None
    anomaly_flags: List[str]
    forensic_summary: str
    created_at: datetime
