# IAF ADITI 4.0 (PS-18) — AI-Based OSINT Analysis & Monitoring Platform

Defence-grade MVP for **IAF ADITI 4.0 – Problem Statement 18: AI-Based OSINT Analysis & Monitoring System and Social Media Stacks**.

## Architecture Overview

- **Backend:** FastAPI (modular routers), Pydantic v2, SQLAlchemy 2.x ORM (SQLite for MVP; PostgreSQL/PostGIS-ready)
- **Frontend:** React + TypeScript (Vite) + Tailwind CSS + MapLibre GL + Lucide Icons
- **Local AI & Forensics:** Ollama (`llama3` / `qwen` via local HTTP with deterministic fallback), VADER Sentiment + Gazetteer NER, Pillow + NumPy + OpenCV (EXIF/GPS, ELA, 64-bit DCT pHash)

### Implemented Modules

1. **Module 1 (`m1_credibility`):** Configurable 5-factor weighted Source Credibility Engine (0–100 score), NATO Admiralty AJP-2.1 grading (`A1`–`F6`), CRUD source registry, and live weight recalculation.
2. **Module 2 (`m2_opensource`):** RSS/Atom & web URL ingestion (with offline fallback), keyword/topic watchlists, location/organization/asset entity extraction, VADER sentiment, and SHA-256 + Jaccard deduplication.
3. **Module 3 (`m3_social`):** Social media stack monitor (`Adapter Pattern` with simulated defence stream & optional live Reddit JSON feed), threat stance classification, and coordinated inauthentic behavior (CIB) amplification scoring.
4. **Module 4 (`m4_media`):** Image & video upload/URL forensics lab extracting EXIF & GPS tags, Error Level Analysis (ELA) recompression variance, OpenCV video frame probe, and 64-bit DCT pHash recycled-media detection.
5. **Module 5 (`m5_intel_gis`):** Local Ollama intelligence brief generator with `[CIT-n]` inline citations (with deterministic fallback synthesizer) and interactive **MapLibre GL** GeoJSON tactical map filtered by credibility score, topic, sector, and threat level.

---

## Quick Start

### 1. Environment Configuration (Optional)
```bash
cp .env.example .env
```

### 2. Backend Server (FastAPI)
```bash
cd backend
.\venv\Scripts\Activate.ps1   # Windows PowerShell
uvicorn app.main:app --host 127.0.0.1 --port 8000
```
- API Docs (Swagger UI): `http://127.0.0.1:8000/docs`
- Health Check: `http://127.0.0.1:8000/health`

### 3. Frontend UI (Vite + React)
```bash
cd frontend
npm install
npm run dev
```
- Platform UI: `http://localhost:5173` (or `http://127.0.0.1:5173`)
