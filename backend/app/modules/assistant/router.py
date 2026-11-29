"""FastAPI router for MONK EYE n8n Chat Assistant proxy.

Keeps the n8n webhook URL and credentials server-side.
Exposes:
  GET  /api/v1/assistant/status  → non-secret status (enabled/not configured)
  POST /api/v1/assistant/chat    → constrained proxy to n8n Chat Trigger webhook
"""
from __future__ import annotations

import logging
import time
from collections import defaultdict
from typing import Any, Dict, Optional

import httpx
from fastapi import APIRouter, HTTPException, Request, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, field_validator

from app.core.config import get_settings

logger = logging.getLogger("osint_platform.assistant")
router = APIRouter(prefix="/api/v1/assistant", tags=["Assistant"])

# ---------------------------------------------------------------------------
# In-process rate limiter (per-IP, per-minute window)
# NOTE: This is per-process only. For multi-instance deployments, configure
# rate limiting at the reverse proxy / platform layer.
# ---------------------------------------------------------------------------
_rate_store: Dict[str, list] = defaultdict(list)


def _check_rate_limit(client_ip: str, limit: int) -> None:
    now = time.monotonic()
    window = 60.0
    timestamps = _rate_store[client_ip]
    # Prune old timestamps
    _rate_store[client_ip] = [t for t in timestamps if now - t < window]
    if len(_rate_store[client_ip]) >= limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Assistant rate limit exceeded. Please wait before sending another message.",
        )
    _rate_store[client_ip].append(now)


# ---------------------------------------------------------------------------
# Request / Response schemas
# ---------------------------------------------------------------------------
class AssistantChatRequest(BaseModel):
    """Fields forwarded to the n8n Chat Trigger webhook."""
    action: str = "sendMessage"
    chatInput: str
    sessionId: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None

    @field_validator("chatInput")
    @classmethod
    def validate_message_length(cls, v: str) -> str:
        settings = get_settings()
        max_chars = settings.n8n_chat_max_message_chars
        if not v or not v.strip():
            raise ValueError("chatInput must not be empty.")
        if len(v) > max_chars:
            raise ValueError(f"Message exceeds {max_chars} character limit.")
        return v

    @field_validator("action")
    @classmethod
    def validate_action(cls, v: str) -> str:
        allowed = {"sendMessage", "loadPreviousSession"}
        if v not in allowed:
            raise ValueError(f"action must be one of: {allowed}")
        return v


class AssistantStatusResponse(BaseModel):
    enabled: bool
    provider: str
    status: str


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@router.get("/status", response_model=AssistantStatusResponse)
def assistant_status() -> AssistantStatusResponse:
    """Return non-secret assistant availability status."""
    settings = get_settings()
    if not settings.n8n_chat_enabled:
        return AssistantStatusResponse(
            enabled=False,
            provider="n8n",
            status="disabled",
        )
    if not settings.n8n_chat_webhook_url.strip():
        return AssistantStatusResponse(
            enabled=False,
            provider="n8n",
            status="not_configured",
        )
    return AssistantStatusResponse(
        enabled=True,
        provider="n8n",
        status="configured",
    )


@router.post("/chat")
async def assistant_chat(
    payload: AssistantChatRequest,
    request: Request,
) -> JSONResponse:
    """Proxy chat message to configured n8n Chat Trigger webhook.

    - Credentials are server-side only and never returned to the client.
    - Only the action/chatInput/sessionId/metadata fields are forwarded.
    - Rate-limited per IP per minute.
    - Logs no message text, auth headers, or webhook URL.
    """
    settings = get_settings()

    if not settings.n8n_chat_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="MONK EYE Assistant is currently disabled. Configure N8N_CHAT_ENABLED to activate.",
        )

    if not settings.n8n_chat_webhook_url.strip():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="MONK EYE Assistant is not yet configured. Contact the platform administrator.",
        )

    # Rate limiting
    client_ip = request.client.host if request.client else "unknown"
    _check_rate_limit(client_ip, settings.n8n_chat_rate_limit_per_minute)

    # Build forwarded payload — only allowed fields
    forward_body: Dict[str, Any] = {
        "action": payload.action,
        "chatInput": payload.chatInput,
    }
    if payload.sessionId:
        forward_body["sessionId"] = payload.sessionId
    if payload.metadata:
        # Only allow simple scalar metadata values, not nested objects from client
        safe_meta = {
            k: v
            for k, v in payload.metadata.items()
            if isinstance(v, (str, int, float, bool)) and len(str(k)) <= 64
        }
        if safe_meta:
            forward_body["metadata"] = safe_meta

    # Build auth header if credentials configured
    auth: Optional[httpx.BasicAuth] = None
    if settings.n8n_chat_basic_auth_username and settings.n8n_chat_basic_auth_password:
        auth = httpx.BasicAuth(
            settings.n8n_chat_basic_auth_username,
            settings.n8n_chat_basic_auth_password,
        )

    try:
        async with httpx.AsyncClient(timeout=float(settings.n8n_chat_timeout_seconds)) as client:
            resp = await client.post(
                settings.n8n_chat_webhook_url,
                json=forward_body,
                auth=auth,
                follow_redirects=False,
            )
    except httpx.TimeoutException:
        logger.warning("n8n assistant timeout for client %s", client_ip)
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Assistant did not respond in time. Please try again.",
        )
    except httpx.RequestError as exc:
        logger.warning("n8n assistant connection error for client %s: %s", client_ip, type(exc).__name__)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unable to reach the assistant workflow. Please try again later.",
        )

    if resp.status_code >= 500:
        logger.warning("n8n returned server error %s for client %s", resp.status_code, client_ip)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The assistant workflow encountered an error. Please try again.",
        )

    if resp.status_code == 401:
        logger.error("n8n auth failure — check N8N_CHAT_BASIC_AUTH_* settings")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Assistant authentication failed. Contact the platform administrator.",
        )

    # Pass through n8n response body/status to the frontend widget
    try:
        response_data = resp.json()
    except Exception:
        response_data = {"output": resp.text}

    return JSONResponse(content=response_data, status_code=resp.status_code)
