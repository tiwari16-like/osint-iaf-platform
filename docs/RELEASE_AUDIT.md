# MONK EYE — Release Audit & Verification Report

## 1. Module Implementation Status

| Module | Status | Notes |
|---|---|---|
| M1 — Source Fingerprint | Implemented | 5-factor weighted heuristic, Admiralty grading, CRUD, weight normalization, assessment history |
| M2 — Signal River | Implemented | RSS/Atom ingestion, watchlists, NER, deduplication, SSRF URL validation added |
| M3 — Narrative Field | Implemented | Simulated social stream + optional Reddit public JSON adapter, clearly labelled `SIMULATED DATA` |
| M4 — Media Lab | Implemented | EXIF, SHA-256, 64-bit pHash, Hamming distance, ELA, OpenCV video probe, GPS redaction toggle, SSRF URL validation |
| M5 — Briefing Table | Implemented | Local Ollama with deterministic fallback, citation mapping, MapLibre GL GeoJSON `[lon, lat]` |
| n8n Field Assistant | Ready (Not Configured) | FastAPI proxy (`/api/v1/assistant/status`, `/api/v1/assistant/chat`) with rate limit, timeout, and no secret leakage |

## 2. Security & Deployment Hardening Completed

- **SSRF Protection (`backend/app/core/ssrf.py`)**: Enforced on M2 RSS/article URL fetch and M4 media URL fetch. Rejects non-HTTP(S), credentials in URL, localhost, loopback, private, link-local, multicast, reserved, and cloud metadata IPs.
- **Assistant Proxy (`backend/app/modules/assistant/router.py`)**: Server-side n8n webhook + Basic Auth, per-IP rate limiting, 4000-char cap, 25s timeout, no message/secret logging.
- **Production Config (`backend/app/core/config.py`, `backend/app/main.py`)**: Platform `PORT` support, `SEED_DEMO_DATA` toggle, `/ready` endpoint, automatic SQLite parent directory creation, interactive `/docs` disabled when `APP_ENV=production`.
- **Frontend (`frontend/`)**: Transformed to Narrative Field design system, removed hardcoded `127.0.0.1:8000` fallback from `api.ts` and `socialApi.ts`, added `frontend/vercel.json` for Vercel SPA routing.

## 3. Build & Check Results

- `frontend`: `tsc --noEmit && vite build` — **PASSED** (`dist/` generated).
- `backend`: `python -m compileall app` — **PASSED**.
- `backend` runtime import in local Windows sandbox (`venv\Scripts\python.exe`): blocked by local Windows Application Control policy on `sqlalchemy\util\_immutabledict_cy.pyd`. Verify locally outside sandbox or via Docker (`docker compose up --build`).
