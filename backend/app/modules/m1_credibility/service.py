"""Business logic and scoring engine for Module 1: Source Credibility Engine."""

from __future__ import annotations

from typing import Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session, selectinload

from app.models.credibility import (
    CredibilityAssessment,
    CredibilityWeightProfile,
    Source,
)
from app.schemas.credibility import (
    CredibilityAssessmentOut,
    CredibilityEvaluateRequest,
    SourceCreate,
    SourceDetailOut,
    SourceOut,
    SourceUpdate,
    WeightConfigUpdate,
)

WEIGHT_KEYS = (
    "w_domain_reputation",
    "w_historical_accuracy",
    "w_corroboration",
    "w_transparency",
    "w_timeliness_consistency",
)

DEFAULT_WEIGHTS: Dict[str, float] = {
    "w_domain_reputation": 0.30,
    "w_historical_accuracy": 0.25,
    "w_corroboration": 0.20,
    "w_transparency": 0.15,
    "w_timeliness_consistency": 0.10,
}

SEED_SOURCES = [
    {
        "name": "Press Information Bureau (PIB India)",
        "domain_or_handle": "pib.gov.in",
        "source_type": "official",
        "country_or_region": "India",
        "notes": "Official Government of India & Ministry of Defence press portal.",
        "scores": {
            "domain_reputation": 96.0,
            "historical_accuracy": 92.0,
            "corroboration": 88.0,
            "transparency": 90.0,
            "timeliness_consistency": 91.0,
            "rationale": "Primary official government release channel with verifiable attribution.",
        },
    },
    {
        "name": "Janes Defence Intelligence",
        "domain_or_handle": "janes.com",
        "source_type": "osint_feed",
        "country_or_region": "Global / UK",
        "notes": "Open-source defence and aerospace intelligence analysis outlet.",
        "scores": {
            "domain_reputation": 90.0,
            "historical_accuracy": 88.0,
            "corroboration": 84.0,
            "transparency": 82.0,
            "timeliness_consistency": 86.0,
            "rationale": "Established defence analytical methodology and consistent multi-source verification.",
        },
    },
    {
        "name": "Reuters Defence & World",
        "domain_or_handle": "reuters.com",
        "source_type": "news",
        "country_or_region": "Global",
        "notes": "International wire service with editorial verification standards.",
        "scores": {
            "domain_reputation": 87.0,
            "historical_accuracy": 85.0,
            "corroboration": 86.0,
            "transparency": 80.0,
            "timeliness_consistency": 88.0,
            "rationale": "High wire-service corroboration and documented editorial corrections.",
        },
    },
    {
        "name": "AeroWatch OSINT Telegram",
        "domain_or_handle": "@aerowatch_osint",
        "source_type": "social",
        "country_or_region": "South Asia",
        "notes": "Community aviation tracking & social OSINT aggregator.",
        "scores": {
            "domain_reputation": 58.0,
            "historical_accuracy": 62.0,
            "corroboration": 60.0,
            "transparency": 52.0,
            "timeliness_consistency": 74.0,
            "rationale": "Fast alerts; requires cross-verification before operational briefing.",
        },
    },
    {
        "name": "ShadowPulse Rumor Mirror",
        "domain_or_handle": "shadowpulse-alerts.example",
        "source_type": "blog",
        "country_or_region": "Unknown",
        "notes": "Anonymous aggregator frequently amplifying unverified claims.",
        "scores": {
            "domain_reputation": 22.0,
            "historical_accuracy": 26.0,
            "corroboration": 18.0,
            "transparency": 15.0,
            "timeliness_consistency": 35.0,
            "rationale": "Lack of primary citations and repeated historical false-alarm posts.",
        },
    },
]


def normalize_identifier(value: str) -> str:
    """Canonicalize domain or handle strings for duplicate checks."""
    return value.strip().lower().rstrip("/")


def normalize_weights(raw_weights: Dict[str, float]) -> Dict[str, float]:
    """Normalize the 5 factor weights so they sum cleanly to 1.0."""
    total = sum(max(0.0, float(raw_weights[k])) for k in WEIGHT_KEYS)
    if total <= 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Sum of credibility weights must be greater than 0.",
        )

    normalized: Dict[str, float] = {}
    running_sum = 0.0
    for key in WEIGHT_KEYS[:-1]:
        val = round(max(0.0, float(raw_weights[key])) / total, 4)
        normalized[key] = val
        running_sum += val

    last_key = WEIGHT_KEYS[-1]
    normalized[last_key] = round(max(0.0, 1.0 - running_sum), 4)
    return normalized


def compute_weighted_score(
    domain_reputation: float,
    historical_accuracy: float,
    corroboration: float,
    transparency: float,
    timeliness_consistency: float,
    weights: CredibilityWeightProfile,
) -> float:
    """Compute weighted credibility score clamped between 0.0 and 100.0."""
    score = (
        domain_reputation * weights.w_domain_reputation
        + historical_accuracy * weights.w_historical_accuracy
        + corroboration * weights.w_corroboration
        + transparency * weights.w_transparency
        + timeliness_consistency * weights.w_timeliness_consistency
    )
    return round(max(0.0, min(100.0, score)), 2)


def classify_admiralty_and_tier(
    weighted_score: float,
    corroboration: float,
    transparency: float,
    cannot_be_judged: bool = False,
) -> Tuple[str, str, str, str]:
    """Map weighted score & corroboration to NATO Admiralty (AJP-2.1) grades and trust tier."""
    if cannot_be_judged:
        return "F", "6", "F6", "UNRELIABLE"

    if weighted_score >= 85.0:
        source_grade = "A"
    elif weighted_score >= 70.0:
        source_grade = "B"
    elif weighted_score >= 55.0:
        source_grade = "C"
    elif weighted_score >= 40.0:
        source_grade = "D"
    else:
        source_grade = "E"

    info_index = 0.6 * corroboration + 0.4 * transparency
    if info_index >= 85.0:
        info_grade = "1"
    elif info_index >= 70.0:
        info_grade = "2"
    elif info_index >= 55.0:
        info_grade = "3"
    elif info_index >= 40.0:
        info_grade = "4"
    else:
        info_grade = "5"

    if weighted_score >= 75.0:
        risk_tier = "HIGH_TRUST"
    elif weighted_score >= 55.0:
        risk_tier = "MODERATE_TRUST"
    elif weighted_score >= 40.0:
        risk_tier = "LOW_TRUST"
    else:
        risk_tier = "UNRELIABLE"

    return source_grade, info_grade, f"{source_grade}{info_grade}", risk_tier


def get_or_create_active_weights(db: Session) -> CredibilityWeightProfile:
    """Return active credibility weight profile, creating default if missing."""
    profile = db.scalar(
        select(CredibilityWeightProfile).where(CredibilityWeightProfile.is_active.is_(True))
    )
    if profile is not None:
        return profile

    profile = CredibilityWeightProfile(name="default", is_active=True, **DEFAULT_WEIGHTS)
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile


def update_active_weights(db: Session, payload: WeightConfigUpdate) -> CredibilityWeightProfile:
    """Update normalized weights and optionally recompute stored assessment scores."""
    profile = get_or_create_active_weights(db)
    normalized = normalize_weights(
        {
            "w_domain_reputation": payload.w_domain_reputation,
            "w_historical_accuracy": payload.w_historical_accuracy,
            "w_corroboration": payload.w_corroboration,
            "w_transparency": payload.w_transparency,
            "w_timeliness_consistency": payload.w_timeliness_consistency,
        }
    )

    for key, val in normalized.items():
        setattr(profile, key, val)

    if payload.recalculate_existing:
        assessments = db.scalars(select(CredibilityAssessment)).all()
        for item in assessments:
            new_score = compute_weighted_score(
                item.domain_reputation,
                item.historical_accuracy,
                item.corroboration,
                item.transparency,
                item.timeliness_consistency,
                profile,
            )
            cannot_be_judged = item.admiralty_source_grade == "F"
            s_grade, i_grade, code, tier = classify_admiralty_and_tier(
                new_score,
                item.corroboration,
                item.transparency,
                cannot_be_judged=cannot_be_judged,
            )
            item.weighted_score = new_score
            item.admiralty_source_grade = s_grade
            item.admiralty_info_grade = i_grade
            item.admiralty_code = code
            item.risk_tier = tier

    db.commit()
    db.refresh(profile)
    return profile


def _to_source_out(source: Source) -> SourceOut:
    """Convert ORM Source + its latest assessment into SourceOut DTO."""
    latest = source.assessments[0] if source.assessments else None
    return SourceOut(
        id=source.id,
        name=source.name,
        domain_or_handle=source.domain_or_handle,
        source_type=source.source_type,
        country_or_region=source.country_or_region,
        notes=source.notes,
        created_at=source.created_at,
        updated_at=source.updated_at,
        latest_assessment=CredibilityAssessmentOut.model_validate(latest) if latest else None,
    )


def list_sources(
    db: Session,
    source_type: Optional[str] = None,
    search: Optional[str] = None,
) -> List[SourceOut]:
    """List monitored sources with optional type and search filters."""
    stmt = (
        select(Source)
        .options(selectinload(Source.assessments))
        .order_by(desc(Source.updated_at), desc(Source.id))
    )
    if source_type and source_type != "all":
        stmt = stmt.where(Source.source_type == source_type)

    rows = db.scalars(stmt).all()
    if search:
        term = search.strip().lower()
        rows = [
            row
            for row in rows
            if term in row.name.lower() or term in row.domain_or_handle.lower()
        ]
    return [_to_source_out(row) for row in rows]


def create_source(db: Session, payload: SourceCreate) -> SourceOut:
    """Register a new OSINT source after duplicate check."""
    canonical = normalize_identifier(payload.domain_or_handle)
    existing = db.scalar(select(Source).where(Source.domain_or_handle == canonical))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Source '{canonical}' already exists.",
        )

    source = Source(
        name=payload.name.strip(),
        domain_or_handle=canonical,
        source_type=payload.source_type,
        country_or_region=payload.country_or_region.strip() if payload.country_or_region else None,
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(source)
    db.commit()
    db.refresh(source)
    return _to_source_out(source)


def get_source_detail(db: Session, source_id: int) -> SourceDetailOut:
    """Return a single source with its full credibility assessment history."""
    source = db.scalar(
        select(Source).options(selectinload(Source.assessments)).where(Source.id == source_id)
    )
    if source is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Source {source_id} not found.",
        )
    latest = source.assessments[0] if source.assessments else None
    return SourceDetailOut(
        id=source.id,
        name=source.name,
        domain_or_handle=source.domain_or_handle,
        source_type=source.source_type,
        country_or_region=source.country_or_region,
        notes=source.notes,
        created_at=source.created_at,
        updated_at=source.updated_at,
        latest_assessment=CredibilityAssessmentOut.model_validate(latest) if latest else None,
        assessments=[CredibilityAssessmentOut.model_validate(item) for item in source.assessments],
    )


def update_source(db: Session, source_id: int, payload: SourceUpdate) -> SourceOut:
    """Update metadata fields on an existing source."""
    source = db.scalar(
        select(Source).options(selectinload(Source.assessments)).where(Source.id == source_id)
    )
    if source is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Source {source_id} not found.",
        )

    if payload.name is not None:
        source.name = payload.name.strip()
    if payload.source_type is not None:
        source.source_type = payload.source_type
    if payload.country_or_region is not None:
        source.country_or_region = payload.country_or_region.strip() or None
    if payload.notes is not None:
        source.notes = payload.notes.strip() or None

    db.commit()
    db.refresh(source)
    return _to_source_out(source)


def delete_source(db: Session, source_id: int) -> dict[str, str]:
    """Delete a source and all cascaded assessments."""
    source = db.get(Source, source_id)
    if source is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Source {source_id} not found.",
        )
    db.delete(source)
    db.commit()
    return {"status": "deleted", "source_id": str(source_id)}


def evaluate_source(db: Session, payload: CredibilityEvaluateRequest) -> CredibilityAssessment:
    """Score a source using active weights, assign Admiralty grades, and persist assessment."""
    source = db.get(Source, payload.source_id)
    if source is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Source {payload.source_id} not found.",
        )

    weights = get_or_create_active_weights(db)
    weighted_score = compute_weighted_score(
        payload.domain_reputation,
        payload.historical_accuracy,
        payload.corroboration,
        payload.transparency,
        payload.timeliness_consistency,
        weights,
    )
    s_grade, i_grade, code, tier = classify_admiralty_and_tier(
        weighted_score,
        payload.corroboration,
        payload.transparency,
        cannot_be_judged=payload.cannot_be_judged,
    )

    assessment = CredibilityAssessment(
        source_id=source.id,
        domain_reputation=payload.domain_reputation,
        historical_accuracy=payload.historical_accuracy,
        corroboration=payload.corroboration,
        transparency=payload.transparency,
        timeliness_consistency=payload.timeliness_consistency,
        weighted_score=weighted_score,
        admiralty_source_grade=s_grade,
        admiralty_info_grade=i_grade,
        admiralty_code=code,
        risk_tier=tier,
        rationale=payload.rationale.strip() if payload.rationale else None,
        assessed_by=payload.assessed_by.strip(),
    )
    db.add(assessment)
    db.commit()
    db.refresh(assessment)
    return assessment


def list_recent_assessments(db: Session, limit: int = 20) -> List[CredibilityAssessment]:
    """Return the most recent credibility evaluations across all sources."""
    stmt = (
        select(CredibilityAssessment)
        .order_by(desc(CredibilityAssessment.created_at), desc(CredibilityAssessment.id))
        .limit(limit)
    )
    return list(db.scalars(stmt).all())


def seed_initial_data(db: Session) -> None:
    """Populate default weight profile and sample defense/OSINT sources when DB is empty."""
    weights = get_or_create_active_weights(db)
    existing_source = db.scalar(select(Source.id).limit(1))
    if existing_source is not None:
        return

    for item in SEED_SOURCES:
        source = Source(
            name=item["name"],
            domain_or_handle=item["domain_or_handle"],
            source_type=item["source_type"],
            country_or_region=item["country_or_region"],
            notes=item["notes"],
        )
        db.add(source)
        db.flush()

        scores = item["scores"]
        weighted_score = compute_weighted_score(
            scores["domain_reputation"],
            scores["historical_accuracy"],
            scores["corroboration"],
            scores["transparency"],
            scores["timeliness_consistency"],
            weights,
        )
        s_grade, i_grade, code, tier = classify_admiralty_and_tier(
            weighted_score,
            scores["corroboration"],
            scores["transparency"],
        )
        db.add(
            CredibilityAssessment(
                source_id=source.id,
                domain_reputation=scores["domain_reputation"],
                historical_accuracy=scores["historical_accuracy"],
                corroboration=scores["corroboration"],
                transparency=scores["transparency"],
                timeliness_consistency=scores["timeliness_consistency"],
                weighted_score=weighted_score,
                admiralty_source_grade=s_grade,
                admiralty_info_grade=i_grade,
                admiralty_code=code,
                risk_tier=tier,
                rationale=scores["rationale"],
                assessed_by="system_seed",
            )
        )

    db.commit()
