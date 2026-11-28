"""FastAPI entry point with lifespan DB initialization, CORS, global error handling, and all 5 module routers."""

from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.database import SessionLocal, check_db_connection, init_db
from app.core.logging import setup_logging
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


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize database schema and seed baseline data across modules on startup."""
    logger.info("Initializing database tables and baseline OSINT data...")
    init_db()
    with SessionLocal() as db:
        seed_initial_data(db)
        seed_opensource_data(db)
        seed_media_data(db)
        seed_intel_gis_data(db)
    yield
    logger.info("Shutting down %s", settings.app_name)


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="IAF ADITI 4.0 PS-18: AI-Based OSINT Analysis & Monitoring System",
    lifespan=lifespan,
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
    logger.exception("Unhandled error on %s %s: %s", request.method, request.url.path, exc)
    return JSONResponse(
        status_code=500,
        content={"status": "error", "detail": "Internal server error"},
    )


@app.get("/health", tags=["System"])
async def health_check() -> dict[str, str]:
    """Verify API availability, database connectivity, and runtime metadata."""
    try:
        db_ok = check_db_connection()
        return {
            "status": "ok",
            "service": settings.app_name,
            "environment": settings.app_env,
            "database": "connected" if db_ok else "unavailable",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    except Exception as exc:
        logger.exception("Health check failed: %s", exc)
        return {
            "status": "degraded",
            "service": settings.app_name,
            "database": "error",
        }


app.include_router(m1_credibility_router)
app.include_router(m2_opensource_router)
app.include_router(m3_social_router)
app.include_router(m4_media_router)
app.include_router(m5_intel_gis_router)
