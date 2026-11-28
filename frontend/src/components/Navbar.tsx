import { Activity, AlertTriangle, Cpu, Database, RefreshCw } from "lucide-react";
import type { HealthStatus, OllamaStatus, PageId } from "../types";

interface NavbarProps {
  activePage: PageId;
  health: HealthStatus | null;
  ollama: OllamaStatus | null;
  apiError: string | null;
  onRefresh: () => void;
}

const PAGE_TITLES: Record<PageId, { title: string; subtitle: string }> = {
  dashboard: {
    title: "Joint OSINT Command Dashboard",
    subtitle: "Unified multi-source intelligence posture across Modules 1–5",
  },
  credibility: {
    title: "Module 1 · Source Credibility & Admiralty Grading",
    subtitle: "Configurable 5-factor weighted scoring engine & NATO AJP-2.1 trust matrix",
  },
  feed: {
    title: "Modules 2 & 3 · Open-Source Ingestion & Social Media Stack",
    subtitle: "RSS/URL entity extraction, deduplication, VADER sentiment & CIB detection",
  },
  media: {
    title: "Module 4 · Image & Video Forensics Lab",
    subtitle: "EXIF/GPS extraction, Error Level Analysis (ELA) & 64-bit pHash recycled-media check",
  },
  gis: {
    title: "Module 5 · Tactical GIS Operations Map",
    subtitle: "Interactive MapLibre GL spatial intelligence filtered by credibility & topic",
  },
  reports: {
    title: "Module 5 · Local LLM Intelligence Briefs",
    subtitle: "Ollama Llama 3 / Qwen synthesis with verifiable [CIT-n] source citations",
  },
};

export function Navbar({ activePage, health, ollama, apiError, onRefresh }: NavbarProps) {
  const meta = PAGE_TITLES[activePage];

  return (
    <header className="border-b border-slate-800/90 bg-slate-900/60 backdrop-blur px-6 py-4 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="text-lg font-bold text-white tracking-tight">{meta.title}</h2>
        <p className="text-xs text-slate-400">{meta.subtitle}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 text-xs">
        <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5">
          <Activity className="h-3.5 w-3.5 text-slate-400" />
          <span className="text-slate-400">API:</span>
          {health ? (
            <span className="font-semibold text-emerald-400">{health.status.toUpperCase()}</span>
          ) : (
            <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
              <AlertTriangle className="h-3 w-3" /> OFFLINE
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5">
          <Database className="h-3.5 w-3.5 text-slate-400" />
          <span className="text-slate-400">DB:</span>
          <span className="font-medium text-slate-200">
            {health?.database === "connected" ? "SQLite OK" : "Check"}
          </span>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5">
          <Cpu className="h-3.5 w-3.5 text-slate-400" />
          <span className="text-slate-400">LLM:</span>
          {ollama?.online ? (
            <span className="font-semibold text-sky-400">Ollama Online</span>
          ) : (
            <span className="font-medium text-amber-300">Fallback Ready</span>
          )}
        </div>

        <button
          type="button"
          onClick={onRefresh}
          title="Refresh system status"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 px-3 py-1.5 text-slate-200 transition"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Sync
        </button>
      </div>

      {apiError && (
        <div className="w-full rounded-lg border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-300">
          Backend notice: {apiError}
        </div>
      )}
    </header>
  );
}
