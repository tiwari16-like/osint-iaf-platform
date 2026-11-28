"""Forensic analysis primitives: EXIF/GPS extraction, 64-bit DCT pHash, ELA, and video probe."""

from __future__ import annotations

import hashlib
from io import BytesIO
import logging
import os
import tempfile
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
from PIL import ExifTags, Image, ImageChops

try:
    import cv2  # type: ignore

    _HAS_CV2 = True
except Exception:  # pragma: no cover
    _HAS_CV2 = False

logger = logging.getLogger("osint_platform.m4_media")

EDITING_SOFTWARE_MARKERS = (
    "photoshop",
    "gimp",
    "lightroom",
    "affinity",
    "canva",
    "midjourney",
    "stable diffusion",
    "dall-e",
    "comfyui",
    "premiere",
    "after effects",
    "ffmpeg",
    "deepfacelab",
)

VIDEO_EXTENSIONS = {".mp4", ".avi", ".mov", ".mkv", ".webm"}


def _dct_matrix(n: int = 32) -> np.ndarray:
    """Build an orthonormal 1D DCT-II transformation matrix of size n x n."""
    k = np.arange(n)[:, None]
    i = np.arange(n)[None, :]
    mat = np.cos(np.pi * (2 * i + 1) * k / (2 * n))
    mat[0, :] *= np.sqrt(1.0 / n)
    mat[1:, :] *= np.sqrt(2.0 / n)
    return mat


_DCT_32 = _dct_matrix(32)


def compute_phash_from_pil(image: Image.Image) -> str:
    """Compute a 64-bit DCT perceptual hash (pHash) encoded as 16-char hex."""
    gray = image.convert("L").resize((32, 32), Image.Resampling.LANCZOS)
    pixels = np.asarray(gray, dtype=np.float64)
    dct = _DCT_32 @ pixels @ _DCT_32.T
    # Use top-left 8x8 low-frequency block excluding DC (0,0)
    low_freq = dct[:8, :8].flatten()
    median_val = float(np.median(low_freq[1:]))
    bits = (low_freq > median_val).astype(np.uint8)
    bit_str = "".join("1" if b else "0" for b in bits)
    return f"{int(bit_str, 2):016x}"


def hamming_distance_hex(hex_a: str, hex_b: str) -> int:
    """Compute Hamming distance between two 64-bit hex perceptual hashes."""
    if not hex_a or not hex_b:
        return 64
    try:
        xor_val = int(hex_a, 16) ^ int(hex_b, 16)
        return xor_val.bit_count()
    except ValueError:
        return 64


def _rational_to_float(value: Any) -> Optional[float]:
    """Convert PIL IFDRational or (num, den) tuple into float safely."""
    try:
        if isinstance(value, tuple) and len(value) == 2:
            num, den = value
            return float(num) / float(den) if float(den) != 0 else None
        return float(value)
    except Exception:
        return None


def _dms_to_decimal(dms: Any, ref: Any) -> Optional[float]:
    """Convert EXIF GPS DMS tuple + N/S/E/W reference to signed decimal degrees."""
    try:
        if not dms or len(dms) != 3:
            return None
        d = _rational_to_float(dms[0])
        m = _rational_to_float(dms[1])
        s = _rational_to_float(dms[2])
        if d is None or m is None or s is None:
            return None
        decimal = d + (m / 60.0) + (s / 3600.0)
        ref_str = str(ref).upper()
        if ref_str in ("S", "W"):
            decimal = -decimal
        return round(decimal, 6)
    except Exception:
        return None


def extract_exif_and_gps(image: Image.Image) -> Tuple[Dict[str, Any], Optional[float], Optional[float]]:
    """Extract readable EXIF metadata tags and decimal GPS coordinates if embedded."""
    metadata: Dict[str, Any] = {}
    gps_lat: Optional[float] = None
    gps_lon: Optional[float] = None

    try:
        exif = image.getexif()
        if not exif:
            return metadata, None, None

        for tag_id, value in exif.items():
            tag_name = str(ExifTags.TAGS.get(tag_id, tag_id))
            if tag_name == "GPSInfo":
                continue
            if isinstance(value, bytes):
                try:
                    decoded = value.decode("utf-8", errors="ignore").strip("\x00 ")
                    if decoded:
                        metadata[tag_name] = decoded[:120]
                except Exception:
                    continue
            else:
                metadata[tag_name] = str(value)[:120]

        # Extract GPS IFD (0x8825) cleanly in Pillow >= 10
        gps_ifd = exif.get_ifd(0x8825) if hasattr(exif, "get_ifd") else {}
        if gps_ifd:
            gps_parsed: Dict[str, Any] = {}
            for g_id, g_val in gps_ifd.items():
                g_name = str(ExifTags.GPSTAGS.get(g_id, g_id))
                gps_parsed[g_name] = g_val

            gps_lat = _dms_to_decimal(
                gps_parsed.get("GPSLatitude"),
                gps_parsed.get("GPSLatitudeRef", "N"),
            )
            gps_lon = _dms_to_decimal(
                gps_parsed.get("GPSLongitude"),
                gps_parsed.get("GPSLongitudeRef", "E"),
            )
            if gps_lat is not None and gps_lon is not None:
                metadata["GPSCoordinates"] = f"{gps_lat}, {gps_lon}"
    except Exception as exc:
        logger.debug("EXIF extraction partial error: %s", exc)

    return metadata, gps_lat, gps_lon


def compute_ela_score(image: Image.Image, quality: int = 90) -> float:
    """Compute Error Level Analysis (ELA) recompression anomaly score (0-100)."""
    rgb = image.convert("RGB")
    # Cap inspection size for consistent latency
    if max(rgb.size) > 1024:
        rgb.thumbnail((1024, 1024), Image.Resampling.LANCZOS)

    buffer = BytesIO()
    rgb.save(buffer, format="JPEG", quality=quality)
    buffer.seek(0)
    recompressed = Image.open(buffer).convert("RGB")

    diff = ImageChops.difference(rgb, recompressed)
    arr = np.asarray(diff, dtype=np.float32)
    mean_diff = float(np.mean(arr))
    p99_diff = float(np.percentile(arr, 99))
    std_diff = float(np.std(arr))

    # High variance / localized high 99th percentile residual relative to mean suggests splicing
    localized_ratio = (p99_diff - mean_diff) / max(1.0, mean_diff + 2.0)
    raw_score = (mean_diff * 2.1) + (std_diff * 1.4) + (localized_ratio * 6.5)
    return round(max(2.0, min(98.0, raw_score)), 1)


def analyze_image_bytes(raw_bytes: bytes, filename: str) -> Dict[str, Any]:
    """Run full forensic suite on raw image bytes."""
    sha256 = hashlib.sha256(raw_bytes).hexdigest()
    image = Image.open(BytesIO(raw_bytes))
    image.load()

    width, height = image.size
    fmt = (image.format or "IMAGE").upper()
    phash_hex = compute_phash_from_pil(image)
    exif_meta, gps_lat, gps_lon = extract_exif_and_gps(image)
    ela_score = compute_ela_score(image)

    flags: List[str] = []
    risk = 12.0

    if not exif_meta:
        flags.append("EXIF_STRIPPED_OR_ABSENT")
        risk += 24.0
    elif "DateTimeOriginal" not in exif_meta and "DateTime" not in exif_meta:
        flags.append("MISSING_CAPTURE_TIMESTAMP")
        risk += 10.0

    software = str(exif_meta.get("Software", "")).lower()
    if software and any(marker in software for marker in EDITING_SOFTWARE_MARKERS):
        flags.append(f"EDITING_SOFTWARE_TAG:{exif_meta.get('Software')}")
        risk += 28.0

    if ela_score >= 60.0:
        flags.append("HIGH_ELA_RECOMPRESSION_VARIANCE")
        risk += 28.0
    elif ela_score >= 38.0:
        flags.append("MODERATE_ELA_ANOMALY")
        risk += 15.0

    if width < 320 or height < 240:
        flags.append("LOW_RESOLUTION_REPOST")
        risk += 8.0

    risk = round(max(4.0, min(99.0, risk)), 1)

    return {
        "media_type": "image",
        "sha256_hash": sha256,
        "phash_hex": phash_hex,
        "width": width,
        "height": height,
        "format_name": fmt,
        "file_size_bytes": len(raw_bytes),
        "exif_metadata": exif_meta,
        "gps_latitude": gps_lat,
        "gps_longitude": gps_lon,
        "ela_score": ela_score,
        "base_risk_score": risk,
        "anomaly_flags": flags,
    }


def analyze_video_bytes(raw_bytes: bytes, filename: str) -> Dict[str, Any]:
    """Run forensic inspection on video bytes using OpenCV with safe fallback."""
    sha256 = hashlib.sha256(raw_bytes).hexdigest()
    ext = os.path.splitext(filename)[1].lower() or ".mp4"
    flags: List[str] = ["VIDEO_CONTAINER_METADATA_ONLY"]
    meta: Dict[str, Any] = {"Container": ext.lstrip(".").upper(), "Bytes": len(raw_bytes)}
    width, height = 0, 0
    phash_hex = sha256[:16]
    ela_score = 24.0
    risk = 28.0

    if not _HAS_CV2:
        flags.append("OPENCV_UNAVAILABLE_FALLBACK")
        return {
            "media_type": "video",
            "sha256_hash": sha256,
            "phash_hex": phash_hex,
            "width": width,
            "height": height,
            "format_name": ext.lstrip(".").upper(),
            "file_size_bytes": len(raw_bytes),
            "exif_metadata": meta,
            "gps_latitude": None,
            "gps_longitude": None,
            "ela_score": ela_score,
            "base_risk_score": risk,
            "anomaly_flags": flags,
        }

    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
            tmp.write(raw_bytes)
            tmp_path = tmp.name

        cap = cv2.VideoCapture(tmp_path)
        if cap.isOpened():
            frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
            fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
            width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
            height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
            meta["FrameCount"] = frame_count
            meta["FPS"] = round(fps, 2)
            meta["DurationSec"] = round(frame_count / fps, 2) if fps > 0 else 0.0

            sample_indices = [0, max(0, frame_count // 2), max(0, frame_count - 1)]
            laplacian_vars: List[float] = []
            mid_pil: Optional[Image.Image] = None

            for idx in dict.fromkeys(sample_indices):
                cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
                ok, frame = cap.read()
                if not ok or frame is None:
                    continue
                gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
                laplacian_vars.append(float(cv2.Laplacian(gray, cv2.CV_64F).var()))
                if idx == sample_indices[1] or mid_pil is None:
                    rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                    mid_pil = Image.fromarray(rgb_frame)

            cap.release()
            if mid_pil is not None:
                phash_hex = compute_phash_from_pil(mid_pil)
                ela_score = compute_ela_score(mid_pil)
                flags = []
            if len(laplacian_vars) >= 2:
                spread = max(laplacian_vars) - min(laplacian_vars)
                meta["SharpnessSpread"] = round(spread, 1)
                if spread > 350.0:
                    flags.append("TEMPORAL_SHARPNESS_JITTER")
                    risk += 22.0
            if ela_score >= 52.0:
                flags.append("KEYFRAME_ELA_ANOMALY")
                risk += 20.0
        else:
            flags.append("VIDEO_DECODE_FAILED")
            risk += 18.0
    except Exception as exc:
        logger.warning("Video forensic decode failed: %s", exc)
        flags.append("VIDEO_PROBE_ERROR")
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass

    return {
        "media_type": "video",
        "sha256_hash": sha256,
        "phash_hex": phash_hex,
        "width": width,
        "height": height,
        "format_name": ext.lstrip(".").upper(),
        "file_size_bytes": len(raw_bytes),
        "exif_metadata": meta,
        "gps_latitude": None,
        "gps_longitude": None,
        "ela_score": ela_score,
        "base_risk_score": round(max(8.0, min(98.0, risk)), 1),
        "anomaly_flags": flags,
    }


def classify_risk_tier(score: float) -> str:
    """Map manipulation risk score (0-100) to discrete risk tier."""
    if score >= 75.0:
        return "CRITICAL"
    if score >= 50.0:
        return "HIGH"
    if score >= 28.0:
        return "MEDIUM"
    return "LOW"
