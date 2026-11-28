# OSINT IAF Platform (ADITI 4.0 · PS-18) — Complete Code & Point-to-Point Explanation

Is ek file mein project ka **saara current source code aur configuration files** (Phase 1 scaffolding) ek jagah compile kiya gaya hai, har code block ka **point-to-point explanation** diya gaya hai, aur **aage aane wale Phases (2–5) ka bacha hua code add karne ke liye structured space/placeholders** bhi rakhe gaye hain.
*(Note: Auto-generated files jaise `venv/`, `node_modules/`, `frontend/package-lock.json` ko skip kiya gaya hai, aur 0-byte `.gitkeep` placeholders exclude kiye gaye hain.)*

### Quick Index
- **Section 1:** Environment & Git Configuration (Complete)
- **Section 2:** Backend Code — FastAPI + Python (Phase 1 Complete)
- **Section 3:** Frontend Code — React + TypeScript + Vite + Tailwind (Phase 1 Complete)
- **Section 4:** Remaining Code Space — Phases 2 to 5 (Database, Modules 1–5, Frontend Pages/Components)

---

## 1. Environment & Git Configuration

### 1.1 `.env.example`

```dotenv
# Application
APP_NAME=IAF ADITI 4.0 OSINT Platform
APP_ENV=development
LOG_LEVEL=INFO

# Backend Server
BACKEND_HOST=127.0.0.1
BACKEND_PORT=8000
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

# Database (SQLite for MVP; switch to postgresql://... later)
DATABASE_URL=sqlite:///./osint_platform.db

# Local AI / Ollama (Graceful fallback active if offline)
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3

# Optional External OSINT Adapters (Leave blank to use Mock/Fallback adapters)
X_BEARER_TOKEN=
REDDIT_CLIENT_ID=
REDDIT_CLIENT_SECRET=
TELEGRAM_BOT_TOKEN=

# Frontend (Vite)
VITE_API_BASE_URL=http://127.0.0.1:8000
```

**Point-to-Point Explanation:**
- **Lines 1–4 (`APP_NAME`, `APP_ENV`, `LOG_LEVEL`):** Application ka naam, environment (`development`), aur logging verbosity (`INFO`) set karta hai.
- **Lines 6–9 (`BACKEND_HOST`, `BACKEND_PORT`, `CORS_ORIGINS`):** Backend server ka local address (`127.0.0.1:8000`) aur allowed frontend origins (`localhost:5173` / `127.0.0.1:5173`) define karta hai taaki browser CORS block na kare.
- **Line 12 (`DATABASE_URL`):** MVP phase ke liye local SQLite database file (`./osint_platform.db`) point karta hai; baad mein PostgreSQL URL se replace kiya ja sakta hai.
- **Lines 15–16 (`OLLAMA_BASE_URL`, `OLLAMA_MODEL`):** Local LLM server (Ollama) ka URL aur default model (`llama3`) configure karta hai.
- **Lines 19–22 (`X_BEARER_TOKEN`, `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET`, `TELEGRAM_BOT_TOKEN`):** Optional external social media API credentials ke placeholders hain; blank chhodne par fallback/mock adapters use honge.
- **Line 25 (`VITE_API_BASE_URL`):** Frontend (Vite) ko batata hai ki backend API kis URL par run ho rahi hai.

---

### 1.2 `.gitignore`

```gitignore
# Python
venv/
.venv/
env/
__pycache__/
*.py[cod]
*$py.class
*.egg-info/
.pytest_cache/

# Environment & Secrets
.env
.env.local
.env.*.local

# Database
*.db
*.sqlite
*.sqlite3

# Node / Frontend
node_modules/
dist/
dist-ssr/
*.local

# IDE / OS
.vscode/
.idea/
.DS_Store
Thumbs.db
```

**Point-to-Point Explanation:**
- **Python block:** Virtual environments (`venv/`, `.venv/`), compiled bytecode (`__pycache__/`, `*.py[cod]`), aur test/package artifacts ko Git commit hone se rokta hai.
- **Environment & Secrets block:** Real `.env` files ko ignore karta hai taaki API tokens aur secrets repo mein leak na hon.
- **Database block:** Local SQLite database files (`*.db`, `*.sqlite`, `*.sqlite3`) ko version control se bahar rakhta hai.
- **Node / Frontend block:** `node_modules/` aur build output (`dist/`, `dist-ssr/`) ko ignore karta hai.
- **IDE / OS block:** Editor aur OS metadata files (`.vscode/`, `.idea/`, `.DS_Store`, `Thumbs.db`) ko ignore karta hai.

---

## 2. Backend Code (FastAPI + Python)

### 2.1 `backend/requirements.txt`

```text
fastapi>=0.115.0,<1.0.0
uvicorn[standard]>=0.32.0,<1.0.0
pydantic>=2.9.0,<3.0.0
pydantic-settings>=2.6.0,<3.0.0
sqlalchemy>=2.0.35,<3.0.0
python-dotenv>=1.0.1,<2.0.0
httpx>=0.27.2,<1.0.0
```

**Point-to-Point Explanation:**
- `fastapi`: Core async web API framework.
- `uvicorn[standard]`: ASGI server jo FastAPI app ko run karta hai (WebSockets/reload support ke saath).
- `pydantic` & `pydantic-settings`: Data validation aur `.env` se typed config loading ke liye.
- `sqlalchemy`: Database ORM (SQLite/PostgreSQL ke liye).
- `python-dotenv`: `.env` files load karne ke liye helper library.
- `httpx`: Async/sync HTTP client (Ollama ya external feeds call karne ke liye).

---

### 2.2 `backend/app/core/config.py`

```python
"""Application settings loaded from environment variables with safe defaults."""

from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Centralized configuration for the OSINT platform."""

    app_name: str = "IAF ADITI 4.0 OSINT Platform"
    app_env: str = "development"
    log_level: str = "INFO"

    backend_host: str = "127.0.0.1"
    backend_port: int = 8000
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    database_url: str = "sqlite:///./osint_platform.db"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3"

    model_config = SettingsConfigDict(
        env_file="../.env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
```

**Point-to-Point Explanation:**
- **Imports (`lru_cache`, `BaseSettings`, `SettingsConfigDict`):** Pydantic Settings use hota hai environment variables ko Python types mein validate aur load karne ke liye.
- **`Settings` class:** App name, environment, log level, server host/port, CORS origins string, database URL, aur Ollama config ke default values define karta hai.
- **`model_config`:** Batata hai ki `.env` file ek level upar (`../.env`, kyunki server `backend/` se chalta hai) UTF-8 encoding mein hai, aur extra unknown env vars (jaise `VITE_API_BASE_URL`) ko error diye bina ignore karna hai (`extra="ignore"`).
- **`cors_origin_list` property:** Comma-separated `cors_origins` string ko split aur trim karke clean Python `List[str]` banata hai FastAPI CORS middleware ke liye.
- **`get_settings()` with `@lru_cache`:** Settings object ko ek hi baar instantiate karke cache karta hai taaki har request par `.env` dubara read na ho.

---

### 2.3 `backend/app/core/logging.py`

```python
"""Structured logging setup for the backend."""

import logging
import sys


def setup_logging(level: str = "INFO") -> logging.Logger:
    """Configure root logger with a consistent format and return app logger."""
    numeric_level = getattr(logging, level.upper(), logging.INFO)
    logging.basicConfig(
        level=numeric_level,
        format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
        handlers=[logging.StreamHandler(sys.stdout)],
        force=True,
    )
    return logging.getLogger("osint_platform")
```

**Point-to-Point Explanation:**
- **`numeric_level`:** String level (e.g. `"INFO"`, `"debug"`) ko uppercase karke Python `logging` module ke numeric level mein convert karta hai; invalid string par `logging.INFO` fallback rakhta hai.
- **`logging.basicConfig(...)`:** Timestamp, padded log level, logger name, aur message format set karta hai; output ko `sys.stdout` par bhejta hai aur `force=True` se existing handlers (jaise uvicorn default) ko cleanly override karta hai.
- **Return value:** Named logger `"osint_platform"` return karta hai jise poori app use karegi.

---

### 2.4 `backend/app/main.py`

```python
"""FastAPI entry point with CORS, global error handling, and health check."""

from datetime import datetime, timezone

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.logging import setup_logging

settings = get_settings()
logger = setup_logging(settings.log_level)

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="IAF ADITI 4.0 PS-18: AI-Based OSINT Analysis & Monitoring System",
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
    """Verify API availability and runtime metadata."""
    try:
        return {
            "status": "ok",
            "service": settings.app_name,
            "environment": settings.app_env,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    except Exception as exc:
        logger.exception("Health check failed: %s", exc)
        return {"status": "degraded", "service": settings.app_name}
```

**Point-to-Point Explanation:**
- **App Initialization:** `get_settings()` se config aur `setup_logging()` se logger initialize hota hai, phir `FastAPI(...)` instance banta hai title, version, aur description ke saath.
- **`CORSMiddleware`:** `settings.cors_origin_list` (Vite dev server URLs) ko allow karta hai credentials, sabhi HTTP methods, aur sabhi headers ke saath.
- **`global_exception_handler`:** Kisi bhi unhandled `Exception` ko catch karke server stack trace `logger.exception` mein log karta hai aur client ko raw crash ke bajaye clean HTTP `500` JSON response deta hai.
- **`GET /health` endpoint:** Frontend ya monitoring tools ke liye API availability check hai — `"status": "ok"`, service name, environment, aur UTC ISO timestamp return karta hai; error hone par `"status": "degraded"` return karta hai.

---

### 2.5 Package Initializer Files (`__init__.py`)

```python
# backend/app/__init__.py
"""OSINT IAF Platform backend package."""

# backend/app/core/__init__.py
"""Core application configuration, database, and logging utilities."""

# backend/app/models/__init__.py
"""SQLAlchemy ORM models package (initialized in Phase 2)."""

# backend/app/schemas/__init__.py
"""Pydantic request and response schemas package."""

# backend/app/modules/__init__.py
"""OSINT platform feature modules package."""

# backend/app/modules/m1_credibility/__init__.py
"""Module 1: Source Credibility Engine."""

# backend/app/modules/m2_opensource/__init__.py
"""Module 2: Open-Source News/Web Scraping & NLP."""

# backend/app/modules/m3_social/__init__.py
"""Module 3: Social Media Monitor & Sentiment."""

# backend/app/modules/m4_media/__init__.py
"""Module 4: Image/Video Forensics & EXIF."""

# backend/app/modules/m5_intel_gis/__init__.py
"""Module 5: Local LLM Reports & GIS Outputs."""
```

**Point-to-Point Explanation:**
- Python mein har folder ko importable package banane ke liye `__init__.py` zaroori hota hai.
- `core`, `models`, `schemas` clean architectural separation ke liye hain (config/DB, ORM tables, API contracts).
- `modules/m1_credibility` se `m5_intel_gis` tak 5 modular placeholders hain jo future phases mein har OSINT feature module ka logic hold karenge.

---

## 3. Frontend Code (React + TypeScript + Vite + Tailwind)

### 3.1 `frontend/package.json`

```json
{
  "name": "osint-iaf-frontend",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "lucide-react": "^0.460.0",
    "maplibre-gl": "^4.7.1",
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@types/react": "^18.3.12",
    "@types/react-dom": "^18.3.1",
    "@vitejs/plugin-react": "^4.3.4",
    "autoprefixer": "^10.4.20",
    "postcss": "^8.4.49",
    "tailwindcss": "^3.4.15",
    "typescript": "^5.6.3",
    "vite": "^5.4.11"
  }
}
```

**Point-to-Point Explanation:**
- **`scripts`:** `dev` Vite dev server chalata hai; `build` pehle TypeScript type-check (`tsc --noEmit`) aur phir production bundle (`vite build`) banata hai; `preview` build ko locally preview karta hai.
- **`dependencies`:** `react` & `react-dom` UI ke liye, `lucide-react` icons ke liye, aur `maplibre-gl` future GIS map visualization (Module 5) ke liye pre-installed hai.
- **`devDependencies`:** TypeScript, Tailwind CSS, PostCSS, Autoprefixer, aur Vite React plugin compile/build tooling ke liye hain.

---

### 3.2 `frontend/vite.config.ts`

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: "127.0.0.1",
  },
});
```

**Point-to-Point Explanation:**
- React Fast Refresh/JSX transform ke liye `@vitejs/plugin-react` enable karta hai.
- Dev server ko `127.0.0.1:5173` par bind karta hai jo backend ke `CORS_ORIGINS` se exact match karta hai.

---

### 3.3 `frontend/tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "isolatedModules": true,
    "moduleDetection": "force",
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["src"]
}
```

**Point-to-Point Explanation:**
- Modern ES2020 + DOM types aur `react-jsx` automatic runtime enable karta hai.
- `noEmit: true` kyunki actual bundling Vite karta hai, `tsc` sirf type-checking karta hai.
- `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch` strict code quality enforce karte hain.

---

### 3.4 `frontend/tailwind.config.js` & `frontend/postcss.config.js`

```js
// frontend/tailwind.config.js
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {},
  },
  plugins: [],
};
```

```js
// frontend/postcss.config.js
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
```

**Point-to-Point Explanation:**
- `tailwind.config.js`: Tailwind ko batata hai ki `index.html` aur `src/` ke saare JS/TS/JSX/TSX files mein utility classes scan kare, aur `darkMode: "class"` enable karta hai (`<html class="dark">` ke liye).
- `postcss.config.js`: CSS build pipeline mein `tailwindcss` aur browser-prefix compatibility ke liye `autoprefixer` plug in karta hai.

---

### 3.5 `frontend/index.html`

```html
<!doctype html>
<html lang="en" class="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>IAF ADITI 4.0 — OSINT &amp; Social Media Analysis Platform</title>
  </head>
  <body class="bg-slate-950 text-slate-100 antialiased">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

**Point-to-Point Explanation:**
- `<html lang="en" class="dark">`: Default dark theme activate karta hai.
- `<body>`: Dark slate background (`bg-slate-950`), light text (`text-slate-100`), aur smooth font rendering (`antialiased`) lagata hai.
- `<div id="root">` aur `<script src="/src/main.tsx">`: React app ka mount point aur ES module entry point hai.

---

### 3.6 `frontend/src/index.css` & `frontend/src/vite-env.d.ts`

```css
/* frontend/src/index.css */
@tailwind base;
@tailwind components;
@tailwind utilities;
```

```ts
// frontend/src/vite-env.d.ts
/// <reference types="vite/client" />
```

**Point-to-Point Explanation:**
- `index.css`: Tailwind CSS ke base reset, component classes, aur utility classes ko inject karta hai.
- `vite-env.d.ts`: TypeScript ko Vite-specific globals (jaise `import.meta.env.VITE_API_BASE_URL`) ke type definitions provide karta hai.

---

### 3.7 `frontend/src/main.tsx`

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
```

**Point-to-Point Explanation:**
- `index.css` import karta hai taaki Tailwind styles load hon.
- `document.getElementById("root")!` par React 18 `createRoot` mount karta hai aur `StrictMode` ke andar `<App />` render karta hai (development mein potential side-effects pakadne ke liye).

---

### 3.8 `frontend/src/types/index.ts`

```ts
export interface HealthStatus {
  status: string;
  service: string;
  environment?: string;
  timestamp?: string;
}
```

**Point-to-Point Explanation:**
- Backend `/health` endpoint se aane wale JSON response ka TypeScript interface define karta hai.
- `status` aur `service` required hain; `environment` aur `timestamp` optional (`?`) hain taaki `"degraded"` fallback response bhi type-safe rahe.

---

### 3.9 `frontend/src/services/api.ts`

```ts
import type { HealthStatus } from "../types";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";

export async function fetchHealth(): Promise<HealthStatus> {
  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    return (await response.json()) as HealthStatus;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown network error";
    throw new Error(`Backend health check failed: ${message}`);
  }
}
```

**Point-to-Point Explanation:**
- **`API_BASE_URL`:** Vite env var `VITE_API_BASE_URL` read karta hai, trailing `/` remove karta hai (`.replace(/\/$/, "")`), aur missing hone par `"http://127.0.0.1:8000"` fallback use karta hai.
- **`fetchHealth()`:** `${API_BASE_URL}/health` par `GET` request bhejta hai `Accept: application/json` header ke saath.
- **HTTP Status Check:** Agar `!response.ok` (e.g., 404/500), toh explicit `HTTP <status>` error throw karta hai.
- **Error Wrapping:** Network failure ya JSON error ko catch karke readable message `"Backend health check failed: ..."` ke saath rethrow karta hai.

---

### 3.10 `frontend/src/App.tsx`

```tsx
import { useEffect, useState } from "react";
import { Activity, ShieldCheck, AlertTriangle } from "lucide-react";
import { fetchHealth } from "./services/api";
import type { HealthStatus } from "./types";

function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const data = await fetchHealth();
        if (active) {
          setHealth(data);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to reach backend");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void check();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-xl w-full rounded-xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl space-y-5">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-8 w-8 text-sky-400" />
          <div>
            <p className="text-xs uppercase tracking-widest text-sky-400 font-semibold">
              IAF ADITI 4.0 · PS-18
            </p>
            <h1 className="text-xl font-bold text-white">
              OSINT Analysis &amp; Monitoring Platform
            </h1>
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-300 flex items-center gap-2">
              <Activity className="h-4 w-4 text-slate-400" />
              Backend API Status
            </span>
            {loading ? (
              <span className="text-xs text-slate-400">Checking...</span>
            ) : health ? (
              <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-400">
                {health.status.toUpperCase()}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-400">
                <AlertTriangle className="h-3 w-3" />
                OFFLINE
              </span>
            )}
          </div>
          {health && (
            <p className="mt-2 text-xs text-slate-400">
              Service: {health.service} ({health.environment})
            </p>
          )}
          {error && <p className="mt-2 text-xs text-amber-400">{error}</p>}
        </div>

        <p className="text-xs text-slate-500">
          Phase 1 scaffolding complete. Ready for Phase 2 (Module 1 &amp; Database).
        </p>
      </div>
    </main>
  );
}

export default App;
```

**Point-to-Point Explanation:**
- **State Hooks (Lines 7–9):** `health` (API response data), `error` (failure message), aur `loading` (initial spinner/checking state) manage karte hain.
- **`useEffect` with `active` flag (Lines 11–34):** Component mount hote hi ek baar `fetchHealth()` call karta hai. `active` boolean cleanup flag React 18 StrictMode unmount/remount par stale state updates (memory leaks) prevent karta hai.
- **Header UI (Lines 39–49):** `ShieldCheck` icon aur `"IAF ADITI 4.0 · PS-18"` / `"OSINT Analysis & Monitoring Platform"` branding card dikhata hai.
- **API Status Badge (Lines 51–69):** Conditional rendering karta hai — `loading` mein `"Checking..."`, `health` milne par green `"OK"` pill, aur fail hone par amber `"OFFLINE"` badge `AlertTriangle` icon ke saath.
- **Metadata & Error Display (Lines 70–76):** Success par service name + environment print karta hai; failure par exact error string dikhata hai.
- **Footer Note (Lines 78–80):** Current scaffolding status (`Phase 1 scaffolding complete...`) display karta hai.

---

## 4. Remaining Code Space (Phases 2–5 — Upcoming Code Placeholders)

Neeche project roadmap (`AGENTS.md`) ke hisaab se **baaki bacha hua code add karne ke liye ready-made sections aur slots** diye gaye hain. Jaise-jaise naye modules implement honge, unka code aur point-to-point explanation yahan paste/update kiya ja sakta hai.

---

### 4.1 Phase 2: Database Layer & Module 1 (`m1_credibility`)

#### Slot: `backend/app/core/database.py` *(Pending)*
```python
# TODO [Phase 2]: Add SQLAlchemy engine, SessionLocal, Base, and get_db() dependency
# Target: Support SQLite (sqlite:///./osint_platform.db) & PostgreSQL/PostGIS portability
```
**Point-to-Point Explanation:**
- *(Yahan database engine setup, session lifecycle, aur FastAPI dependency injection ka explanation add hoga.)*

#### Slot: `backend/app/models/` *(Pending — ORM Tables)*
```python
# TODO [Phase 2+]: Add SQLAlchemy 2.x ORM models
# Examples: Source, CredibilityScore, NewsArticle, SocialPost, MediaForensicRecord, IntelBrief
```
**Point-to-Point Explanation:**
- *(Yahan har ORM table, columns, relationships, aur indexes ka explanation add hoga.)*

#### Slot: `backend/app/schemas/` *(Pending — Pydantic v2 DTOs)*
```python
# TODO [Phase 2+]: Add Pydantic request/response schemas (avoid exposing raw ORM models)
```
**Point-to-Point Explanation:**
- *(Yahan input validation rules aur API response schemas ka explanation add hoga.)*

#### Slot: `backend/app/modules/m1_credibility/` (`router.py`, `service.py`) *(Pending)*
```python
# TODO [Phase 2]: Module 1 — Source Credibility Engine
# - Configurable weighted scoring (0–100) / NATO Admiralty System (A–F, 1–6)
# - Router prefix: /api/v1/credibility
```
**Point-to-Point Explanation:**
- *(Yahan credibility weights, scoring formula, aur endpoints ka explanation add hoga.)*

---

### 4.2 Phase 3: Module 2 (`m2_opensource`) & Module 3 (`m3_social`)

#### Slot: `backend/app/modules/m2_opensource/` (`router.py`, `service.py`) *(Pending)*
```python
# TODO [Phase 3]: Module 2 — Open-Source News/Web Scraping & NLP
# - RSS/Atom & web ingestion, watchlists, NER entity extraction, near-duplicate detection
# - Router prefix: /api/v1/opensource
```
**Point-to-Point Explanation:**
- *(Yahan feed ingestion, NLP/NER pipeline, aur deduplication logic ka explanation add hoga.)*

#### Slot: `backend/app/modules/m3_social/` (`router.py`, `service.py`, `adapters/`) *(Pending)*
```python
# TODO [Phase 3]: Module 3 — Social Media Monitor & Sentiment
# - Adapter pattern (X, Reddit, Telegram) with offline mock stream fallback
# - Sentiment analysis + bot/coordinated amplification flags
# - Router prefix: /api/v1/social
```
**Point-to-Point Explanation:**
- *(Yahan adapter pattern, fallback mock stream, sentiment scoring, aur amplification heuristics ka explanation add hoga.)*

---

### 4.3 Phase 4: Module 4 (`m4_media`)

#### Slot: `backend/app/modules/m4_media/` (`router.py`, `service.py`) *(Pending)*
```python
# TODO [Phase 4]: Module 4 — Image/Video Forensics & EXIF
# - EXIF metadata extraction, perceptual hash (pHash), ELA/manipulation risk scoring
# - Router prefix: /api/v1/media
```
**Point-to-Point Explanation:**
- *(Yahan EXIF parsing, pHash similarity check, aur manipulation risk signals ka explanation add hoga.)*

---

### 4.4 Phase 5: Module 5 (`m5_intel_gis`)

#### Slot: `backend/app/modules/m5_intel_gis/` (`router.py`, `service.py`) *(Pending)*
```python
# TODO [Phase 5]: Module 5 — Local LLM Reports & GIS Outputs
# - Ollama local LLM intelligence briefs with citations (deterministic offline fallback if unreachable)
# - GeoJSON / coordinates output for MapLibre GL dashboard
# - Router prefix: /api/v1/intel
```
**Point-to-Point Explanation:**
- *(Yahan Ollama prompt/citation pipeline, `mode: "fallback"` logic, aur GIS GeoJSON generation ka explanation add hoga.)*

---

### 4.5 Backend & Frontend Integration Updates *(Pending Phases 2–5)*

#### Slot: `backend/app/main.py` *(Router Registration Updates)*
```python
# TODO [Phases 2–5]: Include module routers in FastAPI app
# app.include_router(m1_router, prefix="/api/v1/credibility", tags=["Module 1: Credibility"])
# ...
```
**Point-to-Point Explanation:**
- *(Yahan newly registered routers aur startup/lifespan DB initialization ka explanation add hoga.)*

#### Slot: `frontend/src/types/` & `frontend/src/services/` *(Extended Types & API Clients)*
```ts
// TODO [Phases 2–5]: Add module TypeScript interfaces and typed fetch helpers
```
**Point-to-Point Explanation:**
- *(Yahan har module ke request/response types aur API service functions ka explanation add hoga.)*

#### Slot: `frontend/src/components/` & `frontend/src/pages/` *(UI Components, Module Views & MapLibre GIS)*
```tsx
// TODO [Phases 2–5]: Add tactical dark-mode components, Module 1–5 pages, and MapLibre GL GIS map view
```
**Point-to-Point Explanation:**
- *(Yahan reusable components, module dashboards, aur MapLibre GL map layers ka explanation add hoga.)*

