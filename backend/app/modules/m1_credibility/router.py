"""FastAPI router for Module 1: Source Credibility Engine."""

from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.m1_credibility import service
from app.schemas.credibility import (
    CredibilityAssessmentOut,
    CredibilityEvaluateRequest,
    SourceCreate,
    SourceDetailOut,
    SourceOut,
    SourceUpdate,
    WeightConfigOut,
    WeightConfigUpdate,
)

router = APIRouter(prefix="/api/v1/credibility", tags=["Module 1: Source Credibility"])


@router.get("/sources", response_model=List[SourceOut])
def get_sources(
    source_type: Optional[str] = Query(default=None, description="Filter by source type"),
    search: Optional[str] = Query(default=None, description="Search by name or domain/handle"),
    db: Session = Depends(get_db),
) -> List[SourceOut]:
    """List monitored OSINT sources along with their latest credibility assessment."""
    return service.list_sources(db, source_type=source_type, search=search)


@router.post("/sources", response_model=SourceOut, status_code=status.HTTP_201_CREATED)
def register_source(
    payload: SourceCreate,
    db: Session = Depends(get_db),
) -> SourceOut:
    """Register a new OSINT source for credibility monitoring."""
    return service.create_source(db, payload)


@router.get("/sources/{source_id}", response_model=SourceDetailOut)
def get_source(
    source_id: int,
    db: Session = Depends(get_db),
) -> SourceDetailOut:
    """Fetch a monitored source and its full historical evaluation timeline."""
    return service.get_source_detail(db, source_id)


@router.patch("/sources/{source_id}", response_model=SourceOut)
def patch_source(
    source_id: int,
    payload: SourceUpdate,
    db: Session = Depends(get_db),
) -> SourceOut:
    """Update metadata on an existing OSINT source."""
    return service.update_source(db, source_id, payload)


@router.delete("/sources/{source_id}")
def remove_source(
    source_id: int,
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Delete an OSINT source and all of its credibility assessments."""
    return service.delete_source(db, source_id)


@router.get("/weights", response_model=WeightConfigOut)
def get_weights(db: Session = Depends(get_db)) -> WeightConfigOut:
    """Get the active normalized 5-factor credibility weight profile."""
    profile = service.get_or_create_active_weights(db)
    return WeightConfigOut.model_validate(profile)


@router.put("/weights", response_model=WeightConfigOut)
def update_weights(
    payload: WeightConfigUpdate,
    db: Session = Depends(get_db),
) -> WeightConfigOut:
    """Update configurable credibility weights (auto-normalized to sum to 1.0)."""
    profile = service.update_active_weights(db, payload)
    return WeightConfigOut.model_validate(profile)


@router.post(
    "/evaluate",
    response_model=CredibilityAssessmentOut,
    status_code=status.HTTP_201_CREATED,
)
def evaluate_source(
    payload: CredibilityEvaluateRequest,
    db: Session = Depends(get_db),
) -> CredibilityAssessmentOut:
    """Compute weighted credibility score + NATO Admiralty grade and persist assessment."""
    assessment = service.evaluate_source(db, payload)
    return CredibilityAssessmentOut.model_validate(assessment)


@router.get("/assessments", response_model=List[CredibilityAssessmentOut])
def get_recent_assessments(
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> List[CredibilityAssessmentOut]:
    """Return recent credibility assessments across all monitored sources."""
    items = service.list_recent_assessments(db, limit=limit)
    return [CredibilityAssessmentOut.model_validate(item) for item in items]
