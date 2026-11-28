"""FastAPI router for Module 5: Local LLM Reports, GIS GeoJSON & Command Dashboard."""

from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.m5_intel_gis import service
from app.schemas.intel_gis import (
    BriefGenerateRequest,
    CommandDashboardOut,
    GisGeoJsonResponse,
    IntelBriefOut,
    IntelEventCreate,
    GisEventOut,
    OllamaStatusOut,
)

router = APIRouter(prefix="/api/v1/intel", tags=["Module 5: Intelligence Briefs & GIS"])


@router.get("/dashboard", response_model=CommandDashboardOut)
def get_dashboard(db: Session = Depends(get_db)) -> CommandDashboardOut:
    """Return unified operational KPIs across Modules 1–5."""
    return service.get_command_dashboard(db)


@router.get("/ollama/status", response_model=OllamaStatusOut)
def ollama_status() -> OllamaStatusOut:
    """Check whether local Ollama LLM runtime is reachable."""
    return service.get_ollama_status_info()


@router.get("/gis/geojson", response_model=GisGeoJsonResponse)
def get_gis_geojson(
    min_credibility: float = Query(default=0.0, ge=0.0, le=100.0),
    topic: Optional[str] = Query(default=None),
    sector: Optional[str] = Query(default=None),
    threat_level: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
) -> GisGeoJsonResponse:
    """Return filtered GeoJSON FeatureCollection for MapLibre GL tactical map."""
    return service.build_gis_geojson(
        db,
        min_credibility=min_credibility,
        topic=topic,
        sector=sector,
        threat_level=threat_level,
    )


@router.post("/gis/events", response_model=GisEventOut, status_code=status.HTTP_201_CREATED)
def add_gis_event(
    payload: IntelEventCreate,
    db: Session = Depends(get_db),
) -> GisEventOut:
    """Pin a new analyst intelligence marker onto the tactical GIS layer."""
    return service.create_gis_event(db, payload)


@router.get("/briefs", response_model=List[IntelBriefOut])
def get_briefs(
    limit: int = Query(default=20, ge=1, le=50),
    db: Session = Depends(get_db),
) -> List[IntelBriefOut]:
    """List previously generated intelligence briefs."""
    return service.list_briefs(db, limit=limit)


@router.post("/briefs/generate", response_model=IntelBriefOut, status_code=status.HTTP_201_CREATED)
def generate_brief(
    payload: BriefGenerateRequest,
    db: Session = Depends(get_db),
) -> IntelBriefOut:
    """Generate a verified intelligence brief with citations using Ollama or fallback."""
    return service.generate_intelligence_brief(db, payload)
