/**
 * M5 — THE BRIEFING TABLE
 * Two-part editorial composition: evidence-backed intelligence brief
 * (Local Ollama or Deterministic Fallback) paired with MapLibre GL GIS context.
 */
import { FormEvent, useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { Cpu, Download, Globe2, Sparkles } from "lucide-react";
import {
  fetchGisGeoJson,
  fetchIntelBriefs,
  generateIntelBrief,
} from "../services/api";
import type {
  CommandDashboard,
  GisFeature,
  GisGeoJsonResponse,
  IntelBrief,
  OllamaStatus,
} from "../types";

interface BriefingTableProps {
  ollama: OllamaStatus | null;
  dashboard: CommandDashboard | null;
}

const BASE_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [
    {
      id: "dark-backdrop",
      type: "background",
      paint: { "background-color": "#080D14" },
    },
    {
      id: "osm-tiles",
      type: "raster",
      source: "osm",
      paint: {
        "raster-opacity": 0.4,
        "raster-saturation": -0.8,
        "raster-brightness-max": 0.5,
      },
    },
  ],
};

export function BriefingTable({ ollama }: BriefingTableProps) {
  // Briefs state
  const [briefs, setBriefs] = useState<IntelBrief[]>([]);
  const [selectedBrief, setSelectedBrief] = useState<IntelBrief | null>(null);
  const [generating, setGenerating] = useState(false);

  const [title, setTitle] = useState("");
  const [sector, setSector] = useState("All Sectors");
  const [topic, setTopic] = useState("All Topics");
  const [minCred, setMinCred] = useState(50);

  // GIS state
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [geoData, setGeoData] = useState<GisGeoJsonResponse | null>(null);
  const [selectedPin, setSelectedPin] = useState<GisFeature | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const [bList, gData] = await Promise.all([
        fetchIntelBriefs(),
        fetchGisGeoJson({ min_credibility: minCred, sector, topic }),
      ]);
      setBriefs(bList);
      if (bList.length > 0 && !selectedBrief) {
        setSelectedBrief(bList[0]);
      }
      setGeoData(gData);
      if (gData.features.length > 0 && !selectedPin) {
        setSelectedPin(gData.features[0]);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load briefing table data");
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minCred, sector, topic]);

  // Initialize MapLibre
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    try {
      const map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: BASE_STYLE,
        center: [78.9629, 23.5937],
        zoom: 4.0,
      });
      map.addControl(new maplibregl.NavigationControl(), "top-right");

      map.on("load", () => {
        map.addSource("osint-events", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addLayer({
          id: "osint-points",
          type: "circle",
          source: "osint-events",
          paint: {
            "circle-radius": 6.5,
            "circle-color": [
              "match",
              ["get", "threat_level"],
              "Critical",
              "#E47761",
              "Elevated",
              "#E9B66B",
              "#70D6D0",
            ],
            "circle-stroke-width": 1.5,
            "circle-stroke-color": "#080D14",
          },
        });
        map.on("click", "osint-points", (e) => {
          const feat = e.features?.[0];
          if (feat && feat.properties) {
            const uid = feat.properties.event_uid as string;
            setSelectedPin((prev) => prev); // handled via geoData lookup below
            const match = geoData?.features.find((f) => f.properties.event_uid === uid);
            if (match) setSelectedPin(match);
          }
        });
      });

      map.on("error", () => {
        setMapError("Basemap tiles offline — displaying vector coordinates & event list.");
      });

      mapRef.current = map;
    } catch {
      setMapError("WebGL/MapLibre unavailable in this browser.");
    }

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync GeoJSON to MapLibre source
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !geoData) return;
    const updateSource = () => {
      const src = map.getSource("osint-events") as maplibregl.GeoJSONSource | undefined;
      if (src) {
        src.setData({
          type: "FeatureCollection",
          features: geoData.features,
        });
      }
    };
    if (map.isStyleLoaded()) {
      updateSource();
    } else {
      map.once("load", updateSource);
    }
  }, [geoData]);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    try {
      const created = await generateIntelBrief({
        title: title.trim() || undefined,
        sector,
        topic,
        min_credibility: minCred,
        include_social_warnings: true,
        include_media_forensics: true,
      });
      setSelectedBrief(created);
      setTitle("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Brief generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadMd = (brief: IntelBrief) => {
    const citLines = brief.citations
      .map(
        (c) =>
          `- [${c.cit_id}] ${c.title} — ${c.source_name} (Credibility ${c.credibility_score}/100, Admiralty ${c.admiralty_code})`
      )
      .join("\n");
    const fullDoc = `${brief.brief_markdown}\n\n## Verified Source Citations\n${citLines}\n`;
    const blob = new Blob([fullDoc], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `monk-eye-brief-${brief.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="me-display text-2xl" style={{ color: "var(--me-text)" }}>
            The Briefing Table
          </h1>
          <p className="text-xs" style={{ color: "var(--me-muted)" }}>
            Evidence-linked briefs synthesized from stored records, paired with MapLibre GIS coordinates [lon, lat].
          </p>
        </div>
        <span
          className={`me-mono text-[11px] rounded px-2.5 py-1 inline-flex items-center gap-1.5 ${
            ollama?.online ? "me-badge-cyan" : "me-badge-amber"
          }`}
        >
          <Cpu size={13} />
          {ollama?.online ? `LOCAL OLLAMA (${ollama.configured_model})` : "DETERMINISTIC FALLBACK"}
        </span>
      </div>

      {error && <div className="me-panel-ink px-4 py-2 text-xs me-badge-vermil">{error}</div>}

      {/* Brief Generator Bar */}
      <form onSubmit={handleGenerate} className="me-panel-ink p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Brief title (optional)"
          className="md:col-span-4 me-input"
        />
        <select
          value={sector}
          onChange={(e) => setSector(e.target.value)}
          className="md:col-span-2 me-input"
        >
          <option value="All Sectors">All Sectors</option>
          <option value="Northern Sector">Northern Sector</option>
          <option value="Western Sector">Western Sector</option>
          <option value="North-East Sector">North-East Sector</option>
          <option value="Central Command">Central Command</option>
          <option value="Southern Sector">Southern Sector</option>
          <option value="Western Maritime">Western Maritime</option>
        </select>
        <select
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="md:col-span-2 me-input"
        >
          <option value="All Topics">All Topics</option>
          <option value="Airspace & Defence">Airspace &amp; Defence</option>
          <option value="Border & ISR">Border &amp; ISR</option>
          <option value="Electronic Warfare & Cyber">EW &amp; Cyber</option>
          <option value="Maritime Domain">Maritime Domain</option>
        </select>
        <label className="md:col-span-2 flex items-center gap-2 text-xs" style={{ color: "var(--me-muted)" }}>
          <span>Min Cred</span>
          <input
            type="number"
            min={0}
            max={100}
            value={minCred}
            onChange={(e) => setMinCred(Number(e.target.value))}
            className="me-input me-mono"
          />
        </label>
        <button type="submit" disabled={generating} className="md:col-span-2 me-btn me-btn-primary">
          <Sparkles size={13} /> {generating ? "Synthesizing..." : "Generate Brief"}
        </button>
      </form>

      {/* Two-part Editorial + GIS Composition */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Brief Document + Citations */}
        <div className="xl:col-span-7 space-y-4">
          {briefs.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {briefs.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBrief(b)}
                  className="me-mono text-[10px] rounded px-2.5 py-1 shrink-0 me-transition"
                  style={{
                    background: selectedBrief?.id === b.id ? "color-mix(in srgb, var(--me-cyan) 15%, var(--me-panel))" : "var(--me-ink)",
                    color: selectedBrief?.id === b.id ? "var(--me-cyan)" : "var(--me-muted)",
                    border: `1px solid ${selectedBrief?.id === b.id ? "var(--me-cyan)" : "var(--me-border)"}`,
                  }}
                >
                  #{b.id} · {b.sector}
                </button>
              ))}
            </div>
          )}

          {selectedBrief ? (
            <article className="me-panel p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 me-mono text-[10px]">
                    <span className={selectedBrief.generation_mode.includes("ollama") ? "me-badge-cyan rounded px-1.5 py-0.5" : "me-badge-amber rounded px-1.5 py-0.5"}>
                      {selectedBrief.generation_mode.includes("ollama") ? "LOCAL OLLAMA" : "DETERMINISTIC FALLBACK"}
                    </span>
                    <span style={{ color: "var(--me-muted)" }}>
                      {selectedBrief.event_count} evidence records · Min Cred {selectedBrief.min_credibility}
                    </span>
                  </div>
                  <h2 className="me-display text-xl mt-1.5" style={{ color: "var(--me-text)" }}>
                    {selectedBrief.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadMd(selectedBrief)}
                  className="me-btn me-btn-ghost"
                >
                  <Download size={13} /> Export .md
                </button>
              </div>

              <div className="me-panel-abyss p-4 text-xs leading-relaxed whitespace-pre-wrap" style={{ color: "var(--me-text)" }}>
                {selectedBrief.brief_markdown}
              </div>

              {/* Citations */}
              <div className="space-y-2">
                <div className="me-mono text-[10px] uppercase" style={{ color: "var(--me-cyan)" }}>
                  Supporting Citations ({selectedBrief.citations.length})
                </div>
                {selectedBrief.citations.length === 0 ? (
                  <p className="text-xs" style={{ color: "var(--me-muted)" }}>
                    No matching records above credibility threshold {selectedBrief.min_credibility}.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {selectedBrief.citations.map((cit) => (
                      <div key={cit.cit_id} className="me-panel-abyss p-2.5 text-xs flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="me-mono text-[10px] mr-2" style={{ color: "var(--me-cyan)" }}>
                            [{cit.cit_id}]
                          </span>
                          <span className="font-medium" style={{ color: "var(--me-text)" }}>{cit.title}</span>
                          <div className="me-mono text-[10px]" style={{ color: "var(--me-muted)" }}>
                            {cit.source_name} · {cit.sector}
                          </div>
                        </div>
                        <span className="me-mono text-[10px] me-badge-blue rounded px-1.5 py-0.5 shrink-0">
                          {cit.admiralty_code} ({cit.credibility_score})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ) : (
            <div className="me-panel-ink p-8 text-center text-xs" style={{ color: "var(--me-muted)" }}>
              No briefs generated yet. Select filters and click Generate Brief.
            </div>
          )}
        </div>

        {/* Right: GIS Map */}
        <aside className="xl:col-span-5 space-y-4">
          <div className="me-panel-ink p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="me-mono text-[11px] uppercase flex items-center gap-1.5" style={{ color: "var(--me-cyan)" }}>
                <Globe2 size={13} /> Geographic Context ({geoData?.total_features ?? 0} markers)
              </span>
              <span className="me-mono text-[10px]" style={{ color: "var(--me-muted)" }}>
                © OpenStreetMap
              </span>
            </div>

            {mapError && (
              <div className="me-panel-abyss px-3 py-2 text-[11px] me-badge-amber">
                {mapError}
              </div>
            )}

            <div
              ref={mapContainerRef}
              className="maplibre-container w-full"
              style={{ height: 320, background: "var(--me-abyss)", border: "1px solid var(--me-border)" }}
            />

            {/* Coordinate list fallback / quick selector */}
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {geoData?.features.map((f) => {
                const isSel = selectedPin?.id === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setSelectedPin(f);
                      mapRef.current?.flyTo({ center: f.geometry.coordinates, zoom: 6.5 });
                    }}
                    className="w-full text-left me-panel-abyss p-2.5 text-xs flex items-center justify-between gap-2 me-transition"
                    style={{ borderColor: isSel ? "var(--me-cyan)" : "var(--me-border)" }}
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate" style={{ color: "var(--me-text)" }}>
                        {f.properties.title}
                      </div>
                      <div className="me-mono text-[10px]" style={{ color: "var(--me-muted)" }}>
                        [{f.geometry.coordinates[0].toFixed(3)}, {f.geometry.coordinates[1].toFixed(3)}] · {f.properties.sector}
                      </div>
                    </div>
                    <span className="me-mono text-[10px] shrink-0" style={{ color: "var(--me-cyan)" }}>
                      {f.properties.admiralty_code}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
