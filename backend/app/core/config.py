"""Application settings loaded from environment variables with safe defaults."""

from __future__ import annotations

import os
from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


def _resolve_env_file() -> str:
    """Find .env file by searching from cwd upward, then relative to this file."""
    # Support running from repo root, backend/, or Docker workdir
    candidates = [
        os.path.join(os.getcwd(), ".env"),
        os.path.join(os.getcwd(), "..", ".env"),
        os.path.join(os.path.dirname(__file__), "..", "..", "..", ".env"),
    ]
    for path in candidates:
        if os.path.isfile(path):
            return path
    return ".env"  # fallback; pydantic-settings handles missing file gracefully


class Settings(BaseSettings):
    """Centralized configuration for the OSINT platform."""

    app_name: str = "MONK EYE"
    app_env: str = "development"
    log_level: str = "INFO"

    backend_host: str = "0.0.0.0"
    backend_port: int = 8000
    # PORT is used by many PaaS providers (Railway, Render, Fly.io)
    port: int = 0

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    database_url: str = "sqlite:///./osint_platform.db"
    seed_demo_data: bool = True

    ollama_base_url: str = ""
    ollama_model: str = "llama3"

    # n8n Chat assistant (server-side only — NEVER expose to frontend)
    n8n_chat_enabled: bool = False
    n8n_chat_webhook_url: str = ""
    n8n_chat_basic_auth_username: str = ""
    n8n_chat_basic_auth_password: str = ""
    n8n_chat_timeout_seconds: int = 25
    n8n_chat_max_message_chars: int = 4000
    n8n_chat_rate_limit_per_minute: int = 8

    model_config = SettingsConfigDict(
        env_file=_resolve_env_file(),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def effective_port(self) -> int:
        """Prefer platform-injected PORT env over backend_port."""
        return self.port if self.port > 0 else self.backend_port

    @property
    def cors_origin_list(self) -> List[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def n8n_configured(self) -> bool:
        return self.n8n_chat_enabled and bool(self.n8n_chat_webhook_url.strip())


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
