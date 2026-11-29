/**
 * EvidenceConstellation — MONK EYE's signature interactive SVG evidence graph.
 * Shows relationships between Sources, Claims/Articles, Entities, Narratives,
 * Media Evidence, and Events. Labelled as SYNTHETIC INTERFACE PREVIEW when
 * displaying illustrative topology.
 */
import { useMemo, useState } from "react";
import type { ModuleId } from "../types";

export type ConstellationNodeType =
  | "source"
  | "claim"
  | "entity"
  | "narrative"
  | "media"
  | "event";

export interface ConstellationNode {
  id: string;
  type: ConstellationNodeType;
  label: string;
  sublabel: string;
  module: ModuleId;
  x: number;
  y: number;
  detail: string;
  provenance: string;
}

export interface ConstellationEdge {
  from: string;
  to: string;
  relation: string;
}

const NODE_META: Record<
  ConstellationNodeType,
  { color: string; label: string; shape: "circle" | "diamond" | "hex" }
> = {
  source:    { color: "#70D6D0", label: "Source",         shape: "circle" },
  claim:     { color: "#7C9FCB", label: "Claim / Signal", shape: "circle" },
  entity:    { color: "#9AA9B8", label: "Entity",         shape: "diamond" },
  narrative: { color: "#E9B66B", label: "Narrative",      shape: "hex" },
  media:     { color: "#E47761", label: "Media Evidence", shape: "diamond" },
  event:     { color: "#70D6D0", label: "Event / GIS",    shape: "hex" },
};

const SAMPLE_NODES: ConstellationNode[] = [
  {
    id: "src-pib",
    type: "source",
    label: "PIB India",
    sublabel: "Admiralty A2 · 86/100",
    module: "m1",
    x: 130,
    y: 95,
    detail: "Official government press information domain assessed via 5-factor reliability heuristic.",
    provenance: "M1 Sample Registry (pib.gov.in)",
  },
  {
    id: "src-mirror",
    type: "source",
    label: "ShadowPulse Mirror",
    sublabel: "Admiralty E5 · 24/100",
    module: "m1",
    x: 135,
    y: 265,
    detail: "Low-transparency mirror domain with uncorroborated claims and missing editorial provenance.",
    provenance: "M1 Sample Registry (shadowpulse-alerts.example)",
  },
  {
    id: "clm-airlift",
    type: "claim",
    label: "Leh Airlift Drill",
    sublabel: "Routine · +0.34 sentiment",
    module: "m2",
    x: 325,
    y: 80,
    detail: "Open-source dispatch documenting scheduled winter logistics air-bridge exercise into Leh airfield.",
    provenance: "M2 Seeded Dispatch (seeded_fallback)",
  },
  {
    id: "clm-gnss",
    type: "claim",
    label: "Tezpur GNSS Claim",
    sublabel: "Uncorroborated · -0.62",
    module: "m2",
    x: 330,
    y: 255,
    detail: "Single-source rumor claiming widespread GNSS jamming; no aviation or telecom corroboration.",
    provenance: "M2 Seeded Dispatch (seeded_fallback)",
  },
  {
    id: "ent-leh",
    type: "entity",
    label: "Leh / Ladakh",
    sublabel: "Location · Northern Sector",
    module: "m2",
    x: 495,
    y: 130,
    detail: "Extracted geographic entity linking airlift dispatches, imagery baselines, and GIS markers.",
    provenance: "M2 NER / Geo-Context",
  },
  {
    id: "nar-cib",
    type: "narrative",
    label: "Amplified Rumor Burst",
    sublabel: "Heuristic CIB indicator",
    module: "m3",
    x: 495,
    y: 275,
    detail: "Simulated social cluster showing rapid copy-pasta repost cadence requiring analyst verification.",
    provenance: "M3 SIMULATED DATA",
  },
  {
    id: "med-convoy",
    type: "media",
    label: "Convoy Composite",
    sublabel: "ELA 71.8 · Review Req.",
    module: "m4",
    x: 660,
    y: 230,
    detail: "Sample image record showing editing software header and elevated ELA variance indicators.",
    provenance: "M4 Sample Forensics",
  },
  {
    id: "evt-brief",
    type: "event",
    label: "Northern Sector Brief",
    sublabel: "Citation-linked synthesis",
    module: "m5",
    x: 675,
    y: 95,
    detail: "Analyst-reviewed brief combining high-credibility dispatches with explicit uncertainty notes.",
    provenance: "M5 Briefing Table",
  },
];

const SAMPLE_EDGES: ConstellationEdge[] = [
  { from: "src-pib", to: "clm-airlift", relation: "published by" },
  { from: "src-mirror", to: "clm-gnss", relation: "originates from" },
  { from: "clm-airlift", to: "ent-leh", relation: "mentions location" },
  { from: "clm-airlift", to: "evt-brief", relation: "cited in brief" },
  { from: "clm-gnss", to: "nar-cib", relation: "amplified in narrative" },
  { from: "nar-cib", to: "med-convoy", relation: "attaches media" },
  { from: "ent-leh", to: "evt-brief", relation: "mapped to sector" },
];

interface EvidenceConstellationProps {
  onSelectModule?: (module: ModuleId) => void;
  compact?: boolean;
}

export function EvidenceConstellation({
  onSelectModule,
  compact = false,
}: EvidenceConstellationProps) {
  const [selectedId, setSelectedId] = useState<string>("clm-airlift");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<ConstellationNodeType | "all">("all");

  const visibleNodes = useMemo(
    () =>
      typeFilter === "all"
        ? SAMPLE_NODES
        : SAMPLE_NODES.filter((n) => n.type === typeFilter),
    [typeFilter]
  );

  const visibleIds = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);

  const activeFocusId = hoveredId ?? selectedId;

  const connectedIds = useMemo(() => {
    const set = new Set<string>([activeFocusId]);
    for (const edge of SAMPLE_EDGES) {
      if (edge.from === activeFocusId) set.add(edge.to);
      if (edge.to === activeFocusId) set.add(edge.from);
    }
    return set;
  }, [activeFocusId]);

  const selectedNode =
    SAMPLE_NODES.find((n) => n.id === selectedId) ?? SAMPLE_NODES[0];

  const relatedEdges = SAMPLE_EDGES.filter(
    (e) => e.from === selectedNode.id || e.to === selectedNode.id
  );

  return (
    <div
      className="me-panel-ink overflow-hidden"
      style={{ borderColor: "var(--me-border)" }}
    >
      {/* Top bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
        style={{ borderBottom: "1px solid var(--me-border)" }}
      >
        <div className="flex items-center gap-2.5">
          <span
            className="me-mono uppercase"
            style={{ fontSize: 10, color: "var(--me-cyan)", letterSpacing: "0.14em" }}
          >
            Evidence Constellation
          </span>
          <span className="simdata-label">SYNTHETIC INTERFACE PREVIEW</span>
        </div>

        {/* Filter pills */}
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter graph nodes">
          <button
            type="button"
            onClick={() => setTypeFilter("all")}
            className="me-mono rounded px-2 py-0.5 text-[10px] me-transition"
            style={{
              background: typeFilter === "all" ? "color-mix(in srgb, var(--me-cyan) 18%, transparent)" : "transparent",
              color: typeFilter === "all" ? "var(--me-cyan)" : "var(--me-muted)",
              border: `1px solid ${typeFilter === "all" ? "var(--me-cyan)" : "var(--me-border)"}`,
            }}
          >
            ALL
          </button>
          {(Object.keys(NODE_META) as ConstellationNodeType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className="me-mono rounded px-2 py-0.5 text-[10px] uppercase me-transition"
              style={{
                background: typeFilter === t ? "color-mix(in srgb, var(--me-cyan) 15%, transparent)" : "transparent",
                color: typeFilter === t ? NODE_META[t].color : "var(--me-muted)",
                border: `1px solid ${typeFilter === t ? NODE_META[t].color : "var(--me-border)"}`,
              }}
            >
              {NODE_META[t].label.split(" ")[0]}
            </button>
          ))}
        </div>
      </div>

      <div className={`grid grid-cols-1 ${compact ? "lg:grid-cols-12" : "lg:grid-cols-12"}`}>
        {/* SVG Canvas */}
        <div className="lg:col-span-8 relative" style={{ background: "var(--me-abyss)" }}>
          <svg
            viewBox="0 0 800 350"
            className="w-full h-auto block"
            role="img"
            aria-label="Interactive Evidence Constellation graph showing sample relationships between sources, claims, entities, narratives, media, and events"
          >
            <defs>
              <pattern id="me-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path
                  d="M 40 0 L 0 0 0 40"
                  fill="none"
                  stroke="#263544"
                  strokeWidth="0.5"
                  strokeOpacity="0.35"
                />
              </pattern>
            </defs>
            <rect width="800" height="350" fill="url(#me-grid)" />

            {/* Edges */}
            {SAMPLE_EDGES.map((edge) => {
              if (!visibleIds.has(edge.from) || !visibleIds.has(edge.to)) return null;
              const a = SAMPLE_NODES.find((n) => n.id === edge.from);
              const b = SAMPLE_NODES.find((n) => n.id === edge.to);
              if (!a || !b) return null;
              const isHighlighted =
                edge.from === activeFocusId || edge.to === activeFocusId;
              const mx = (a.x + b.x) / 2;
              const my = (a.y + b.y) / 2;
              return (
                <g key={`${edge.from}-${edge.to}`}>
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={isHighlighted ? "#70D6D0" : "#263544"}
                    strokeWidth={isHighlighted ? 1.8 : 1}
                    strokeDasharray={edge.relation.includes("amplified") ? "4 3" : undefined}
                    strokeOpacity={isHighlighted ? 0.9 : 0.65}
                  />
                  {isHighlighted && (
                    <text
                      x={mx}
                      y={my - 6}
                      textAnchor="middle"
                      fill="#9AA9B8"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      {edge.relation}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Nodes */}
            {visibleNodes.map((node) => {
              const meta = NODE_META[node.type];
              const isSelected = node.id === selectedId;
              const isConnected = connectedIds.has(node.id);
              const opacity = activeFocusId ? (isConnected ? 1 : 0.35) : 1;

              return (
                <g
                  key={node.id}
                  className="constellation-node"
                  tabIndex={0}
                  role="button"
                  aria-label={`${meta.label}: ${node.label} (${node.sublabel})`}
                  opacity={opacity}
                  onClick={() => setSelectedId(node.id)}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(node.id)}
                  onBlur={() => setHoveredId(null)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedId(node.id);
                    }
                  }}
                >
                  {isSelected && (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={24}
                      fill="none"
                      stroke={meta.color}
                      strokeWidth={1.2}
                      strokeDasharray="3 3"
                    />
                  )}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={14}
                    fill="#101923"
                    stroke={meta.color}
                    strokeWidth={isSelected ? 2.2 : 1.4}
                  />
                  <circle cx={node.x} cy={node.y} r={4} fill={meta.color} />
                  <text
                    x={node.x}
                    y={node.y + 28}
                    textAnchor="middle"
                    fill="#E8EEF3"
                    fontSize="11"
                    fontWeight={isSelected ? "600" : "400"}
                  >
                    {node.label}
                  </text>
                  <text
                    x={node.x}
                    y={node.y + 41}
                    textAnchor="middle"
                    fill="#9AA9B8"
                    fontSize="9"
                    fontFamily="monospace"
                  >
                    {node.sublabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Context Inspector */}
        <aside
          className="lg:col-span-4 p-4 flex flex-col justify-between gap-4"
          style={{
            background: "var(--me-ink)",
            borderLeft: "1px solid var(--me-border)",
          }}
          aria-label="Selected evidence node inspector"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span
                className="me-mono uppercase rounded px-2 py-0.5 text-[10px]"
                style={{
                  color: NODE_META[selectedNode.type].color,
                  background: `color-mix(in srgb, ${NODE_META[selectedNode.type].color} 12%, transparent)`,
                  border: `1px solid color-mix(in srgb, ${NODE_META[selectedNode.type].color} 35%, transparent)`,
                }}
              >
                {NODE_META[selectedNode.type].label}
              </span>
              <span className="me-mono text-[10px]" style={{ color: "var(--me-muted)" }}>
                {selectedNode.module.toUpperCase()}
              </span>
            </div>

            <div>
              <h3 className="text-sm font-semibold" style={{ color: "var(--me-text)" }}>
                {selectedNode.label}
              </h3>
              <p className="me-mono text-[11px] mt-0.5" style={{ color: "var(--me-cyan)" }}>
                {selectedNode.sublabel}
              </p>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: "var(--me-muted)" }}>
              {selectedNode.detail}
            </p>

            <div className="space-y-1.5 pt-2" style={{ borderTop: "1px solid var(--me-border)" }}>
              <div className="me-mono text-[10px] uppercase" style={{ color: "var(--me-muted)" }}>
                Provenance
              </div>
              <div className="me-mono text-[11px]" style={{ color: "var(--me-text)" }}>
                {selectedNode.provenance}
              </div>
            </div>

            {relatedEdges.length > 0 && (
              <div className="space-y-1.5 pt-2" style={{ borderTop: "1px solid var(--me-border)" }}>
                <div className="me-mono text-[10px] uppercase" style={{ color: "var(--me-muted)" }}>
                  Explicit Links ({relatedEdges.length})
                </div>
                <ul className="space-y-1 text-[11px]">
                  {relatedEdges.map((e) => {
                    const otherId = e.from === selectedNode.id ? e.to : e.from;
                    const other = SAMPLE_NODES.find((n) => n.id === otherId);
                    if (!other) return null;
                    return (
                      <li key={`${e.from}-${e.to}`}>
                        <button
                          type="button"
                          onClick={() => setSelectedId(other.id)}
                          className="text-left hover:underline"
                          style={{ color: "var(--me-blue)" }}
                        >
                          {e.relation} → {other.label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {onSelectModule && (
            <button
              type="button"
              onClick={() => onSelectModule(selectedNode.module)}
              className="me-btn me-btn-primary w-full"
            >
              Inspect in {selectedNode.module.toUpperCase()} Workspace
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
