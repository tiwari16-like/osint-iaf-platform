"""Service layer for Module 5: Unified GIS Events, Command Dashboard & Intelligence Briefs."""

from __future__ import annotations

from datetime import datetime, timezone
import json
from typing import Any, Dict, List, Optional

from sqlalchemy import desc, select
from sqlalchemy.orm import Session, selectinload

from app.models.credibility import Source
from app.models.intel_gis import IntelBrief, IntelEvent
from app.models.media import MediaAnalysisRecord
from app.models.opensource import OsintArticle
from app.modules.m3_social.analyzer import get_enriched_stream
from app.modules.m5_intel_gis.llm_client import check_ollama_status, generate_via_ollama
from app.schemas.intel_gis import (
    BriefGenerateRequest,
    CitationOut,
    CommandDashboardOut,
    GisEventOut,
    GisGeoJsonResponse,
    IntelBriefOut,
    IntelEventCreate,
    OllamaStatusOut,
)

SEED_GIS_EVENTS = [
    {
        "title": "Leh High-Altitude Winter Airlift Corridor Active",
        "topic": "Border & ISR",
        "sector": "Northern Sector",
        "description": "Scheduled C-17 and C-130J winter replenishment sorties confirmed via official MoD brief.",
        "latitude": 34.1358,
        "longitude": 77.5465,
        "credibility_score": 92.4,
        "admiralty_code": "A1",
        "source_name": "Press Information Bureau (PIB India)",
        "source_type": "official_brief",
        "threat_level": "Routine",
        "event_timestamp": "2026-11-27T07:45:00Z",
    },
    {
        "title": "Western Sector Coordinated Disinfo Burst (Airbase Rumor)",
        "topic": "Information Warfare",
        "sector": "Western Sector",
        "description": "Synchronized copy-pasta claims across low-trust X/Telegram handles alleging radar blackout near Jodhpur; contradicted by ADS-B & NOTAM checks.",
        "latitude": 26.9157,
        "longitude": 70.9083,
        "credibility_score": 32.0,
        "admiralty_code": "E4",
        "source_name": "Module 3 CIB Detector + ADS-B Cross-Check",
        "source_type": "social_alert",
        "threat_level": "Critical",
        "event_timestamp": "2026-11-27T11:06:00Z",
    },
    {
        "title": "Netra AEW&C Waveform Calibration Flight Test",
        "topic": "Airspace & Defence",
        "sector": "Southern Sector",
        "description": "DRDO and HAL telemetry calibration confirmed over Bengaluru range.",
        "latitude": 12.9500,
        "longitude": 77.6680,
        "credibility_score": 87.2,
        "admiralty_code": "A2",
        "source_name": "Janes Defence Intelligence",
        "source_type": "osint_report",
        "threat_level": "Routine",
        "event_timestamp": "2026-11-27T09:15:00Z",
    },
    {
        "title": "North-East Telecom Latency & GNSS Rumor Verification",
        "topic": "Electronic Warfare & Cyber",
        "sector": "North-East Sector",
        "description": "Unverified mirror blog alleged GNSS jamming near Tezpur; regional tower telemetry confirmed scheduled fiber maintenance.",
        "latitude": 26.6528,
        "longitude": 92.7926,
        "credibility_score": 58.0,
        "admiralty_code": "C3",
        "source_name": "Multi-Source OSINT Cross-Check",
        "source_type": "osint_report",
        "threat_level": "Elevated",
        "event_timestamp": "2026-11-27T10:35:00Z",
    },
    {
        "title": "Arabian Sea Maritime Domain Awareness Patrol",
        "topic": "Maritime Domain",
        "sector": "Western Maritime",
        "description": "P-8I maritime surveillance track coordinated with Indian Coast Guard patrol units.",
        "latitude": 18.9200,
        "longitude": 72.5200,
        "credibility_score": 90.0,
        "admiralty_code": "A1",
        "source_name": "Press Information Bureau (PIB India)",
        "source_type": "official_brief",
        "threat_level": "Routine",
        "event_timestamp": "2026-11-27T10:50:00Z",
    },
    {
        "title": "Recycled 2021 Airshow Clip Claiming Emergency Scramble",
        "topic": "Synthetic Media & Forensics",
        "sector": "Central Command",
        "description": "Module 4 pHash registry matched viral cockpit clip to 2021 archival rehearsal footage; synthetic voiceover flagged.",
        "latitude": 28.7077,
        "longitude": 77.3600,
        "credibility_score": 78.5,
        "admiralty_code": "B2",
        "source_name": "Module 4 Media Forensics Lab",
        "source_type": "media_forensic",
        "threat_level": "Critical",
        "event_timestamp": "2026-11-27T11:35:00Z",
    },
]


def _score_to_admiralty(score: float) -> str:
    if score >= 85:
        return "A1"
    if score >= 70:
        return "B2"
    if score >= 55:
        return "C3"
    if score >= 40:
        return "D4"
    return "E5"


def seed_intel_gis_data(db: Session) -> None:
    """Seed tactical GIS markers and an initial intelligence brief when tables are empty."""
    if db.scalar(select(IntelEvent.id).limit(1)) is None:
        for ev in SEED_GIS_EVENTS:
            db.add(IntelEvent(**ev))
        db.commit()

    if db.scalar(select(IntelBrief.id).limit(1)) is None:
        generate_intelligence_brief(
            db,
            BriefGenerateRequest(
                title="Initial Multi-Sector OSINT & Disinfo Sitrep",
                sector="All Sectors",
                topic="All Topics",
                min_credibility=50.0,
                include_social_warnings=True,
                include_media_forensics=True,
            ),
        )


def create_gis_event(db: Session, payload: IntelEventCreate) -> GisEventOut:
    """Persist an analyst-pinned GIS tactical event."""
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    ev = IntelEvent(
        title=payload.title.strip(),
        topic=payload.topic.strip(),
        sector=payload.sector.strip(),
        description=payload.description.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        credibility_score=payload.credibility_score,
        admiralty_code=payload.admiralty_code.upper(),
        source_name=payload.source_name.strip(),
        source_type="analyst_pin",
        threat_level=payload.threat_level,
        event_timestamp=now_iso,
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)
    return GisEventOut(
        event_uid=f"gis-{ev.id}",
        title=ev.title,
        topic=ev.topic,
        sector=ev.sector,
        description=ev.description,
        latitude=ev.latitude,
        longitude=ev.longitude,
        credibility_score=ev.credibility_score,
        admiralty_code=ev.admiralty_code,
        source_name=ev.source_name,
        source_type=ev.source_type,
        threat_level=ev.threat_level,  # type: ignore[arg-type]
        event_timestamp=ev.event_timestamp,
    )


def list_gis_events(
    db: Session,
    *,
    min_credibility: float = 0.0,
    topic: Optional[str] = None,
    sector: Optional[str] = None,
    threat_level: Optional[str] = None,
) -> List[GisEventOut]:
    """Combine tactical GIS markers, geo-located OSINT articles, and EXIF GPS media hits."""
    events: List[GisEventOut] = []

    for row in db.scalars(select(IntelEvent).order_by(desc(IntelEvent.id))).all():
        events.append(
            GisEventOut(
                event_uid=f"gis-{row.id}",
                title=row.title,
                topic=row.topic,
                sector=row.sector,
                description=row.description,
                latitude=row.latitude,
                longitude=row.longitude,
                credibility_score=row.credibility_score,
                admiralty_code=row.admiralty_code,
                source_name=row.source_name,
                source_type=row.source_type,
                threat_level=row.threat_level,  # type: ignore[arg-type]
                event_timestamp=row.event_timestamp,
            )
        )

    # Also project non-duplicate geo-located Module 2 articles onto GIS layer
    articles = db.scalars(
        select(OsintArticle)
        .where(OsintArticle.is_duplicate.is_(False))
        .order_by(desc(OsintArticle.id))
        .limit(40)
    ).all()
    for art in articles:
        if art.latitude is None or art.longitude is None:
            continue
        t_level = "Elevated" if art.sentiment_score <= -0.25 or art.credibility_score < 45 else "Routine"
        events.append(
            GisEventOut(
                event_uid=f"art-{art.id}",
                title=art.title,
                topic=art.topic,
                sector=art.sector,
                description=art.summary,
                latitude=art.latitude,
                longitude=art.longitude,
                credibility_score=art.credibility_score,
                admiralty_code=_score_to_admiralty(art.credibility_score),
                source_name=art.source_name,
                source_type="osint_article",
                threat_level=t_level,  # type: ignore[arg-type]
                event_timestamp=art.published_at,
            )
        )

    # Project EXIF GPS-tagged Module 4 media inspections onto GIS layer
    media_rows = db.scalars(select(MediaAnalysisRecord).order_by(desc(MediaAnalysisRecord.id)).limit(25)).all()
    for m in media_rows:
        if m.gps_latitude is None or m.gps_longitude is None:
            continue
        t_level = "Critical" if m.manipulation_risk_score >= 70 else ("Elevated" if m.manipulation_risk_score >= 40 else "Routine")
        events.append(
            GisEventOut(
                event_uid=f"med-{m.id}",
                title=f"Media EXIF GPS: {m.filename}",
                topic="Synthetic Media & Forensics",
                sector="EXIF Geotag",
                description=m.forensic_summary,
                latitude=m.gps_latitude,
                longitude=m.gps_longitude,
                credibility_score=round(100.0 - m.manipulation_risk_score, 1),
                admiralty_code=_score_to_admiralty(100.0 - m.manipulation_risk_score),
                source_name="Module 4 EXIF Geolocation",
                source_type="media_forensic",
                threat_level=t_level,  # type: ignore[arg-type]
                event_timestamp=m.created_at.isoformat(),
            )
        )

    filtered: List[GisEventOut] = []
    for ev in events:
        if ev.credibility_score < min_credibility:
            continue
        if topic and topic != "All Topics" and ev.topic != topic:
            continue
        if sector and sector != "All Sectors" and ev.sector != sector:
            continue
        if threat_level and threat_level != "All" and ev.threat_level != threat_level:
            continue
        filtered.append(ev)
    return filtered


def build_gis_geojson(
    db: Session,
    *,
    min_credibility: float = 0.0,
    topic: Optional[str] = None,
    sector: Optional[str] = None,
    threat_level: Optional[str] = None,
) -> GisGeoJsonResponse:
    """Build GeoJSON FeatureCollection compatible with MapLibre GL."""
    all_events = list_gis_events(db)
    topics = sorted({ev.topic for ev in all_events})
    sectors = sorted({ev.sector for ev in all_events})

    filtered = list_gis_events(
        db,
        min_credibility=min_credibility,
        topic=topic,
        sector=sector,
        threat_level=threat_level,
    )
    features = [
        {
            "type": "Feature",
            "id": ev.event_uid,
            "geometry": {
                "type": "Point",
                "coordinates": [ev.longitude, ev.latitude],
            },
            "properties": {
                "event_uid": ev.event_uid,
                "title": ev.title,
                "topic": ev.topic,
                "sector": ev.sector,
                "description": ev.description,
                "credibility_score": ev.credibility_score,
                "admiralty_code": ev.admiralty_code,
                "source_name": ev.source_name,
                "source_type": ev.source_type,
                "threat_level": ev.threat_level,
                "event_timestamp": ev.event_timestamp,
            },
        }
        for ev in filtered
    ]

    return GisGeoJsonResponse(
        total_features=len(features),
        available_topics=topics,
        available_sectors=sectors,
        features=features,
    )


def _to_brief_out(row: IntelBrief) -> IntelBriefOut:
    raw_cits = json.loads(row.citations_json)
    citations = [CitationOut(**c) for c in raw_cits]
    return IntelBriefOut(
        id=row.id,
        title=row.title,
        sector=row.sector,
        topic=row.topic,
        min_credibility=row.min_credibility,
        generation_mode=row.generation_mode,
        model_name=row.model_name,
        executive_summary=row.executive_summary,
        brief_markdown=row.brief_markdown,
        citations=citations,
        event_count=row.event_count,
        created_at=row.created_at,
    )


def generate_intelligence_brief(db: Session, payload: BriefGenerateRequest) -> IntelBriefOut:
    """Synthesize a cited intelligence brief using local Ollama or deterministic fallback."""
    gis_events = list_gis_events(
        db,
        min_credibility=payload.min_credibility,
        topic=None if payload.topic == "All Topics" else payload.topic,
        sector=None if payload.sector == "All Sectors" else payload.sector,
    )

    citations: List[CitationOut] = []
    evidence_lines: List[str] = []

    for idx, ev in enumerate(gis_events[:12], start=1):
        cit_id = f"CIT-{idx}"
        citations.append(
            CitationOut(
                cit_id=cit_id,
                title=ev.title,
                source_name=ev.source_name,
                credibility_score=ev.credibility_score,
                admiralty_code=ev.admiralty_code,
                source_type=ev.source_type,
                sector=ev.sector,
                reference=ev.event_timestamp,
            )
        )
        evidence_lines.append(
            f"[{cit_id}] ({ev.sector} | {ev.topic} | Credibility {ev.credibility_score}/100 | Admiralty {ev.admiralty_code}) "
            f"{ev.title}: {ev.description}"
        )

    social_notes: List[str] = []
    if payload.include_social_warnings:
        _, social_posts = get_enriched_stream("simulated")
        critical_social = [p for p in social_posts if p.threat_level == "Critical"][:3]
        for s_idx, sp in enumerate(critical_social, start=len(citations) + 1):
            cit_id = f"CIT-{s_idx}"
            citations.append(
                CitationOut(
                    cit_id=cit_id,
                    title=f"Social CIB Alert ({sp.platform} {sp.handle})",
                    source_name=f"{sp.platform}: {sp.handle}",
                    credibility_score=round(100.0 - sp.amplification_score, 1),
                    admiralty_code="E4",
                    source_type="social_cib",
                    sector=sp.region,
                    reference=sp.timestamp,
                )
            )
            social_notes.append(
                f"[{cit_id}] {sp.narrative} ({sp.region}): {sp.text} [Amplification {sp.amplification_score}/100, Flags: {', '.join(sp.flag_reasons)}]"
            )

    media_notes: List[str] = []
    if payload.include_media_forensics:
        flagged_media = db.scalars(
            select(MediaAnalysisRecord)
            .where(MediaAnalysisRecord.manipulation_risk_score >= 45.0)
            .order_by(desc(MediaAnalysisRecord.id))
            .limit(3)
        ).all()
        for m in flagged_media:
            cit_id = f"CIT-{len(citations) + 1}"
            citations.append(
                CitationOut(
                    cit_id=cit_id,
                    title=f"Media Forensic: {m.filename}",
                    source_name="Module 4 Forensics Lab",
                    credibility_score=round(100.0 - m.manipulation_risk_score, 1),
                    admiralty_code="B2",
                    source_type="media_forensic",
                    sector="Media Lab",
                    reference=f"pHash:{m.phash_hex}",
                )
            )
            media_notes.append(f"[{cit_id}] {m.filename}: {m.forensic_summary}")

    brief_title = (
        payload.title.strip()
        if payload.title and payload.title.strip()
        else f"OSINT Intelligence Brief — {payload.sector} ({payload.topic})"
    )

    prompt = (
        "You are a senior defence OSINT analyst preparing a factual, concise briefing for IAF ADITI 4.0.\n"
        "Use ONLY the verified evidence items below. Cite sources inline using [CIT-n]. Do not invent facts.\n\n"
        f"Title: {brief_title}\n"
        f"Scope: Sector={payload.sector}, Topic={payload.topic}, Min Credibility={payload.min_credibility}\n\n"
        "Verified OSINT & GIS Evidence:\n"
        + ("\n".join(evidence_lines) if evidence_lines else "No events matched threshold.")
        + "\n\nSocial Disinformation Flags:\n"
        + ("\n".join(social_notes) if social_notes else "None.")
        + "\n\nMedia Forensics Flags:\n"
        + ("\n".join(media_notes) if media_notes else "None.")
        + "\n\nWrite Markdown with sections: ## Executive Summary, ## Key Verified Findings, "
        "## Information Warfare & Media Forensics, and ## Recommended Analyst Actions."
    )

    ollama_text, model_used = generate_via_ollama(prompt, model_override=payload.model_override)
    if ollama_text:
        generation_mode = "ollama_local"
        brief_markdown = ollama_text
        exec_summary = ollama_text.splitlines()[0][:280]
    else:
        generation_mode = "deterministic_fallback"
        model_used = f"{model_used} (fallback-synthesizer)"
        verified_count = len(evidence_lines)
        exec_summary = (
            f"Synthesized {verified_count} OSINT/GIS records (credibility >= {payload.min_credibility}), "
            f"{len(social_notes)} critical social CIB alerts, and {len(media_notes)} media forensic flags "
            f"across {payload.sector}."
        )
        findings_md = "\n".join(f"- {line}" for line in evidence_lines) or "- No verified records met the active credibility threshold."
        social_md = "\n".join(f"- {line}" for line in social_notes) or "- No critical coordinated amplification alerts in scope."
        media_md = "\n".join(f"- {line}" for line in media_notes) or "- No high-risk manipulated or recycled media flagged."

        brief_markdown = (
            f"# {brief_title}\n\n"
            f"**Scope:** `{payload.sector}` · `{payload.topic}` · Min Credibility `{payload.min_credibility}/100`  \n"
            f"**Engine:** Deterministic Citation Synthesizer (Ollama local fallback)\n\n"
            f"## Executive Summary\n{exec_summary}\n\n"
            f"## Key Verified Findings & Corroborated OSINT\n{findings_md}\n\n"
            f"## Social Media Information-Warfare & CIB Watch\n{social_md}\n\n"
            f"## Image & Video Forensics Assessment\n{media_md}\n\n"
            f"## Recommended Analyst Actions\n"
            f"- Maintain elevated monitoring on low-trust handles amplifying unverified blackout/jamming claims.\n"
            f"- Cross-reference all viral cockpit or convoy visuals against the Module 4 pHash archive before briefing.\n"
            f"- Prioritize sources rated Admiralty A1–B2 for operational decision support.\n"
        )

    brief = IntelBrief(
        title=brief_title,
        sector=payload.sector,
        topic=payload.topic,
        min_credibility=payload.min_credibility,
        generation_mode=generation_mode,
        model_name=model_used,
        executive_summary=exec_summary,
        brief_markdown=brief_markdown,
        citations_json=json.dumps([c.model_dump() for c in citations]),
        event_count=len(citations),
    )
    db.add(brief)
    db.commit()
    db.refresh(brief)
    return _to_brief_out(brief)


def list_briefs(db: Session, limit: int = 20) -> List[IntelBriefOut]:
    rows = db.scalars(
        select(IntelBrief).order_by(desc(IntelBrief.created_at), desc(IntelBrief.id)).limit(limit)
    ).all()
    return [_to_brief_out(r) for r in rows]


def get_ollama_status_info() -> OllamaStatusOut:
    return OllamaStatusOut(**check_ollama_status())


def get_command_dashboard(db: Session) -> CommandDashboardOut:
    """Aggregate live telemetry across all 5 modules for the Command Dashboard."""
    sources = db.scalars(select(Source).options(selectinload(Source.assessments))).all()
    high_trust = sum(
        1
        for s in sources
        if s.assessments and s.assessments[0].risk_tier == "HIGH_TRUST"
    )
    articles = db.scalars(select(OsintArticle)).all()
    unique_articles = sum(1 for a in articles if not a.is_duplicate)
    _, social_posts = get_enriched_stream("simulated")
    critical_social = [p for p in social_posts if p.threat_level == "Critical"]
    media_rows = db.scalars(select(MediaAnalysisRecord)).all()
    flagged_media = [m for m in media_rows if m.manipulation_risk_score >= 50.0]
    gis_events = list_gis_events(db)
    brief_count = len(db.scalars(select(IntelBrief.id)).all())
    ollama_info = check_ollama_status()

    recent_alerts: List[Dict[str, Any]] = []
    for sp in critical_social[:3]:
        recent_alerts.append(
            {
                "id": sp.id,
                "module": "M3 Social CIB",
                "severity": "CRITICAL",
                "title": f"{sp.platform} {sp.handle} — {sp.narrative}",
                "detail": sp.text,
                "timestamp": sp.timestamp,
            }
        )
    for m in sorted(flagged_media, key=lambda x: x.id, reverse=True)[:2]:
        recent_alerts.append(
            {
                "id": f"media-{m.id}",
                "module": "M4 Forensics",
                "severity": m.deepfake_risk_tier,
                "title": f"{m.filename} (Risk {m.manipulation_risk_score}/100)",
                "detail": m.forensic_summary,
                "timestamp": m.created_at.isoformat(),
            }
        )

    return CommandDashboardOut(
        monitored_sources=len(sources),
        high_trust_sources=high_trust,
        osint_articles=len(articles),
        unique_articles=unique_articles,
        social_signals=len(social_posts),
        critical_social_alerts=len(critical_social),
        media_inspections=len(media_rows),
        flagged_media_count=len(flagged_media),
        gis_events_count=len(gis_events),
        briefs_generated=brief_count,
        ollama_online=bool(ollama_info["online"]),
        recent_alerts=recent_alerts,
    )
