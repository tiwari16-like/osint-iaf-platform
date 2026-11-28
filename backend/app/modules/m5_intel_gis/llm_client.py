"""Local Ollama HTTP client with graceful deterministic fallback."""

from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional, Tuple

import httpx

from app.core.config import get_settings

logger = logging.getLogger("osint_platform.m5_intel_gis")


def check_ollama_status() -> Dict[str, Any]:
    """Probe local Ollama HTTP endpoint without raising errors if offline."""
    settings = get_settings()
    base = settings.ollama_base_url.replace("localhost", "127.0.0.1").rstrip("/")
    try:
        with httpx.Client(timeout=httpx.Timeout(1.5, connect=0.8)) as client:
            resp = client.get(f"{base}/api/tags")
            resp.raise_for_status()
            data = resp.json()
            models = [str(m.get("name", "")) for m in data.get("models", []) if m.get("name")]
            return {
                "online": True,
                "base_url": base,
                "configured_model": settings.ollama_model,
                "available_models": models,
                "mode_label": f"Ollama Local ({models[0] if models else settings.ollama_model})",
            }
    except Exception as exc:
        logger.debug("Ollama offline at %s: %s", base, exc)
        return {
            "online": False,
            "base_url": base,
            "configured_model": settings.ollama_model,
            "available_models": [],
            "mode_label": "Deterministic Fallback Engine (Ollama Offline)",
        }


def generate_via_ollama(prompt: str, model_override: Optional[str] = None) -> Tuple[Optional[str], str]:
    """Attempt completion via local Ollama /api/generate; return (text_or_None, model_used)."""
    settings = get_settings()
    base = settings.ollama_base_url.replace("localhost", "127.0.0.1").rstrip("/")
    model = (model_override or settings.ollama_model).strip()

    try:
        with httpx.Client(timeout=httpx.Timeout(25.0, connect=1.0)) as client:
            resp = client.post(
                f"{base}/api/generate",
                json={
                    "model": model,
                    "prompt": prompt,
                    "stream": False,
                    "options": {"temperature": 0.2, "num_predict": 700},
                },
            )
            resp.raise_for_status()
            body = resp.json()
            text = str(body.get("response", "")).strip()
            if text:
                return text, model
    except Exception as exc:
        logger.info("Ollama generation fallback triggered (%s): %s", model, exc)

    return None, model
