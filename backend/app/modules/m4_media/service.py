"""Service layer for Module 4: Media Forensics, pHash Registry & URL Analyzer."""

from __future__ import annotations

import json
import logging
import os
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

from fastapi import HTTPException, status
import httpx
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.ssrf import validate_analyst_url
from app.models.media import MediaAnalysisRecord
from app.modules.m4_media.forensics import (
    VIDEO_EXTENSIONS,
    analyze_image_bytes,
    analyze_video_bytes,
    classify_risk_tier,
    hamming_distance_hex,
)
from app.schemas.media import MediaAnalysisOut, MediaUrlAnalyzeRequest

logger = logging.getLogger("osint_platform.m4_media")

MAX_MEDIA_BYTES = 15 * 1024 * 1024  # 15 MB MVP cap

SEED_MEDIA_RECORDS = [
    {
        "filename": "2021_airshow_cockpit_archive.jpg",
        "media_type": "image",
        "source_url": None,
        "sha256_hash": "a1e4c9f8b23d7701c8e2a410f39a192b82c7d10044b92e1a1f7730c18b4201aa",
        "phash_hex": "d4c3b2a1908f7e6d",
        "width": 1920,
        "height": 1080,
        "format_name": "JPEG",
        "file_size_bytes": 418200,
        "exif_metadata": {
            "Make": "Canon",
            "Model": "EOS R5",
            "DateTimeOriginal": "2021:02:04 11:18:42",
            "Software": "Canon Digital Photo",
        },
        "gps_latitude": 13.1367,
        "gps_longitude": 77.6054,
        "ela_score": 16.4,
        "manipulation_risk_score": 14.0,
        "deepfake_risk_tier": "LOW",
        "anomaly_flags": [],
        "forensic_summary": "Verified 2021 Aero India Bengaluru archival frame; intact Canon EXIF and low ELA residual.",
    },
    {
        "filename": "leh_runway_sentinel_baseline.png",
        "media_type": "image",
        "source_url": None,
        "sha256_hash": "99b2e74a51f08d6c31a928d7710ce4a21f439028c122a400f18b7e3c45d108ff",
        "phash_hex": "8f7e6d5c4b3a2918",
        "width": 1600,
        "height": 1200,
        "format_name": "PNG",
        "file_size_bytes": 1245800,
        "exif_metadata": {
            "Sensor": "Sentinel-2 L2A",
            "DateTimeOriginal": "2026:11:26 05:30:00",
            "GPSCoordinates": "34.1358, 77.5465",
        },
        "gps_latitude": 34.1358,
        "gps_longitude": 77.5465,
        "ela_score": 12.1,
        "manipulation_risk_score": 10.5,
        "deepfake_risk_tier": "LOW",
        "anomaly_flags": [],
        "forensic_summary": "Baseline electro-optical imagery over Leh airfield; consistent pixel compression.",
    },
    {
        "filename": "viral_convoy_composite_claim.jpg",
        "media_type": "image",
        "source_url": "https://shadowpulse-alerts.example/media/convoy-viral.jpg",
        "sha256_hash": "77c0d291fe4a812b5a9021c4c2f9881037e4a520b98120c3b201948811fe9012",
        "phash_hex": "f1e2d3c4b5a69788",
        "width": 1080,
        "height": 720,
        "format_name": "JPEG",
        "file_size_bytes": 182400,
        "exif_metadata": {
            "Software": "Adobe Photoshop 25.0",
        },
        "gps_latitude": None,
        "gps_longitude": None,
        "ela_score": 71.8,
        "manipulation_risk_score": 82.0,
        "deepfake_risk_tier": "CRITICAL",
        "anomaly_flags": [
            "MISSING_CAPTURE_TIMESTAMP",
            "EDITING_SOFTWARE_TAG:Adobe Photoshop 25.0",
            "HIGH_ELA_RECOMPRESSION_VARIANCE",
        ],
        "forensic_summary": "CRITICAL risk: Photoshop software header detected with high localized ELA splice variance (71.8).",
    },
]


def _to_media_out(row: MediaAnalysisRecord) -> MediaAnalysisOut:
    return MediaAnalysisOut(
        id=row.id,
        filename=row.filename,
        media_type=row.media_type,  # type: ignore[arg-type]
        source_url=row.source_url,
        sha256_hash=row.sha256_hash,
        phash_hex=row.phash_hex,
        width=row.width,
        height=row.height,
        format_name=row.format_name,
        file_size_bytes=row.file_size_bytes,
        exif_metadata=json.loads(row.exif_json),
        gps_latitude=row.gps_latitude,
        gps_longitude=row.gps_longitude,
        ela_score=row.ela_score,
        manipulation_risk_score=row.manipulation_risk_score,
        deepfake_risk_tier=row.deepfake_risk_tier,  # type: ignore[arg-type]
        recycled_match_id=row.recycled_match_id,
        recycled_match_filename=row.recycled_match_filename,
        hamming_distance=row.hamming_distance,
        anomaly_flags=json.loads(row.anomaly_flags_json),
        forensic_summary=row.forensic_summary,
        created_at=row.created_at,
    )


def seed_media_data(db: Session) -> None:
    """Seed baseline archival media fingerprints when media_analyses table is empty."""
    if db.scalar(select(MediaAnalysisRecord.id).limit(1)) is not None:
        return

    for item in SEED_MEDIA_RECORDS:
        db.add(
            MediaAnalysisRecord(
                filename=item["filename"],
                media_type=item["media_type"],
                source_url=item["source_url"],
                sha256_hash=item["sha256_hash"],
                phash_hex=item["phash_hex"],
                width=item["width"],
                height=item["height"],
                format_name=item["format_name"],
                file_size_bytes=item["file_size_bytes"],
                exif_json=json.dumps(item["exif_metadata"]),
                gps_latitude=item["gps_latitude"],
                gps_longitude=item["gps_longitude"],
                ela_score=item["ela_score"],
                manipulation_risk_score=item["manipulation_risk_score"],
                deepfake_risk_tier=item["deepfake_risk_tier"],
                anomaly_flags_json=json.dumps(item["anomaly_flags"]),
                forensic_summary=item["forensic_summary"],
            )
        )
    db.commit()


def _find_best_phash_match(
    db: Session,
    phash_hex: str,
    sha256_hash: str,
) -> tuple[Optional[MediaAnalysisRecord], Optional[int]]:
    """Compare perceptual hash against stored media registry (Hamming distance <= 10)."""
    candidates = db.scalars(select(MediaAnalysisRecord).order_by(desc(MediaAnalysisRecord.id))).all()
    best_match: Optional[MediaAnalysisRecord] = None
    best_dist = 65
    for row in candidates:
        if row.sha256_hash == sha256_hash:
            return row, 0
        dist = hamming_distance_hex(phash_hex, row.phash_hex)
        if dist <= 10 and dist < best_dist:
            best_dist = dist
            best_match = row
    if best_match is not None:
        return best_match, best_dist
    return None, None


def _persist_forensic_result(
    db: Session,
    *,
    filename: str,
    source_url: Optional[str],
    result: Dict[str, Any],
) -> MediaAnalysisOut:
    """Check recycled pHash registry, finalize manipulation risk score, and persist."""
    match_row, hamming_dist = _find_best_phash_match(
        db,
        result["phash_hex"],
        result["sha256_hash"],
    )

    flags: List[str] = list(result["anomaly_flags"])
    risk = float(result["base_risk_score"])
    if match_row is not None and hamming_dist is not None:
        flags.append(f"RECYCLED_MEDIA_MATCH(dist={hamming_dist},ref=#{match_row.id})")
        risk = min(99.0, risk + (26.0 if hamming_dist <= 4 else 16.0))

    risk = round(risk, 1)
    tier = classify_risk_tier(risk)

    summary_parts = [
        f"{tier} manipulation risk ({risk}/100).",
        f"ELA score {result['ela_score']}/100.",
    ]
    if match_row is not None:
        summary_parts.append(
            f"Perceptual hash matches '{match_row.filename}' (Hamming distance {hamming_dist}/64) — possible recycled media."
        )
    if result["gps_latitude"] is not None and result["gps_longitude"] is not None:
        summary_parts.append(
            f"Embedded EXIF GPS: {result['gps_latitude']}, {result['gps_longitude']}."
        )
    if flags:
        summary_parts.append(f"Flags: {', '.join(flags)}.")
    else:
        summary_parts.append("No structural tampering indicators detected.")

    record = MediaAnalysisRecord(
        filename=filename[:250],
        media_type=result["media_type"],
        source_url=source_url,
        sha256_hash=result["sha256_hash"],
        phash_hex=result["phash_hex"],
        width=result["width"],
        height=result["height"],
        format_name=result["format_name"],
        file_size_bytes=result["file_size_bytes"],
        exif_json=json.dumps(result["exif_metadata"]),
        gps_latitude=result["gps_latitude"],
        gps_longitude=result["gps_longitude"],
        ela_score=result["ela_score"],
        manipulation_risk_score=risk,
        deepfake_risk_tier=tier,
        recycled_match_id=match_row.id if match_row else None,
        recycled_match_filename=match_row.filename if match_row else None,
        hamming_distance=hamming_dist,
        anomaly_flags_json=json.dumps(flags),
        forensic_summary=" ".join(summary_parts),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return _to_media_out(record)


def analyze_uploaded_media(
    db: Session,
    *,
    raw_bytes: bytes,
    filename: str,
    content_type: Optional[str] = None,
) -> MediaAnalysisOut:
    """Inspect uploaded image or video bytes and return full forensic report."""
    if not raw_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(raw_bytes) > MAX_MEDIA_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds 15 MB MVP forensic limit.",
        )

    ext = os.path.splitext(filename)[1].lower()
    is_video = (content_type or "").startswith("video/") or ext in VIDEO_EXTENSIONS

    try:
        if is_video:
            result = analyze_video_bytes(raw_bytes, filename)
        else:
            result = analyze_image_bytes(raw_bytes, filename)
    except Exception as exc:
        logger.warning("Media forensic parse failed for %s: %s", filename, exc)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unsupported or corrupted media file ({type(exc).__name__}).",
        ) from exc

    return _persist_forensic_result(db, filename=filename, source_url=None, result=result)


def analyze_media_from_url(db: Session, payload: MediaUrlAnalyzeRequest) -> MediaAnalysisOut:
    """Download media from URL safely and run forensic analysis."""
    # SSRF protection: validate the analyst-supplied URL before fetching
    validate_analyst_url(payload.url)
    parsed = urlparse(payload.url)
    filename = payload.label or os.path.basename(parsed.path) or "remote_media.jpg"

    try:
        with httpx.Client(timeout=10.0, follow_redirects=True) as client:
            resp = client.get(
                payload.url,
                headers={"User-Agent": "IAF-ADITI-Media-Forensics/1.0"},
            )
            resp.raise_for_status()
            raw_bytes = resp.content
            content_type = resp.headers.get("content-type", "")
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to fetch remote media URL ({type(exc).__name__}): {exc}",
        ) from exc

    if len(raw_bytes) > MAX_MEDIA_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Remote media exceeds 15 MB MVP forensic limit.",
        )

    ext = os.path.splitext(filename)[1].lower()
    is_video = content_type.startswith("video/") or ext in VIDEO_EXTENSIONS
    try:
        if is_video:
            result = analyze_video_bytes(raw_bytes, filename)
        else:
            result = analyze_image_bytes(raw_bytes, filename)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Downloaded resource is not a supported image/video ({type(exc).__name__}).",
        ) from exc

    return _persist_forensic_result(db, filename=filename, source_url=payload.url, result=result)


def list_media_analyses(db: Session, limit: int = 30) -> List[MediaAnalysisOut]:
    rows = db.scalars(
        select(MediaAnalysisRecord).order_by(desc(MediaAnalysisRecord.created_at), desc(MediaAnalysisRecord.id)).limit(limit)
    ).all()
    return [_to_media_out(r) for r in rows]
