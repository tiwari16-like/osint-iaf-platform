# Codebase Guide & Problem Statement Reference (`osint-iaf-platform`)

> **Project:** MONK EYE — IAF ADITI 4.0 (Problem Statement 18): *AI-Based OSINT Analysis & Monitoring System and Social Media Stacks*  
> **Current Stage:** Phase 1 Scaffolding Complete (Ready for Phase 2: Database & Module 1)

---

## 1. Folder Structure Overview

```text
osint-iaf-platform/
├── .env.example
├── .gitignore
├── AGENTS.md
├── README.md
├── docs/
│   └── CODEBASE_GUIDE.md
├── backend/
│   ├── requirements.txt
│   ├── venv/                  (Local Python virtual env — ignored by Git)
│   └── app/
│       ├── __init__.py
│       ├── main.py
│       ├── core/
│       │   ├── __init__.py
│       │   ├── config.py
│       │   └── logging.py
│       ├── models/
│       │   └── __init__.py
│       ├── schemas/
│       │   ├── __init__.py
│       │   └── social.py
│       └── modules/
│           ├── __init__.py
│           ├── m1_credibility/__init__.py
│           ├── m2_opensource/__init__.py
│           ├── m3_social/
│           │   ├── __init__.py
│           │   ├── analyzer.py
│           │   ├── mock_stream.py
│           │   └── router.py
│           ├── m4_media/__init__.py
│           └── m5_intel_gis/__init__.py
└── frontend/
    ├── index.html
    ├── package.json
    ├── package-lock.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── tsconfig.json
    ├── vite.config.ts
    ├── node_modules/          (Installed npm packages — ignored by Git)
    ├── dist/                  (Compiled production build — ignored by Git)
    └── src/
        ├── App.tsx
        ├── index.css
        ├── main.tsx
        ├── vite-env.d.ts
        ├── components/
        │   ├── .gitkeep
        │   └── SocialAnalyticsPanel.tsx
        ├── pages/.gitkeep
        ├── services/
        │   ├── api.ts
        │   └── socialApi.ts
        └── types/
            ├── index.ts
            └── social.ts
```

---

## 2. File-by-File Breakdown

### Root Level Files

| File | Purpose & What's Inside |
| :--- | :--- |
| `.env.example` | Environment variable template. Defines `APP_NAME`, `APP_ENV`, `LOG_LEVEL`, `BACKEND_HOST` (`127.0.0.1`), `BACKEND_PORT` (`8000`), `CORS_ORIGINS`, `DATABASE_URL` (`sqlite:///./osint_platform.db`), `OLLAMA_BASE_URL` (`http://localhost:11434`), `OLLAMA_MODEL` (`llama3`), blank optional social tokens (`X_BEARER_TOKEN`, `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET`, `TELEGRAM_BOT_TOKEN`), and `VITE_API_BASE_URL`. |
| `.gitignore` | Prevents committing local/generated artifacts: Python `venv/`, `.venv/`, `__pycache__/`, `*.py[cod]`, `.env` secrets, SQLite `*.db`/`*.sqlite`, Frontend `node_modules/`, `dist/`, `.vscode/`, `.idea/`, OS files. |
| `README.md` | Project overview for IAF ADITI 4.0 (PS-18), high-level tech stack (FastAPI + React/TS/Tailwind/MapLibre + Ollama/spaCy/OpenCV), brief descriptions of Modules 1–5, and local setup commands. |
| `AGENTS.md` | Engineering specification for AI agents and developers: architecture rules, module boundaries, offline fallback requirements, exact commands, and Phase 1–5 roadmap. |
| `docs/CODEBASE_GUIDE.md` | This reference document detailing every source file and core problem statement references. |

---

### Backend Files (`backend/`)

| File | Purpose & What's Inside |
| :--- | :--- |
| `backend/requirements.txt` | Core Phase 1 Python packages with version bounds: `fastapi`, `uvicorn[standard]`, `pydantic`, `pydantic-settings`, `sqlalchemy`, `python-dotenv`, `httpx`. |
| `backend/app/__init__.py` | Package marker docstring (`"""OSINT IAF Platform backend package."""`). |
| `backend/app/main.py` | FastAPI application entry point. Loads cached settings via `get_settings()`, initializes logger via `setup_logging()`, creates `FastAPI` app (`version="0.1.0"`), attaches `CORSMiddleware` using `settings.cors_origin_list`, registers `global_exception_handler` (returns JSON 500 without crashing), and exposes `GET /health` returning `status`, `service`, `environment`, and UTC ISO `timestamp`. |
| `backend/app/core/__init__.py` | Package marker for core utilities. |
| `backend/app/core/config.py` | Defines `Settings(BaseSettings)` using `pydantic-settings`. Reads `../.env` with safe defaults (`app_name`, `app_env`, `log_level`, `backend_host`, `backend_port`, `cors_origins`, `database_url`, `ollama_base_url`, `ollama_model`), provides a `cors_origin_list` property that splits comma-separated origins, and exports `@lru_cache` `get_settings()`. |
| `backend/app/core/logging.py` | Defines `setup_logging(level)` configuring Python's root logger with `StreamHandler(sys.stdout)` and format `%(asctime)s | %(levelname)-8s | %(name)s | %(message)s`, returning logger `"osint_platform"`. |
| `backend/app/models/__init__.py` | Placeholder package for SQLAlchemy ORM models (to be populated in Phase 2). |
| `backend/app/schemas/__init__.py` | Placeholder package for shared Pydantic request/response schemas. |
| `backend/app/schemas/social.py` | Pydantic schemas for Module 3 (`SocialPostOut`, `NarrativeClusterOut`, `HourlyPointOut`, `PlatformBreakdownOut`, `StanceBreakdownOut`, `SocialAnalyticsSummary`, `SocialAnalyzeRequest`, `SocialAnalyzeResponse`). |
| `backend/app/modules/__init__.py` | Package marker for the 5 OSINT feature modules. |
| `backend/app/modules/m1_credibility/__init__.py` | Stub for **Module 1: Source Credibility Engine** (weighted 0–100 source reliability scoring). |
| `backend/app/modules/m2_opensource/__init__.py` | Stub for **Module 2: Open-Source News/Web Scraping & NLP** (RSS/web ingestion, watchlists, NER, deduplication). |
| `backend/app/modules/m3_social/__init__.py` | Exports Module 3 FastAPI `router` (mounted in `backend/app/main.py`). |
| `backend/app/modules/m3_social/mock_stream.py` | Offline-first simulated multi-platform OSINT post stream (`X`, `Telegram`, `Reddit`) covering realistic defence narratives. |
| `backend/app/modules/m3_social/analyzer.py` | Deterministic defence analytics engine: sentiment/stance scoring (`Hostile`, `Disinfo-Alert`, `Fear-Panic`, `Neutral`, `Verified-Info`), coordinated amplification/CIB flags (`COPY_PASTA_CLONE`, `SYNCHRONIZED_BURST`, `LOW_TRUST_AMPLIFIER`, `URGENCY_MANIPULATION`, `UNVERIFIED_MEDIA_CLAIM`), narrative clustering, and hourly spike aggregation. |
| `backend/app/modules/m3_social/router.py` | Exposes `/api/v1/social/analytics`, `/api/v1/social/feed`, and `/api/v1/social/analyze`. |
| `backend/app/modules/m4_media/__init__.py` | Stub for **Module 4: Image/Video Forensics & EXIF** (EXIF extraction, pHash perceptual hashing, manipulation/deepfake risk scoring). |
| `backend/app/modules/m5_intel_gis/__init__.py` | Stub for **Module 5: Local LLM Reports & GIS Outputs** (Ollama brief generation with citations + MapLibre GIS coordinates/layers). |

---

### Frontend Files (`frontend/`)

| File | Purpose & What's Inside |
| :--- | :--- |
| `frontend/package.json` | Defines project `osint-iaf-frontend` (`0.1.0`), scripts (`dev`, `build` running `tsc --noEmit && vite build`, `preview`), runtime deps (`react`, `react-dom`, `lucide-react`, `maplibre-gl`), and dev deps (`vite`, `typescript`, `tailwindcss`, `postcss`, `autoprefixer`). |
| `frontend/package-lock.json` | Exact locked dependency tree generated by `npm` for reproducible installs. |
| `frontend/index.html` | Root HTML document with `class="dark"`, slate-950 dark background, title `"IAF ADITI 4.0 — OSINT & Social Media Analysis Platform"`, and `<script type="module" src="/src/main.tsx">`. |
| `frontend/tsconfig.json` | Strict TypeScript config targeting `ES2020`, `react-jsx`, `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, scanning `src/`. |
| `frontend/vite.config.ts` | Vite config enabling `@vitejs/plugin-react` and binding dev server to `127.0.0.1:5173`. |
| `frontend/tailwind.config.js` | Configures Tailwind CSS dark mode (`"class"`) across `index.html` and `src/**/*.{js,ts,jsx,tsx}`. |
| `frontend/postcss.config.js` | Registers `tailwindcss` and `autoprefixer` PostCSS plugins. |
| `frontend/src/vite-env.d.ts` | Vite client TypeScript ambient type reference (`/// <reference types="vite/client" />`) so `import.meta.env` is typed. |
| `frontend/src/index.css` | Loads `@tailwind base`, `@tailwind components`, `@tailwind utilities`. |
| `frontend/src/main.tsx` | Mounts React `<App />` inside `<StrictMode>` onto `#root`. |
| `frontend/src/types/index.ts` | Exports `HealthStatus` TypeScript interface (`status`, `service`, `environment?`, `timestamp?`). |
| `frontend/src/types/social.ts` | TypeScript interfaces for Module 3 social analytics (`SocialPost`, `NarrativeCluster`, `HourlyPoint`, `SocialAnalyticsSummary`, `SocialAnalyzeRequest`, `SocialAnalyzeResponse`). |
| `frontend/src/services/api.ts` | Reads `VITE_API_BASE_URL` (defaulting to `http://127.0.0.1:8000`) and exports `fetchHealth()` with error handling to call `GET /health`. |
| `frontend/src/services/socialApi.ts` | Typed client calls for `fetchSocialAnalytics()`, `fetchSocialFeed(filters)`, and `analyzeSocialSignal(payload)`. |
| `frontend/src/App.tsx` | Top command header with live `/health` status badge and `<SocialAnalyticsPanel />` dashboard layout. |
| `frontend/src/components/SocialAnalyticsPanel.tsx` | Defence analyst social analytics dashboard: KPI cards, hourly velocity/spike chart, narrative clusters, live signal analyzer, and filterable CIB-flagged feed. |
| `frontend/src/components/.gitkeep` | Keeps empty `components/` directory tracked in Git until Phase 2 components are added. |
| `frontend/src/pages/.gitkeep` | Keeps empty `pages/` directory tracked in Git until Phase 2 module pages are added. |

---

## 3. Core Problem Statement & Technical Reference Sources

### Official Scheme & Problem Statement Context
- **iDEX (Innovations for Defence Excellence) — Official Portal:** https://idex.gov.in (ADITI Challenges & DISC frameworks)
- **Department of Defence Production (DDP), Ministry of Defence:** https://ddpmod.gov.in
- **PIB Press Releases (ADITI Scheme & ADITI 4.0 Launch at NDIC):** https://pib.gov.in
- **IAF ADITI 4.0 PS-18 Core Scope:** *AI-Based OSINT Analysis and Monitoring System and Social Media Stacks* — focuses on real-time multilingual ingestion, source credibility scoring, social narrative/bot/amplification monitoring, multimedia/deepfake forensics, and GIS-integrated actionable intelligence briefs for on-premise/air-gapped defense environments.

### Core Domain Methodologies & Open-Source Stack References
1. **Source Credibility Evaluation (Module 1):**
   - **NATO / Admiralty System (AJP-2.1):** Standard 2-dimensional military intelligence grading matrix — **Source Reliability (A–F)** and **Information Credibility (1–6)** — ideal basis for explaining and weighting your 0–100 credibility score.
2. **Open-Source Scraping & NLP (Module 2):**
   - **RSS / Atom & Web Ingestion:** `feedparser`, `trafilatura` / `BeautifulSoup4`, `httpx`
   - **Multilingual NLP & NER:** `spaCy`, `langdetect`, Indic/multilingual transformer embeddings, MinHash/SimHash or TF-IDF cosine similarity for near-duplicate detection.
3. **Social Media Monitoring & Bot/Amplification Detection (Module 3):**
   - **Sentiment & Narrative Analysis:** VADER (fast baseline) + transformer classifiers; temporal spike detection, coordinated inauthentic behavior (CIB) heuristics (burst rate, duplicate copy-pasta ratio, account age/follower anomalies).
4. **Media Forensics & Deepfake Risk (Module 4):**
   - **EXIF & Metadata:** `Pillow` / `ExifRead` (camera model, software tags like Photoshop/AI generator hints, GPS coordinates, timestamp mismatches).
   - **Perceptual Hashing (pHash):** `ImageHash` / `OpenCV` to detect recycled/re-uploaded propaganda images even after resizing or compression.
   - **Tampering & Synthetic Signals:** Error Level Analysis (ELA), frequency/noise artifacts, and optional deepfake classifier weights.
5. **Local LLM Intelligence Briefs & GIS Visualization (Module 5):**
   - **Ollama (Local Air-Gapped LLM):** https://ollama.com — run `llama3` or `qwen2.5` locally via `http://localhost:11434/api/generate` with citation-grounded prompts.
   - **MapLibre GL JS:** https://maplibre.org — open-source WebGL vector/raster map engine supporting offline/self-hosted tiles for defense GIS dashboards.
