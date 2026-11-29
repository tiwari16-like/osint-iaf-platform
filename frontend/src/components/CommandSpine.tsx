/**
 * CommandSpine — compact vertical navigation rail for MONK EYE workspace.
 * Keyboard accessible, collapse/expand, module tags, alert badge.
 */
import { ChevronLeft, ChevronRight, Eye } from "lucide-react";
import type { ModuleId } from "../types";

interface CommandSpineProps {
  activeModule: ModuleId;
  onNavigate: (module: ModuleId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  criticalAlerts: number;
  onBackToEntry: () => void;
}

const MODULES: {
  id: ModuleId;
  code: string;
  label: string;
  abbr: string;
}[] = [
  { id: "m1", code: "01", label: "Source Fingerprint",    abbr: "M1" },
  { id: "m2", code: "02", label: "Signal River",          abbr: "M2" },
  { id: "m3", code: "03", label: "Narrative Field",       abbr: "M3" },
  { id: "m4", code: "04", label: "Media Lab",             abbr: "M4" },
  { id: "m5", code: "05", label: "Briefing Table",        abbr: "M5" },
];

export function CommandSpine({
  activeModule,
  onNavigate,
  collapsed,
  onToggleCollapse,
  criticalAlerts,
  onBackToEntry,
}: CommandSpineProps) {
  return (
    <nav
      aria-label="Module navigation"
      className="command-spine flex flex-col py-4 relative"
      style={{ width: collapsed ? 56 : 200 }}
    >
      {/* Logo area */}
      <div
        className="flex items-center gap-2.5 px-3 mb-5 cursor-pointer"
        onClick={onBackToEntry}
        role="button"
        tabIndex={0}
        aria-label="Back to entry page"
        onKeyDown={(e) => e.key === "Enter" && onBackToEntry()}
      >
        {/* Iris mark */}
        <div
          className="shrink-0 flex items-center justify-center rounded-full border"
          style={{
            width: 32,
            height: 32,
            borderColor: "var(--me-cyan)",
            background: "color-mix(in srgb, var(--me-cyan) 10%, transparent)",
          }}
        >
          <Eye size={16} style={{ color: "var(--me-cyan)" }} />
        </div>
        {!collapsed && (
          <div>
            <div
              className="font-bold leading-none tracking-widest uppercase"
              style={{ fontSize: 11, color: "var(--me-cyan)", letterSpacing: "0.18em" }}
            >
              MONK EYE
            </div>
            <div
              className="leading-none mt-0.5"
              style={{ fontSize: 9, color: "var(--me-muted)", letterSpacing: "0.08em" }}
            >
              OSINT PLATFORM
            </div>
          </div>
        )}
      </div>

      {/* Module nav items */}
      <div className="flex-1 space-y-0.5 px-1.5">
        {MODULES.map((mod) => {
          const isActive = activeModule === mod.id;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => onNavigate(mod.id)}
              title={collapsed ? `${mod.code} ${mod.label}` : undefined}
              aria-label={`${mod.label} module`}
              aria-current={isActive ? "page" : undefined}
              className="w-full flex items-center gap-2.5 rounded-lg px-2 py-2 text-left me-transition"
              style={{
                background: isActive
                  ? "color-mix(in srgb, var(--me-cyan) 12%, var(--me-panel))"
                  : "transparent",
                borderLeft: isActive
                  ? "2px solid var(--me-cyan)"
                  : "2px solid transparent",
                color: isActive ? "var(--me-cyan)" : "var(--me-muted)",
              }}
            >
              <span
                className="me-mono shrink-0 text-center"
                style={{ fontSize: 10, width: 24, letterSpacing: "0.08em" }}
              >
                {mod.abbr}
              </span>
              {!collapsed && (
                <span style={{ fontSize: 12, fontWeight: isActive ? 600 : 400 }}>
                  {mod.label}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Critical alert badge */}
      {criticalAlerts > 0 && (
        <div
          className="mx-2 my-2 rounded px-2 py-1.5 text-center"
          style={{
            background: "color-mix(in srgb, var(--me-vermil) 12%, var(--me-panel))",
            border: "1px solid color-mix(in srgb, var(--me-vermil) 35%, transparent)",
          }}
        >
          <span className="me-mono" style={{ fontSize: 10, color: "var(--me-vermil)" }}>
            {!collapsed ? `${criticalAlerts} CRITICAL` : criticalAlerts}
          </span>
        </div>
      )}

      {/* Collapse toggle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
        className="mx-auto mt-2 flex items-center justify-center rounded-lg p-1.5 me-transition"
        style={{
          color: "var(--me-muted)",
          border: "1px solid var(--me-border)",
          background: "transparent",
        }}
      >
        {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
      </button>
    </nav>
  );
}
