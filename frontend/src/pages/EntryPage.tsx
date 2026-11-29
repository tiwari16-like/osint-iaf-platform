/**
 * EntryPage — MONK EYE Narrative Field product entry experience.
 * Editorial statement, Evidence Constellation, process index (01-04),
 * and module entry points.
 */
import { ArrowRight, Compass, Eye, Layers, ShieldAlert } from "lucide-react";
import { EvidenceConstellation } from "../components/EvidenceConstellation";
import type { HealthStatus, ModuleId } from "../types";

interface EntryPageProps {
  onEnter: (module?: ModuleId) => void;
  health: HealthStatus | null;
  loading: boolean;
  apiError: string | null;
}

const PROCESS_STEPS = [
  { num: "01", title: "COLLECT", desc: "Ingest RSS/Atom dispatches, media uploads, and monitored streams with SSRF and size guards." },
  { num: "02", title: "CORRELATE", desc: "Deduplicate content hashes, extract locations & assets, and cluster social narratives." },
  { num: "03", title: "VERIFY", desc: "Apply configurable 5-factor source reliability heuristics and inspect media ELA/pHash indicators." },
  { num: "04", title: "BRIEF", desc: "Synthesize citation-linked briefs with explicit evidence lineage and analyst review." },
];

const MODULE_INDEX: { id: ModuleId; code: string; name: string; role: string }[] = [
  { id: "m1", code: "M1", name: "Source Fingerprint", role: "5-factor reliability heuristic & Admiralty grading" },
  { id: "m2", code: "M2", name: "Signal River",       role: "RSS/Atom ingestion, watchlists, NER & deduplication" },
  { id: "m3", code: "M3", name: "Narrative Field",    role: "Social cluster inspection & heuristic amplification" },
  { id: "m4", code: "M4", name: "Media Lab",          role: "EXIF, SHA-256, pHash similarity & ELA indicators" },
  { id: "m5", code: "M5", name: "Briefing Table",     role: "Citation-linked briefs & MapLibre GIS layer" },
];

export function EntryPage({ onEnter, health, loading, apiError }: EntryPageProps) {
  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: "var(--me-abyss)", color: "var(--me-text)" }}
    >
      {/* Prototype disclaimer bar */}
      <div className="prototype-bar">
        LOCAL PROTOTYPE · DEMO ENVIRONMENT · OPEN-SOURCE ANALYSIS RESEARCH TOOL
      </div>

      {/* Top navigation */}
      <header
        className="px-6 py-4 flex items-center justify-between"
        style={{ borderBottom: "1px solid var(--me-border)" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="flex items-center justify-center rounded-full border"
            style={{
              width: 34,
              height: 34,
              borderColor: "var(--me-cyan)",
              background: "color-mix(in srgb, var(--me-cyan) 10%, transparent)",
            }}
          >
            <Eye size={17} style={{ color: "var(--me-cyan)" }} />
          </div>
          <div>
            <span
              className="me-mono font-bold tracking-widest uppercase block leading-none"
              style={{ fontSize: 13, color: "var(--me-text)", letterSpacing: "0.2em" }}
            >
              MONK EYE
            </span>
            <span className="me-mono text-[10px]" style={{ color: "var(--me-muted)" }}>
              IAF ADITI 4.0 · PS-18
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span
            className="me-mono text-[10px] rounded px-2 py-1"
            style={{
              color: apiError ? "var(--me-amber)" : "var(--me-cyan)",
              background: "var(--me-ink)",
              border: "1px solid var(--me-border)",
            }}
          >
            {loading
              ? "CHECKING API..."
              : apiError
              ? "BACKEND OFFLINE (UI PREVIEW)"
              : `API ${health?.status?.toUpperCase() ?? "OK"} · DB ${health?.database?.toUpperCase() ?? "OK"}`}
          </span>
          <button
            type="button"
            onClick={() => onEnter("m1")}
            className="me-btn me-btn-primary"
          >
            Enter Workspace <ArrowRight size={14} />
          </button>
        </div>
      </header>

      {/* Main editorial hero */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 space-y-12">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8 space-y-4">
            <div
              className="me-mono uppercase text-[11px]"
              style={{ color: "var(--me-cyan)", letterSpacing: "0.18em" }}
            >
              NARRATIVE FIELD · EVIDENCE CARTOGRAPHY
            </div>
            <h1
              className="me-display text-3xl sm:text-5xl leading-tight font-normal"
              style={{ color: "var(--me-text)" }}
            >
              From open signals to defensible insight.
            </h1>
            <p
              className="text-base max-w-2xl leading-relaxed"
              style={{ color: "var(--me-muted)" }}
            >
              MONK EYE organizes public-source signals into traceable evidence workflows for
              analyst review — connecting source reliability, open-source dispatches, social
              narratives, media indicators, and citation-linked briefs.
            </p>
          </div>

          <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3">
            <button
              type="button"
              onClick={() => onEnter("m1")}
              className="me-btn me-btn-primary py-2.5 px-5 text-sm"
            >
              <Compass size={15} /> Enter Analyst Workspace
            </button>
            <a
              href="#modules-overview"
              className="me-btn me-btn-ghost py-2.5 px-5 text-sm"
            >
              <Layers size={15} /> Inspect Five Analytical Modules
            </a>
          </div>
        </section>

        {/* Process index */}
        <section
          aria-label="Analytical pipeline"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {PROCESS_STEPS.map((step) => (
            <div key={step.num} className="me-panel-ink p-4 space-y-2">
              <div className="flex items-center gap-2">
                <span className="me-mono text-xs" style={{ color: "var(--me-cyan)" }}>
                  {step.num}
                </span>
                <span className="me-mono text-xs font-semibold tracking-wider" style={{ color: "var(--me-text)" }}>
                  {step.title}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--me-muted)" }}>
                {step.desc}
              </p>
            </div>
          ))}
        </section>

        {/* Signature Evidence Constellation */}
        <section aria-label="Evidence Constellation preview" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="me-display text-xl" style={{ color: "var(--me-text)" }}>
              Interactive Evidence Constellation
            </h2>
            <span className="me-mono text-[11px]" style={{ color: "var(--me-muted)" }}>
              Select any node to inspect provenance &amp; explicit links
            </span>
          </div>
          <EvidenceConstellation onSelectModule={(mod) => onEnter(mod)} />
        </section>

        {/* Five Analytical Modules */}
        <section id="modules-overview" className="space-y-4">
          <h2 className="me-display text-xl" style={{ color: "var(--me-text)" }}>
            Five Analytical Modules
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            {MODULE_INDEX.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onEnter(m.id)}
                className="me-panel-ink p-4 text-left hover:border-[#70D6D0] me-transition flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <span className="me-mono text-[10px]" style={{ color: "var(--me-cyan)" }}>
                    {m.code}
                  </span>
                  <div className="text-sm font-semibold" style={{ color: "var(--me-text)" }}>
                    {m.name}
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--me-muted)" }}>
                    {m.role}
                  </p>
                </div>
                <span className="me-mono text-[10px] inline-flex items-center gap-1" style={{ color: "var(--me-cyan)" }}>
                  Open <ArrowRight size={10} />
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Responsible Analysis Notice */}
        <section
          className="me-panel-ink p-4 flex items-start gap-3"
          style={{ borderColor: "color-mix(in srgb, var(--me-amber) 35%, var(--me-border))" }}
        >
          <ShieldAlert size={18} className="shrink-0 mt-0.5" style={{ color: "var(--me-amber)" }} />
          <div className="text-xs space-y-1" style={{ color: "var(--me-muted)" }}>
            <div className="font-semibold" style={{ color: "var(--me-amber)" }}>
              Responsible Analysis &amp; Prototype Boundaries
            </div>
            <p>
              MONK EYE is an open-source research prototype. Credibility scores, sentiment polarity,
              coordination indicators, and media ELA/pHash checks are heuristic signals that require
              human analyst verification — never automated proof of truth or manipulation. Do not
              submit classified, confidential, or operationally restricted information.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
