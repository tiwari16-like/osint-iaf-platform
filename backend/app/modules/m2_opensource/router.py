"""FastAPI router for Module 2: Open-Source Content Analysis & Watchlists."""

from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.m2_opensource import service
from app.schemas.opensource import (
    IngestSummaryOut,
    ManualArticleAnalyzeRequest,
    OpensourceOverviewOut,
    OsintArticleOut,
    RssIngestRequest,
    WatchlistCreate,
    WatchlistOut,
)

router = APIRouter(prefix="/api/v1/opensource", tags=["Module 2: Open-Source OSINT"])


@router.get("/overview", response_model=OpensourceOverviewOut)
def get_opensource_overview(db: Session = Depends(get_db)) -> OpensourceOverviewOut:
    """Return Module 2 summary KPIs, extracted entities, and watchlist hits."""
    return service.get_overview(db)


@router.get("/articles", response_model=List[OsintArticleOut])
def get_articles(
    topic: Optional[str] = Query(default=None),
    sector: Optional[str] = Query(default=None),
    hide_duplicates: bool = Query(default=False),
    q: Optional[str] = Query(default=None, max_length=120),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
) -> List[OsintArticleOut]:
    """List ingested open-source intelligence articles with entity & dedup filtering."""
    return service.list_articles(
        db,
        topic=topic,
        sector=sector,
        hide_duplicates=hide_duplicates,
        q=q,
        limit=limit,
    )


@router.post("/ingest/rss", response_model=IngestSummaryOut)
def ingest_rss(
    payload: RssIngestRequest,
    db: Session = Depends(get_db),
) -> IngestSummaryOut:
    """Ingest articles from an RSS/Atom feed URL with graceful offline fallback."""
    return service.ingest_rss_feed(db, payload)


@router.post(
    "/articles/analyze",
    response_model=OsintArticleOut,
    status_code=status.HTTP_201_CREATED,
)
def analyze_article(
    payload: ManualArticleAnalyzeRequest,
    db: Session = Depends(get_db),
) -> OsintArticleOut:
    """Ingest and run NER/watchlist/dedup analysis on custom text or a live article URL."""
    return service.analyze_manual_or_url(db, payload)


@router.get("/watchlists", response_model=List[WatchlistOut])
def get_watchlists(db: Session = Depends(get_db)) -> List[WatchlistOut]:
    """List configured OSINT keyword/topic watchlists."""
    return service.list_watchlists(db)


@router.post("/watchlists", response_model=WatchlistOut, status_code=status.HTTP_201_CREATED)
def add_watchlist(
    payload: WatchlistCreate,
    db: Session = Depends(get_db),
) -> WatchlistOut:
    """Create a new keyword/topic watchlist."""
    return service.create_watchlist(db, payload)


@router.delete("/watchlists/{watchlist_id}")
def remove_watchlist(
    watchlist_id: int,
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Delete a watchlist by ID."""
    return service.delete_watchlist(db, watchlist_id)
