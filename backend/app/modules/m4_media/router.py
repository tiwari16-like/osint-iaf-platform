"""FastAPI router for Module 4: Image & Video Forensics."""

from typing import List

from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.m4_media import service
from app.schemas.media import MediaAnalysisOut, MediaUrlAnalyzeRequest

router = APIRouter(prefix="/api/v1/media", tags=["Module 4: Media Forensics"])


@router.get("/analyses", response_model=List[MediaAnalysisOut])
def get_media_analyses(
    limit: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
) -> List[MediaAnalysisOut]:
    """List recent media forensic analyses and recycled-media pHash registry."""
    return service.list_media_analyses(db, limit=limit)


@router.post(
    "/analyze-upload",
    response_model=MediaAnalysisOut,
    status_code=status.HTTP_201_CREATED,
)
async def analyze_upload(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> MediaAnalysisOut:
    """Upload an image or video for EXIF, pHash, ELA, and manipulation risk scoring."""
    raw_bytes = await file.read()
    filename = file.filename or "uploaded_media.bin"
    return service.analyze_uploaded_media(
        db,
        raw_bytes=raw_bytes,
        filename=filename,
        content_type=file.content_type,
    )


@router.post(
    "/analyze-url",
    response_model=MediaAnalysisOut,
    status_code=status.HTTP_201_CREATED,
)
def analyze_url(
    payload: MediaUrlAnalyzeRequest,
    db: Session = Depends(get_db),
) -> MediaAnalysisOut:
    """Fetch media from URL and run EXIF, pHash, ELA, and manipulation forensics."""
    return service.analyze_media_from_url(db, payload)
