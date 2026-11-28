import {
  AlertOctagon,
  Camera,
  Cpu,
  FileText,
  Globe2,
  Newspaper,
  Radio,
  ShieldCheck,
} from "lucide-react";
import type { CommandDashboard, PageId } from "../types";

interface DashboardProps {
  dashboard: CommandDashboard | null;
  loading: boolean;
  onNavigate: (page: PageId) => void;
}

export function Dashboard({ dashboard, loading, onNavigate }: DashboardProps) {
  if (loading && !dashboard) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-8 text-sm text-slate-400">
        Synchronizing Joint OSINT Command telemetry...
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-6 text-sm text-amber-300">
        Command telemetry unavailable. Ensure FastAPI backend is running on port 8000.
      </div>
    );
  }

  const cards: {
    label: string;
    value: string;
    sub: string;
    icon: React.ReactNode;
    page: PageId;
    accent: string;
  }[] = [
    {
      label: "M1 · Monitored Sources",
      value: `${dashboard.monitored_sources}`,
      sub: `${dashboard.high_trust_sources} High-Trust (Admiralty A/B)`,
      icon: <ShieldCheck className="h-4 w-4 text-emerald-400" />,
      page: "credibility",
      accent: "hover:border-emerald-500/50",
    },
    {
      label: "M2 · Open-Source Dispatches",
      value: `${dashboard.osint_articles}`,
      sub: `${dashboard.unique_articles} unique after deduplication`,
      icon: <Newspaper className="h-4 w-4 text-sky-400" />,
      page: "feed",
      accent: "hover:border-sky-500/50",
    },
    {
      label: "M3 · Social Signals",
      value: `${dashboard.social_signals}`,
      sub: `${dashboard.critical_social_alerts} Critical CIB alerts`,
      icon: <Radio className="h-4 w-4 text-rose-400" />,
      page: "feed",
      accent: "hover:border-rose-500/50",
    },
    {
      label: "M4 · Media Forensics",
      value: `${dashboard.media_inspections}`,
      sub: `${dashboard.flagged_media_count} high/critical risk frames`,
      icon: <Camera className="h-4 w-4 text-amber-400" />,
      page: "media",
      accent: "hover:border-amber-500/50",
    },
    {
      label: "M5 · Tactical GIS Events",
      value: `${dashboard.gis_events_count}`,
      sub: "GeoJSON markers across sectors",
      icon: <Globe2 className="h-4 w-4 text-cyan-400" />,
      page: "gis",
      accent: "hover:border-cyan-500/50",
    },
    {
      label: "M5 · Intel Briefs",
      value: `${dashboard.briefs_generated}`,
      sub: dashboard.ollama_online ? "Ollama LLM Online" : "Fallback Citation Engine Ready",
      icon: <FileText className="h-4 w-4 text-indigo-400" />,
      page: "reports",
      accent: "hover:border-indigo-500/50",
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => onNavigate(card.page)}
            className={`text-left rounded-xl border border-slate-800 bg-slate-900/80 p-5 transition ${card.accent}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {card.label}
              </span>
              {card.icon}
            </div>
            <p className="mt-2 text-3xl font-bold text-white">{card.value}</p>
            <p className="mt-1 text-xs text-slate-400">{card.sub}</p>
          </button>
        ))}
      </div>

      {/* Priority Alerts + Pipeline Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <AlertOctagon className="h-4 w-4 text-rose-400" />
              High-Priority Threat &amp; Forensic Alerts
            </h3>
            <span className="text-xs text-slate-400">Modules 3 &amp; 4</span>
          </div>

          <div className="space-y-3">
            {dashboard.recent_alerts.map((alert) => (
              <div
                key={alert.id}
                className="rounded-lg border border-slate-800 bg-slate-950/70 p-4 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-sky-300">{alert.module}</span>
                  <span className="rounded-full bg-rose-500/15 border border-rose-500/40 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                    {alert.severity}
                  </span>
                </div>
                <p className="text-sm font-semibold text-white">{alert.title}</p>
                <p className="text-xs text-slate-400 leading-relaxed">{alert.detail}</p>
              </div>
            ))}
            {dashboard.recent_alerts.length === 0 && (
              <p className="text-xs text-slate-500 py-4">No critical alerts currently active.</p>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Cpu className="h-4 w-4 text-sky-400" />
            5-Module Defence OSINT Pipeline
          </h3>
          <ol className="space-y-3 text-xs">
            <li className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <span className="font-semibold text-emerald-300">1. Source Credibility Engine:</span>{" "}
              <span className="text-slate-400">
                Normalizes 5 analyst-configurable weights and assigns NATO AJP-2.1 Admiralty codes.
              </span>
            </li>
            <li className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <span className="font-semibold text-sky-300">2. Open-Source News &amp; NLP:</span>{" "}
              <span className="text-slate-400">
                Ingests RSS/URLs, matches watchlists, extracts locations/assets, and deduplicates.
              </span>
            </li>
            <li className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <span className="font-semibold text-rose-300">3. Social Stack &amp; CIB:</span>{" "}
              <span className="text-slate-400">
                Scores VADER/stance polarity and flags copy-pasta bot amplification bursts.
              </span>
            </li>
            <li className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <span className="font-semibold text-amber-300">4. Image &amp; Video Forensics:</span>{" "}
              <span className="text-slate-400">
                Extracts EXIF/GPS, computes ELA splicing score, and detects recycled media via 64-bit pHash.
              </span>
            </li>
            <li className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <span className="font-semibold text-indigo-300">5. Local LLM Briefs &amp; GIS:</span>{" "}
              <span className="text-slate-400">
                Plots verified events on MapLibre GL and produces cited briefs via Ollama or fallback.
              </span>
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}
