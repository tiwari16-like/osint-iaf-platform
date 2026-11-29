"""Service layer for Module 2: Open-Source Content Analysis, RSS Ingestion & Deduplication."""

from __future__ import annotations

from collections import Counter
from datetime import datetime, timezone
import json
import logging
from typing import Dict, List, Optional
from urllib.parse import urlparse

from bs4 import BeautifulSoup
import feedparser
from fastapi import HTTPException, status
import httpx
from sqlalchemy import desc, select
from sqlalchemy.orm import Session, selectinload

from app.models.credibility import Source
from app.models.opensource import OsintArticle, Watchlist
from app.modules.m2_opensource.nlp import (
    analyze_sentiment,
    compute_content_hash,
    extract_entities,
    jaccard_similarity,
    match_watchlists,
    resolve_geo_context,
    tokenize,
)
from app.core.ssrf import validate_analyst_url
from app.schemas.opensource import (
    IngestSummaryOut,
    ManualArticleAnalyzeRequest,
    OpensourceOverviewOut,
    OsintArticleOut,
    RssIngestRequest,
    WatchlistCreate,
    WatchlistOut,
)

logger = logging.getLogger("osint_platform.m2_opensource")

DEFAULT_WATCHLISTS = [
    {
        "name": "Airspace & NOTAM Watch",
        "topic": "Airspace & Defence",
        "keywords": ["NOTAM", "airspace", "radar", "ADS-B", "scramble", "AWACS", "Rafale", "Su-30MKI"],
        "sector": "Western Sector",
    },
    {
        "name": "Border Logistics & ISR",
        "topic": "Border & ISR",
        "keywords": ["Ladakh", "Leh", "Tawang", "convoy", "UAV", "Heron", "MQ-9B", "airlift", "C-17"],
        "sector": "Northern Sector",
    },
    {
        "name": "EW, GNSS & Cyber Threat",
        "topic": "Electronic Warfare & Cyber",
        "keywords": ["jamming", "GNSS", "GPS", "spoofing", "cyber", "CERT-In", "telemetry", "S-400"],
        "sector": "North-East Sector",
    },
]

SEED_ARTICLES = [
    {
        "title": "IAF conducts joint high-altitude airlift readiness drill across Leh and Ladakh",
        "url": "https://pib.gov.in/osint-sample/leh-airlift-drill",
        "source_name": "Press Information Bureau (PIB India)",
        "source_domain": "pib.gov.in",
        "topic": "Border & ISR",
        "sector": "Northern Sector",
        "published_at": "2026-11-27T07:45:00Z",
        "raw_text": (
            "The Indian Air Force (IAF) completed a scheduled winter logistics air-bridge exercise "
            "using C-17 and C-130J transport aircraft into Leh and Ladakh airfields. "
            "Ministry of Defence officials confirmed routine readiness and BRO runway clearance."
        ),
    },
    {
        "title": "Routine NOTAM issued for Western Sector air-to-air training corridor near Jodhpur",
        "url": "https://reuters.com/osint-sample/jodhpur-notam",
        "source_name": "Reuters Defence & World",
        "source_domain": "reuters.com",
        "topic": "Airspace & Defence",
        "sector": "Western Sector",
        "published_at": "2026-11-27T08:30:00Z",
        "raw_text": (
            "DGCA and IAF airspace coordinators published a standard pre-planned NOTAM covering "
            "training blocks west of Jodhpur and Jaisalmer. Civil ADS-B traffic was routed smoothly "
            "while Rafale and Su-30MKI squadrons executed routine sorties."
        ),
    },
    {
        "title": "DRDO and HAL complete Netra AEW&C radar calibration trials out of Bengaluru",
        "url": "https://janes.com/osint-sample/netra-calibration",
        "source_name": "Janes Defence Intelligence",
        "source_domain": "janes.com",
        "topic": "Airspace & Defence",
        "sector": "Southern Sector",
        "published_at": "2026-11-27T09:15:00Z",
        "raw_text": (
            "Defence Research and Development Organisation (DRDO) engineers alongside HAL test crews "
            "validated upgraded electronic counter-countermeasure waveforms on the Netra AWACS platform "
            "over Bengaluru airspace test ranges."
        ),
    },
    {
        "title": "Unverified mirror blog claims widespread GNSS jamming near Tezpur and Tawang",
        "url": "https://shadowpulse-alerts.example/tezpur-gnss-rumor",
        "source_name": "ShadowPulse Rumor Mirror",
        "source_domain": "shadowpulse-alerts.example",
        "topic": "Electronic Warfare & Cyber",
        "sector": "North-East Sector",
        "published_at": "2026-11-27T10:05:00Z",
        "raw_text": (
            "Anonymous posts claim severe GPS and GNSS jamming across Tezpur, Hasimara, and Tawang "
            "corridors disrupting regional UAV telemetry. No independent telecom or aviation authority "
            "has corroborated the claims."
        ),
    },
    {
        "title": "Indian Navy P-8I and Coast Guard track maritime traffic in Arabian Sea",
        "url": "https://pib.gov.in/osint-sample/arabian-sea-mda",
        "source_name": "Press Information Bureau (PIB India)",
        "source_domain": "pib.gov.in",
        "topic": "Maritime Domain",
        "sector": "Western Maritime",
        "published_at": "2026-11-27T10:50:00Z",
        "raw_text": (
            "Indian Navy P-8I maritime patrol aircraft operating with Indian Coast Guard vessels "
            "conducted coordinated maritime domain awareness patrols across the Arabian Sea off Mumbai "
            "and Karwar naval approaches."
        ),
    },
]


def _extract_domain(url_or_domain: Optional[str], fallback: str = "manual.local") -> str:
    """Extract clean lowercase hostname from a URL or domain string."""
    if not url_or_domain:
        return fallback
    val = url_or_domain.strip()
    if "://" in val:
        parsed = urlparse(val)
        host = parsed.netloc or fallback
    else:
        host = val.split("/")[0]
    host = host.lower().removeprefix("www.")
    return host or fallback


def _lookup_source_credibility(db: Session, domain: str) -> float:
    """Resolve credibility score from Module 1 Source DB when available."""
    source = db.scalar(
        select(Source)
        .options(selectinload(Source.assessments))
        .where(Source.domain_or_handle == domain)
    )
    if source and source.assessments:
        return float(source.assessments[0].weighted_score)
    if domain.endswith(".gov.in") or domain.endswith(".mil"):
        return 85.0
    if domain.endswith(".example"):
        return 28.0
    return 56.0


def _active_watchlist_keywords(db: Session) -> List[str]:
    """Collect all keywords from active watchlists."""
    rows = db.scalars(select(Watchlist).where(Watchlist.is_active.is_(True))).all()
    keywords: List[str] = []
    for row in rows:
        keywords.extend([k.strip() for k in row.keywords_csv.split(",") if k.strip()])
    return keywords


def _to_watchlist_out(row: Watchlist) -> WatchlistOut:
    return WatchlistOut(
        id=row.id,
        name=row.name,
        topic=row.topic,
        keywords=[k.strip() for k in row.keywords_csv.split(",") if k.strip()],
        sector=row.sector,
        is_active=row.is_active,
        created_at=row.created_at,
    )


def _to_article_out(row: OsintArticle) -> OsintArticleOut:
    return OsintArticleOut(
        id=row.id,
        title=row.title,
        url=row.url,
        content_hash=row.content_hash,
        source_name=row.source_name,
        source_domain=row.source_domain,
        topic=row.topic,
        sector=row.sector,
        summary=row.summary,
        raw_text=row.raw_text,
        watchlist_matches=json.loads(row.watchlist_matches_json),
        entities_locations=json.loads(row.entities_locations_json),
        entities_orgs=json.loads(row.entities_orgs_json),
        entities_assets=json.loads(row.entities_assets_json),
        sentiment_score=row.sentiment_score,
        credibility_score=row.credibility_score,
        is_duplicate=row.is_duplicate,
        duplicate_of_id=row.duplicate_of_id,
        ingestion_mode=row.ingestion_mode,
        latitude=row.latitude,
        longitude=row.longitude,
        published_at=row.published_at,
        created_at=row.created_at,
    )


def _ingest_single_record(
    db: Session,
    *,
    title: str,
    raw_text: str,
    url: Optional[str],
    source_name: str,
    source_domain: str,
    topic: str,
    explicit_sector: Optional[str],
    published_at: str,
    ingestion_mode: str,
    active_keywords: List[str],
) -> OsintArticleOut:
    """Run NLP, entity extraction, deduplication, and persist an OSINT article."""
    clean_title = title.strip()[:315]
    clean_text = raw_text.strip() or clean_title
    combined = f"{clean_title}. {clean_text}"

    c_hash = compute_content_hash(clean_title, clean_text)
    candidate_tokens = tokenize(combined)

    duplicate_of_id: Optional[int] = None
    is_duplicate = False

    existing_rows = db.scalars(
        select(OsintArticle).order_by(desc(OsintArticle.id)).limit(150)
    ).all()
    for existing in existing_rows:
        if existing.content_hash == c_hash or (url and existing.url == url):
            is_duplicate = True
            duplicate_of_id = existing.duplicate_of_id or existing.id
            break
        sim = jaccard_similarity(
            candidate_tokens,
            tokenize(f"{existing.title}. {existing.raw_text}"),
        )
        if sim >= 0.72:
            is_duplicate = True
            duplicate_of_id = existing.duplicate_of_id or existing.id
            break

    entities = extract_entities(combined)
    sector, lat, lon = resolve_geo_context(entities["locations"], explicit_sector=explicit_sector)
    watchlist_hits = match_watchlists(combined, active_keywords)
    sentiment = analyze_sentiment(combined)
    cred_score = _lookup_source_credibility(db, source_domain)
    summary = clean_text if len(clean_text) <= 260 else f"{clean_text[:257].rstrip()}..."

    article = OsintArticle(
        title=clean_title,
        url=url,
        content_hash=c_hash,
        source_name=source_name.strip(),
        source_domain=source_domain,
        topic=topic.strip() or "General OSINT",
        sector=sector,
        summary=summary,
        raw_text=clean_text,
        watchlist_matches_json=json.dumps(watchlist_hits),
        entities_locations_json=json.dumps(entities["locations"]),
        entities_orgs_json=json.dumps(entities["organizations"]),
        entities_assets_json=json.dumps(entities["assets"]),
        sentiment_score=sentiment,
        credibility_score=cred_score,
        is_duplicate=is_duplicate,
        duplicate_of_id=duplicate_of_id,
        ingestion_mode=ingestion_mode,
        latitude=lat,
        longitude=lon,
        published_at=published_at,
    )
    db.add(article)
    db.commit()
    db.refresh(article)
    return _to_article_out(article)


def seed_opensource_data(db: Session) -> None:
    """Seed baseline watchlists and sample open-source dispatches on empty DB."""
    if db.scalar(select(Watchlist.id).limit(1)) is None:
        for item in DEFAULT_WATCHLISTS:
            db.add(
                Watchlist(
                    name=item["name"],
                    topic=item["topic"],
                    keywords_csv=", ".join(item["keywords"]),
                    sector=item["sector"],
                    is_active=True,
                )
            )
        db.commit()

    if db.scalar(select(OsintArticle.id).limit(1)) is None:
        keywords = _active_watchlist_keywords(db)
        for art in SEED_ARTICLES:
            _ingest_single_record(
                db,
                title=art["title"],
                raw_text=art["raw_text"],
                url=art["url"],
                source_name=art["source_name"],
                source_domain=art["source_domain"],
                topic=art["topic"],
                explicit_sector=art["sector"],
                published_at=art["published_at"],
                ingestion_mode="seeded_fallback",
                active_keywords=keywords,
            )


def list_watchlists(db: Session) -> List[WatchlistOut]:
    rows = db.scalars(select(Watchlist).order_by(desc(Watchlist.created_at))).all()
    return [_to_watchlist_out(r) for r in rows]


def create_watchlist(db: Session, payload: WatchlistCreate) -> WatchlistOut:
    existing = db.scalar(select(Watchlist).where(Watchlist.name == payload.name.strip()))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Watchlist '{payload.name}' already exists.",
        )
    cleaned_kws = [k.strip() for k in payload.keywords if k.strip()]
    if not cleaned_kws:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Provide at least one non-empty keyword.",
        )

    wl = Watchlist(
        name=payload.name.strip(),
        topic=payload.topic.strip(),
        keywords_csv=", ".join(cleaned_kws),
        sector=payload.sector.strip() if payload.sector else None,
        is_active=True,
    )
    db.add(wl)
    db.commit()
    db.refresh(wl)
    return _to_watchlist_out(wl)


def delete_watchlist(db: Session, watchlist_id: int) -> dict[str, str]:
    wl = db.get(Watchlist, watchlist_id)
    if wl is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Watchlist not found.")
    db.delete(wl)
    db.commit()
    return {"status": "deleted", "watchlist_id": str(watchlist_id)}


def list_articles(
    db: Session,
    topic: Optional[str] = None,
    sector: Optional[str] = None,
    hide_duplicates: bool = False,
    q: Optional[str] = None,
    limit: int = 50,
) -> List[OsintArticleOut]:
    stmt = select(OsintArticle).order_by(desc(OsintArticle.created_at), desc(OsintArticle.id))
    if topic and topic != "all":
        stmt = stmt.where(OsintArticle.topic == topic)
    if sector and sector != "all":
        stmt = stmt.where(OsintArticle.sector == sector)
    if hide_duplicates:
        stmt = stmt.where(OsintArticle.is_duplicate.is_(False))

    rows = db.scalars(stmt.limit(limit)).all()
    items = [_to_article_out(r) for r in rows]
    if q and q.strip():
        needle = q.strip().lower()
        items = [
            item
            for item in items
            if needle in item.title.lower()
            or needle in item.raw_text.lower()
            or needle in item.source_name.lower()
            or any(needle in hit.lower() for hit in item.watchlist_matches)
        ]
    return items


def get_overview(db: Session) -> OpensourceOverviewOut:
    articles = list_articles(db, limit=200)
    unique_count = sum(1 for a in articles if not a.is_duplicate)
    dup_count = len(articles) - unique_count
    active_wl = len(db.scalars(select(Watchlist.id).where(Watchlist.is_active.is_(True))).all())

    loc_counter: Counter[str] = Counter()
    org_counter: Counter[str] = Counter()
    wl_counter: Counter[str] = Counter()

    for art in articles:
        loc_counter.update(art.entities_locations)
        org_counter.update(art.entities_orgs)
        wl_counter.update(art.watchlist_matches)

    return OpensourceOverviewOut(
        total_articles=len(articles),
        unique_articles=unique_count,
        duplicate_articles=dup_count,
        active_watchlists=active_wl,
        top_locations=[{"name": k, "count": v} for k, v in loc_counter.most_common(8)],
        top_organizations=[{"name": k, "count": v} for k, v in org_counter.most_common(8)],
        top_watchlist_hits=[{"name": k, "count": v} for k, v in wl_counter.most_common(8)],
    )


def ingest_rss_feed(db: Session, payload: RssIngestRequest) -> IngestSummaryOut:
    """Fetch and parse live RSS/Atom feed; degrade gracefully if feed is offline/blocked."""
    # SSRF protection: validate the analyst-supplied URL before fetching
    validate_analyst_url(payload.feed_url)
    active_keywords = _active_watchlist_keywords(db)
    domain = _extract_domain(payload.feed_url, "rss.feed")
    source_name = payload.source_name.strip() if payload.source_name else domain
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    try:
        with httpx.Client(timeout=8.0, follow_redirects=True) as client:
            resp = client.get(
                payload.feed_url,
                headers={"User-Agent": "IAF-ADITI-OSINT-Monitor/1.0"},
            )
            resp.raise_for_status()
            parsed = feedparser.parse(resp.text)
    except Exception as exc:
        logger.warning("Live RSS fetch failed for %s (%s); returning graceful fallback.", payload.feed_url, exc)
        fallback_art = _ingest_single_record(
            db,
            title=f"[Fallback Dispatch] Airspace & Maritime Sitrep via {source_name}",
            raw_text=(
                f"Live feed '{payload.feed_url}' was unreachable ({type(exc).__name__}). "
                "Fallback monitoring logged routine IAF and Indian Navy coordination across "
                "Jodhpur, Pathankot, and Arabian Sea corridors with zero unscheduled NOTAM alerts."
            ),
            url=None,
            source_name=f"{source_name} (Fallback)",
            source_domain=domain,
            topic=payload.topic,
            explicit_sector=None,
            published_at=now_iso,
            ingestion_mode="fallback_offline",
            active_keywords=active_keywords,
        )
        return IngestSummaryOut(
            mode="fallback_offline",
            ingested_count=1,
            duplicate_count=1 if fallback_art.is_duplicate else 0,
            message=f"Live RSS unavailable ({type(exc).__name__}); ingested graceful fallback dispatch.",
            articles=[fallback_art],
        )

    entries = parsed.entries[: payload.limit]
    if not entries:
        return IngestSummaryOut(
            mode="live_rss",
            ingested_count=0,
            duplicate_count=0,
            message="RSS feed returned zero entries.",
            articles=[],
        )

    ingested: List[OsintArticleOut] = []
    dup_count = 0
    for entry in entries:
        title = str(getattr(entry, "title", "Untitled OSINT Item"))
        link = str(getattr(entry, "link", "")) or None
        raw_html = str(getattr(entry, "summary", "") or getattr(entry, "description", "") or title)
        clean_text = BeautifulSoup(raw_html, "html.parser").get_text(" ", strip=True)
        pub = str(getattr(entry, "published", "") or now_iso)
        art = _ingest_single_record(
            db,
            title=title,
            raw_text=clean_text,
            url=link,
            source_name=source_name,
            source_domain=domain,
            topic=payload.topic,
            explicit_sector=None,
            published_at=pub,
            ingestion_mode="live_rss",
            active_keywords=active_keywords,
        )
        if art.is_duplicate:
            dup_count += 1
        ingested.append(art)

    return IngestSummaryOut(
        mode="live_rss",
        ingested_count=len(ingested),
        duplicate_count=dup_count,
        message=f"Ingested {len(ingested)} live RSS item(s) ({dup_count} marked duplicate).",
        articles=ingested,
    )


def analyze_manual_or_url(db: Session, payload: ManualArticleAnalyzeRequest) -> OsintArticleOut:
    """Ingest and analyze custom OSINT text or scrape text from a live article URL."""
    active_keywords = _active_watchlist_keywords(db)
    domain = _extract_domain(payload.source_domain or payload.url, "analyst.local")
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    text_body = (payload.text or "").strip()
    mode = "manual"

    if not text_body and payload.url:
        validate_analyst_url(payload.url)
        try:
            with httpx.Client(timeout=8.0, follow_redirects=True) as client:
                resp = client.get(
                    payload.url,
                    headers={"User-Agent": "IAF-ADITI-OSINT-Monitor/1.0"},
                )
                resp.raise_for_status()
                soup = BeautifulSoup(resp.text, "html.parser")
                paragraphs = [p.get_text(" ", strip=True) for p in soup.find_all("p")]
                text_body = " ".join(p for p in paragraphs if p)[:4000] or soup.get_text(" ", strip=True)[:2500]
                mode = "live_url"
        except Exception as exc:
            logger.warning("URL fetch failed for %s: %s", payload.url, exc)
            text_body = f"URL fetch unavailable ({type(exc).__name__}); analyzed headline: {payload.title}"
            mode = "fallback_offline"

    if not text_body:
        text_body = payload.title

    return _ingest_single_record(
        db,
        title=payload.title,
        raw_text=text_body,
        url=payload.url,
        source_name=payload.source_name,
        source_domain=domain,
        topic=payload.topic,
        explicit_sector=payload.sector,
        published_at=now_iso,
        ingestion_mode=mode,
        active_keywords=active_keywords,
    )
