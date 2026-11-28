"""Pydantic v2 request and response schemas for Module 1: Source Credibility Engine."""

from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator

SourceType = Literal["official", "news", "social", "osint_feed", "blog", "other"]
RiskTier = Literal["HIGH_TRUST", "MODERATE_TRUST", "LOW_TRUST", "UNRELIABLE"]


class WeightConfigBase(BaseModel):
    """Five configurable credibility factor weights (normalized to sum to 1.0)."""

    w_domain_reputation: float = Field(ge=0.0, description="Weight for domain/outlet reputation")
    w_historical_accuracy: float = Field(ge=0.0, description="Weight for past verification track record")
    w_corroboration: float = Field(ge=0.0, description="Weight for independent cross-source corroboration")
    w_transparency: float = Field(
        ge=0.0, description="Weight for attribution, citations, and editorial transparency"
    )
    w_timeliness_consistency: float = Field(
        ge=0.0, description="Weight for reporting consistency and temporal integrity"
    )

    @model_validator(mode="after")
    def validate_positive_sum(self) -> "WeightConfigBase":
        """Ensure at least one weight is positive so normalization never divides by zero."""
        total = (
            self.w_domain_reputation
            + self.w_historical_accuracy
            + self.w_corroboration
            + self.w_transparency
            + self.w_timeliness_consistency
        )
        if total <= 0:
            raise ValueError("Sum of credibility weights must be greater than 0.")
        return self


class WeightConfigUpdate(WeightConfigBase):
    """Payload to update active credibility weights."""

    recalculate_existing: bool = Field(
        default=True,
        description="Recompute weighted_score and grades for latest assessments when weights change.",
    )


class WeightConfigOut(WeightConfigBase):
    """Normalized active credibility weight configuration."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    is_active: bool
    updated_at: datetime


class CredibilityFactorScores(BaseModel):
    """Normalized 0-100 factor inputs for source credibility evaluation."""

    domain_reputation: float = Field(ge=0.0, le=100.0)
    historical_accuracy: float = Field(ge=0.0, le=100.0)
    corroboration: float = Field(ge=0.0, le=100.0)
    transparency: float = Field(ge=0.0, le=100.0)
    timeliness_consistency: float = Field(ge=0.0, le=100.0)


class CredibilityEvaluateRequest(CredibilityFactorScores):
    """Request payload to evaluate and persist a credibility assessment for a source."""

    source_id: int = Field(gt=0)
    cannot_be_judged: bool = Field(
        default=False,
        description="Override Admiralty source reliability grade to 'F' (Cannot be judged).",
    )
    rationale: Optional[str] = Field(default=None, max_length=2000)
    assessed_by: str = Field(default="analyst", min_length=1, max_length=80)


class CredibilityAssessmentOut(CredibilityFactorScores):
    """Serialized credibility assessment with Admiralty grading and score."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    source_id: int
    weighted_score: float
    admiralty_source_grade: str
    admiralty_info_grade: str
    admiralty_code: str
    risk_tier: RiskTier
    rationale: Optional[str] = None
    assessed_by: str
    created_at: datetime


class SourceCreate(BaseModel):
    """Payload to register a new OSINT source."""

    name: str = Field(min_length=2, max_length=160)
    domain_or_handle: str = Field(min_length=2, max_length=255)
    source_type: SourceType = "news"
    country_or_region: Optional[str] = Field(default=None, max_length=80)
    notes: Optional[str] = Field(default=None, max_length=2000)


class SourceUpdate(BaseModel):
    """Payload to update metadata of an existing OSINT source."""

    name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    source_type: Optional[SourceType] = None
    country_or_region: Optional[str] = Field(default=None, max_length=80)
    notes: Optional[str] = Field(default=None, max_length=2000)


class SourceOut(BaseModel):
    """Serialized OSINT source with its most recent credibility assessment if present."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    domain_or_handle: str
    source_type: str
    country_or_region: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    latest_assessment: Optional[CredibilityAssessmentOut] = None


class SourceDetailOut(SourceOut):
    """Source representation including full historical assessment timeline."""

    assessments: List[CredibilityAssessmentOut] = Field(default_factory=list)
