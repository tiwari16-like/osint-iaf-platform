# AGENTS.md — IAF ADITI 4.0 (PS-18) OSINT Platform ("MONK EYE")

This file provides authoritative instructions, architecture rules, and workflow conventions for AI coding agents and developers working on **MONK EYE** (`osint-iaf-platform`), an AI-Based OSINT Analysis & Monitoring System targeting **IAF ADITI 4.0 – Problem Statement 18**.

---

## 1. Mission & Core Constraints

- **Problem Statement:** IAF ADITI 4.0 (PS-18) — *AI-Based OSINT Analysis and Monitoring System and Social Media Stacks*.
- **Design Principle:** Modular, on-premise/air-gap-capable defense MVP. Every external integration (Ollama LLM, X/Twitter, Reddit, Telegram, live feeds) **must** support a local mock or graceful fallback so the platform works reliably offline and without paid API keys.
- **Current State:** Phase 1 scaffolding is complete (FastAPI skeleton + React/Vite/Tailwind frontend + `/health` integration). Modules `m1`–`m5`, ORM models, and Pydantic schemas are initialized as package stubs ready for Phase 2+ implementation.

---

## 2. Repository Structure

```text
osint-iaf-platform/
├── AGENTS.md                  # Agent & developer operating instructions
├── README.md                  # Setup & architecture overview
├── .env.example               # Environment variable template (copy to .env)
├── .gitignore                 # Excludes venv, node_modules, dist, .env, *.db
├── docs/
│   └── CODEBASE_GUIDE.md      # Detailed file-by-file technical breakdown & sources
├── backend/
│   ├── requirements.txt       # Python dependencies
│   └── app/
│       ├── main.py            # FastAPI app, CORS, global error handler, /health
│       ├── core/              # Settings (config.py) and structured logging (logging.py)
│       ├── models/            # SQLAlchemy ORM models (Phase 2+)
│       ├── schemas/           # Pydantic request/response contracts (Phase 2+)
│       └── modules/           # Domain-isolated feature routers & services
│           ├── m1_credibility/  # Source Credibility Engine (0–100 weighted score)
│           ├── m2_opensource/   # RSS/web ingestion, watchlists, NER, deduplication
│           ├── m3_social/       # Social stream monitor, sentiment, bot/amplification flags
│           ├── m4_media/        # Image/video forensics, EXIF, pHash, manipulation risk
│           └── m5_intel_gis/    # Local LLM intel briefs (with citations) & GIS outputs
└── frontend/
    ├── index.html             # Dark-mode root HTML shell
    ├── package.json           # React 18, TypeScript, Vite, Tailwind, MapLibre GL, Lucide
    ├── vite.config.ts         # Dev server config (127.0.0.1:5173)
    └── src/
        ├── main.tsx           # React entry point
        ├── App.tsx            # Main UI shell (currently health-check dashboard)
        ├── index.css          # Tailwind directives
        ├── services/api.ts    # Typed backend HTTP client
        ├── types/index.ts     # Shared TypeScript interfaces
        ├── components/        # Reusable UI components (upcoming)
        └── pages/             # Module views / pages (upcoming)
```

---

## 3. Standard Development Commands

Run all commands from inside `osint-iaf-platform/`.

### Backend (FastAPI)
- **Create/activate venv (Windows PowerShell):**
  ```powershell
  cd backend
  .\venv\Scripts\Activate.ps1
  ```
- **Install dependencies:**
  ```powershell
  pip install -r requirements.txt
  ```
- **Run dev server:**
  ```powershell
  uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
  ```
- **Health endpoint:** `http://127.0.0.1:8000/health` (Swagger UI: `http://127.0.0.1:8000/docs`)

### Frontend (React + TypeScript + Vite)
- **Install dependencies:**
  ```powershell
  cd frontend
  npm install
  ```
- **Run dev server:**
  ```powershell
  npm run dev
  ```
- **Type-check & production build (must pass with zero errors before commits):**
  ```powershell
  npm run build
  ```

---

## 4. Coding & Architecture Guidelines for Agents

1. **Keep Modules Decoupled:**
   - Each of `m1_credibility`, `m2_opensource`, `m3_social`, `m4_media`, and `m5_intel_gis` should contain its own `router.py`, `service.py`, and module-specific helpers.
   - Register module routers cleanly in `backend/app/main.py` under versioned prefixes (e.g., `/api/v1/credibility`, `/api/v1/opensource`, etc.).
2. **Database & Schemas:**
   - Define SQLAlchemy 2.x models in `backend/app/models/` and initialize engine/session management in `backend/app/core/database.py`.
   - Keep Pydantic v2 request/response DTOs in `backend/app/schemas/` — never leak raw ORM models directly to API responses.
   - Support SQLite (`sqlite:///./osint_platform.db`) for zero-setup MVP while keeping SQL portable for PostgreSQL/PostGIS.
3. **Graceful Offline Fallbacks:**
   - If `OLLAMA_BASE_URL` is unreachable, Module 5 must fall back to deterministic template/extractive brief generation and report `mode: "fallback"`.
   - If `X_BEARER_TOKEN`, `REDDIT_CLIENT_ID`, or `TELEGRAM_BOT_TOKEN` are blank, Module 3 adapters must serve realistic local mock streams clearly tagged as simulated data.
4. **Frontend Conventions:**
   - Strict TypeScript (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`).
   - Centralize API calls in `frontend/src/services/` and shared interfaces in `frontend/src/types/`.
   - Use Tailwind dark-theme styling (`bg-slate-950`, `bg-slate-900`, `border-slate-800`) consistent with tactical/defense dashboards.
5. **Security & Repo Hygiene:**
   - Never commit `.env`, API keys, tokens, SQLite `.db` files, `venv/`, `node_modules/`, or `frontend/dist/`.
   - Validate and sanitize all ingested URLs, RSS/HTML payloads, and uploaded media files.
   - Update `docs/CODEBASE_GUIDE.md` whenever new files or modules are added.

---

## 5. Phased Implementation Roadmap

- **Phase 1 (Complete):** Project layout, FastAPI `/health`, Pydantic settings, structured logging, Vite + React + Tailwind + TS scaffold.
- **Phase 2 (Next):** SQLAlchemy database setup + **Module 1 (`m1_credibility`)** configurable weighted credibility engine + frontend module UI.
- **Phase 3:** **Module 2 (`m2_opensource`)** RSS/news scraping, entity extraction, deduplication + **Module 3 (`m3_social`)** adapter pattern, sentiment, amplification/bot flags.
- **Phase 4:** **Module 4 (`m4_media`)** EXIF metadata, pHash duplicate detection, manipulation/deepfake risk scoring.
- **Phase 5:** **Module 5 (`m5_intel_gis`)** Ollama local LLM intelligence briefs with citations + MapLibre GL interactive GIS operational view.
