/**
 * ContextHeader — slim top header showing module context, system health, and API status.
 */
import { RefreshCw } from "lucide-react";
import type { HealthStatus, ModuleId, OllamaStatus } from "../types";

interface ContextHeaderProps {
  activeModule: ModuleId;
  health: HealthStatus | null;
  ollama: OllamaStatus | null;
  apiError: string | null;
  onRefresh: () => void;
}

const MODULE_LABELS: Record<ModuleId, { code: string; name: string }> = {
  m1: { code: "01", name: "Source Fingerprint" },
  m2: { code: "02", name: "Signal River" },
  m3: { code: "03", name: "Narrative Field" },
  m4: { code: "04", name: "Media Lab" },
  m5: { code: "05", name: "Briefing Table" },
};

export function ContextHeader({
  activeModule,
  health,
  ollama,
  apiError,
  onRefresh,
}: ContextHeaderProps) {
  const mod = MODULE_LABELS[activeModule];
  const dbOk = health?.database === "connected";
  const backendOk = !apiError && health?.status === "ok";

  return (
    <header
      className="flex items-center justify-between gap-4 px-4 py-2.5 shrink-0"
      style={{
        background: "var(--me-ink)",
        borderBottom: "1px solid var(--me-border)",
        minHeight: 44,
      }}
    >
      {/* Module context */}
      <div className="flex items-center gap-3 min-w-0">
        <span
          className="me-mono shrink-0"
          style={{ fontSize: 10, color: "var(--me-muted)", letterSpacing: "0.1em" }}
        >
          MODULE {mod.code}
        </span>
        <span
          className="font-semibold truncate"
          style={{ fontSize: 13, color: "var(--me-text)" }}
        >
          {mod.name}
        </span>
      </div>

      {/* System status pills */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Backend status */}
        <StatusPill
          label={backendOk ? "API" : "API OFFLINE"}
          ok={backendOk}
          title={apiError ?? "Backend connected"}
        />

        {/* DB status */}
        {health && (
          <StatusPill
            label={dbOk ? "DB" : "DB ERR"}
            ok={dbOk}
            title={`Database: ${health.database}`}
          />
        )}

        {/* Ollama status */}
        {ollama && (
          <StatusPill
            label={ollama.online ? "LLM" : "FALLBACK"}
            ok={ollama.online}
            title={ollama.mode_label}
          />
        )}

        {/* Refresh */}
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh system status"
          className="p-1.5 rounded me-transition"
          style={{
            color: "var(--me-muted)",
            border: "1px solid var(--me-border)",
            background: "transparent",
          }}
        >
          <RefreshCw size={12} />
        </button>
      </div>
    </header>
  );
}

function StatusPill({
  label,
  ok,
  title,
}: {
  label: string;
  ok: boolean;
  title?: string;
}) {
  return (
    <span
      title={title}
      className="me-mono inline-flex items-center gap-1 rounded px-2 py-0.5"
      style={{
        fontSize: 9,
        letterSpacing: "0.1em",
        color: ok ? "var(--me-cyan)" : "var(--me-vermil)",
        background: ok
          ? "color-mix(in srgb, var(--me-cyan) 10%, transparent)"
          : "color-mix(in srgb, var(--me-vermil) 10%, transparent)",
        border: `1px solid ${ok ? "color-mix(in srgb, var(--me-cyan) 30%, transparent)" : "color-mix(in srgb, var(--me-vermil) 30%, transparent)"}`,
      }}
    >
      <span
        className="rounded-full"
        style={{
          width: 5,
          height: 5,
          background: ok ? "var(--me-cyan)" : "var(--me-vermil)",
          display: "inline-block",
        }}
      />
      {label}
    </span>
  );
}
