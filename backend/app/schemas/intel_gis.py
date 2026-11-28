"""Pydantic v2 schemas for Module 5: GIS Outputs & Local LLM Intelligence Briefs."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field

ThreatLevel = Literal["Critical", "Elevated", "Routine"]


class IntelEventCreate(BaseModel):
    """Create a custom geo-tagged intelligence marker on the GIS map."""

    title: str = Field(min_length=4, max_length=240)
    topic: str = Field(default="Airspace & Defence", min_length=2, max_length=80)
    sector: str = Field(default="Western Sector", min_length=2, max_length=80)
    description: str = Field(min_length=5, max_length=2000)
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    credibility_score: float = Field(default=75.0, ge=0.0, le=100.0)
    admiralty_code: str = Field(default="B2", min_length=2, max_length=4)
    source_name: str = Field(default="Analyst Field Report", min_length=2, max_length=160)
    threat_level: ThreatLevel = "Elevated"


class GisEventOut(BaseModel):
    """Unified geo-tagged intelligence feature item."""

    event_uid: str
    title: str
    topic: str
    sector: str
    description: str
    latitude: float
    longitude: float
    credibility_score: float
    admiralty_code: str
    source_name: str
    source_type: str
    threat_level: ThreatLevel
    event_timestamp: str


class GisGeoJsonResponse(BaseModel):
    """GeoJSON FeatureCollection + metadata for MapLibre GL rendering."""

    type: Literal["FeatureCollection"] = "FeatureCollection"
    total_features: int
    available_topics: List[str]
    available_sectors: List[str]
    features: List[Dict[str, Any]]


class CitationOut(BaseModel):
    """Source citation referenced inside an intelligence brief."""

    cit_id: str
    title: str
    source_name: str
    credibility_score: float
    admiralty_code: str
    source_type: str
    sector: str
    reference: Optional[str] = None


class BriefGenerateRequest(BaseModel):
    """Parameters to synthesize a verified intelligence brief."""

    title: Optional[str] = Field(default=None, max_length=240)
    sector: str = Field(default="All Sectors", max_length=80)
    topic: str = Field(default="All Topics", max_length=80)
    min_credibility: float = Field(default=50.0, ge=0.0, le=100.0)
    model_override: Optional[str] = Field(default=None, max_length=80)
    include_social_warnings: bool = True
    include_media_forensics: bool = True


class IntelBriefOut(BaseModel):
    """Serialized intelligence brief with inline citations."""

    id: int
    title: str
    sector: str
    topic: str
    min_credibility: float
    generation_mode: str
    model_name: str
    executive_summary: str
    brief_markdown: str
    citations: List[CitationOut]
    event_count: int
    created_at: datetime


class OllamaStatusOut(BaseModel):
    """Live local Ollama runtime probe."""

    online: bool
    base_url: str
    configured_model: str
    available_models: List[str]
    mode_label: str


class CommandDashboardOut(BaseModel):
    """Unified command overview across Modules 1 through 5."""

    monitored_sources: int
    high_trust_sources: int
    osint_articles: int
    unique_articles: int
    social_signals: int
    critical_social_alerts: int
    media_inspections: int
    flagged_media_count: int
    gis_events_count: int
    briefs_generated: int
    ollama_online: bool
    recent_alerts: List[Dict[str, Any]]
