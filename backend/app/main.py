"""FastAPI entry point — MONK EYE OSINT Platform.

Mounts all 5 module routers, the n8n assistant proxy, initializes DB on startup,
configures CORS, and provides health/readiness endpoints.
"""
from __future__ import annotations

import os
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.database import SessionLocal, check_db_connection, init_db
from app.core.logging import setup_logging
from app.modules.assistant.router import router as assistant_router
from app.modules.m1_credibility import router as m1_credibility_router
from app.modules.m1_credibility.service import seed_initial_data
from app.modules.m2_opensource import router as m2_opensource_router
from app.modules.m2_opensource.service import seed_opensource_data
from app.modules.m3_social import router as m3_social_router
from app.modules.m4_media import router as m4_media_router
from app.modules.m4_media.service import seed_media_data
from app.modules.m5_intel_gis import router as m5_intel_gis_router
from app.modules.m5_intel_gis.service import seed_intel_gis_data

settings = get_settings()
logger = setup_logging(settings.log_level)


def _ensure_db_directory() -> None:
    """Create the SQLite parent directory if it does not exist (for Docker volumes)."""
    url = settings.database_url
    if url.startswith("sqlite:///") and not url.startswith("sqlite:///:memory:"):
        # Strip the sqlite:/// prefix to get the file path
        db_path = url[len("sqlite:///"):]
        db_dir = os.path.dirname(os.path.abspath(db_path))
        if db_dir:
            Path(db_dir).mkdir(parents=True, exist_ok=True)


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize database schema and seed baseline data across modules on startup."""
    _ensure_db_directory()
    logger.info("Starting MONK EYE — env=%s port=%s", settings.app_env, settings.effective_port)
    init_db()
    if settings.seed_demo_data:
        with SessionLocal() as db:
            seed_initial_data(db)
            seed_opensource_data(db)
            seed_media_data(db)
            seed_intel_gis_data(db)
        logger.info("Demo seed data loaded (SEED_DEMO_DATA=true)")
    else:
        logger.info("Demo seeding skipped (SEED_DEMO_DATA=false)")
    yield
    logger.info("Shutting down %s", settings.app_name)


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="IAF ADITI 4.0 PS-18: AI-Based OSINT Analysis & Monitoring System — MONK EYE",
    lifespan=lifespan,
    # Disable interactive docs in production
    docs_url="/docs" if settings.app_env != "production" else None,
    redoc_url="/redoc" if settings.app_env != "production" else None,
    openapi_url="/openapi.json" if settings.app_env != "production" else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Catch unhandled exceptions and return a clean JSON error response."""
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"status": "error", "detail": "Internal server error"},
    )


@app.get("/health", tags=["System"])
async def health_check() -> dict:
    """Liveness probe — returns ok/degraded with database and optional integration status."""
    try:
        db_ok = check_db_connection()
        return {
            "status": "ok" if db_ok else "degraded",
            "service": settings.app_name,
            "environment": settings.app_env,
            "database": "connected" if db_ok else "unavailable",
            "assistant": "configured" if settings.n8n_configured else "not_configured",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    except Exception as exc:
        logger.exception("Health check failed: %s", type(exc).__name__)
        return {
            "status": "degraded",
            "service": settings.app_name,
            "database": "error",
        }


@app.get("/ready", tags=["System"])
async def readiness_check() -> dict:
    """Readiness probe — only returns 200 if database is reachable."""
    db_ok = check_db_connection()
    if not db_ok:
        return JSONResponse(
            status_code=503,
            content={"status": "not_ready", "database": "unavailable"},
        )
    return {"status": "ready", "database": "connected"}


# Register module routers
app.include_router(m1_credibility_router)
app.include_router(m2_opensource_router)
app.include_router(m3_social_router)
app.include_router(m4_media_router)
app.include_router(m5_intel_gis_router)
app.include_router(assistant_router)
