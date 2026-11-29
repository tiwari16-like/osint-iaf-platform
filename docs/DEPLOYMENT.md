# MONK EYE — Deployment Runbook

## Recommended Architecture (Vercel Frontend + Docker Backend)

MONK EYE consists of:
1. **Frontend (`frontend/`)**: React 18 + TypeScript + Vite SPA. Ideal for **Vercel** (`frontend/vercel.json` is pre-configured with SPA rewrites).
2. **Backend (`backend/`)**: FastAPI + SQLAlchemy + SQLite + Pillow/OpenCV-headless. Because it uses persistent SQLite storage, multipart media processing, and OpenCV, deploy it on a **Docker-capable PaaS** (e.g., Render, Railway, Fly.io, or a VM with Docker Compose) rather than Vercel serverless functions.

---

## 1. Deploy Frontend to Vercel

1. In Vercel, import the repository and set **Root Directory** to `osint-iaf-platform/frontend`.
2. Build settings (auto-detected from `frontend/vercel.json`):
   - Build Command: `npm run build`
   - Output Directory: `dist`
3. Add Environment Variable in Vercel:
   - `VITE_API_BASE_URL` = `https://YOUR-BACKEND-DOMAIN` (no trailing slash, **never** put secrets here).
4. Deploy. `frontend/vercel.json` handles SPA route rewrites to `/index.html`.

---

## 2. Deploy Backend via Docker

### Provider-Neutral Docker Build & Run
```bash
docker build -t monk-eye-backend:latest .
docker run -d \
  -p 8000:8000 \
  -v monk_eye_data:/data \
  -e APP_ENV=production \
  -e DATABASE_URL=sqlite:////data/monk_eye.db \
  -e SEED_DEMO_DATA=false \
  -e CORS_ORIGINS=https://YOUR-VERCEL-APP.vercel.app \
  -e N8N_CHAT_ENABLED=false \
  monk-eye-backend:latest
```

### Local Production-Like Smoke Test (Docker Compose)
```bash
docker compose up --build
```

---

## 3. Environment Variables Matrix

| Variable | Scope | Required | Example / Default |
|---|---|---|---|
| `APP_ENV` | Server-only | Yes | `production` |
| `PORT` | Server-only | Platform-injected | `8000` |
| `DATABASE_URL` | Server-only | Yes | `sqlite:////data/monk_eye.db` |
| `SEED_DEMO_DATA` | Server-only | Yes | `false` (or `true` for demo) |
| `CORS_ORIGINS` | Server-only | Yes | `https://your-app.vercel.app` |
| `OLLAMA_BASE_URL` | Server-only | Optional | Leave blank in cloud |
| `N8N_CHAT_ENABLED` | Server-only | Optional | `false` until n8n ready |
| `N8N_CHAT_WEBHOOK_URL` | Server-only | If chat enabled | Production n8n Chat URL |
| `N8N_CHAT_BASIC_AUTH_USERNAME` | Server-only | Recommended | Basic Auth user |
| `N8N_CHAT_BASIC_AUTH_PASSWORD` | Server-only | Recommended | Basic Auth password |
| `VITE_API_BASE_URL` | Public build-time | Yes (split host) | `https://your-api-domain` |

---

## 4. Post-Deployment Verification

```bash
curl -fsS https://YOUR-BACKEND-DOMAIN/health
curl -fsS https://YOUR-BACKEND-DOMAIN/ready
curl -fsS https://YOUR-BACKEND-DOMAIN/api/v1/assistant/status
curl -fsS https://YOUR-BACKEND-DOMAIN/api/v1/credibility/sources
```

## 5. Rollback

- **Vercel**: Promote the previous known-good deployment in the Vercel Dashboard.
- **Docker/PaaS**: Redeploy the previous container image tag or Git commit.
- **SQLite**: Back up `/data/monk_eye.db` before schema changes.
