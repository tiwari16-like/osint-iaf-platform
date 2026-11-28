import { FormEvent, useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { Filter, Globe2, MapPin, Plus } from "lucide-react";
import { createGisPin, fetchGisGeoJson } from "../services/api";
import type { GisFeature, GisGeoJsonResponse } from "../types";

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
      paint: { "background-color": "#060d1a" },
    },
    {
      id: "osm-tiles",
      type: "raster",
      source: "osm",
      paint: {
        "raster-opacity": 0.42,
        "raster-saturation": -0.75,
        "raster-brightness-max": 0.55,
      },
    },
  ],
};

export function GisMap() {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  const [geoData, setGeoData] = useState<GisGeoJsonResponse | null>(null);
  const [selectedFeature, setSelectedFeature] = useState<GisFeature | null>(null);

  // Filters
  const [minCred, setMinCred] = useState<number>(0);
  const [topicFilter, setTopicFilter] = useState<string>("All Topics");
  const [sectorFilter, setSectorFilter] = useState<string>("All Sectors");
  const [threatFilter, setThreatFilter] = useState<string>("All");
  const [error, setError] = useState<string | null>(null);

  // Add tactical pin form
  const [pinTitle, setPinTitle] = useState("");
  const [pinLat, setPinLat] = useState(28.6139);
  const [pinLon, setPinLon] = useState(77.209);
  const [pinSector, setPinSector] = useState("Central Command");
  const [pinCred, setPinCred] = useState(80);
  const [pinThreat, setPinThreat] = useState<"Critical" | "Elevated" | "Routine">("Elevated");

  const loadGeoJson = async () => {
    try {
      const data = await fetchGisGeoJson({
        min_credibility: minCred,
        topic: topicFilter,
        sector: sectorFilter,
        threat_level: threatFilter,
      });
      setGeoData(data);
      if (data.features.length > 0) {
        setSelectedFeature((prev) =>
          prev && data.features.some((f) => f.id === prev.id) ? prev : data.features[0]
        );
      } else {
        setSelectedFeature(null);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load GIS GeoJSON");
    }
  };

  useEffect(() => {
    void loadGeoJson();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minCred, topicFilter, sectorFilter, threatFilter]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: BASE_STYLE,
      center: [78.9629, 23.5937],
      zoom: 4.1,
    });

    map.addControl(new maplibregl.NavigationControl(), "top-right");

    map.on("load", () => {
      map.addSource("osint-events", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });

      map.addLayer({
        id: "osint-pulse-ring",
        type: "circle",
        source: "osint-events",
        paint: {
          "circle-radius": [
            "match",
            ["get", "threat_level"],
            "Critical",
            16,
            "Elevated",
            12,
            9,
          ],
          "circle-color": [
            "match",
            ["get", "threat_level"],
            "Critical",
            "rgba(244, 63, 94, 0.28)",
            "Elevated",
            "rgba(245, 158, 11, 0.25)",
            "rgba(56, 189, 248, 0.22)",
          ],
          "circle-stroke-width": 1,
          "circle-stroke-color": [
            "match",
            ["get", "threat_level"],
            "Critical",
            "#fb7185",
            "Elevated",
            "#fbbf24",
            "#38bdf8",
          ],
        },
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
            "#f43f5e",
            "Elevated",
            "#f59e0b",
            "#10b981",
          ],
          "circle-stroke-width": 2,
          "circle-stroke-color": "#020617",
        },
      });

      map.on("mouseenter", "osint-points", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "osint-points", () => {
        map.getCanvas().style.cursor = "";
      });

      map.on("click", "osint-points", (e) => {
        const feat = e.features?.[0];
        if (!feat || feat.geometry.type !== "Point") return;
        const props = feat.properties as unknown as GisFeature["properties"];
        const coords = feat.geometry.coordinates as [number, number];
        setSelectedFeature({
          type: "Feature",
          id: String(props.event_uid),
          geometry: { type: "Point", coordinates: coords },
          properties: props,
        });
      });
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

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

  const handleFocusFeature = (feat: GisFeature) => {
    setSelectedFeature(feat);
    mapRef.current?.flyTo({
      center: feat.geometry.coordinates,
      zoom: 6.5,
      essential: true,
    });
  };

  const handleAddPin = async (e: FormEvent) => {
    e.preventDefault();
    if (!pinTitle.trim()) return;
    try {
      await createGisPin({
        title: pinTitle,
        topic: "Airspace & Defence",
        sector: pinSector,
        description: `Analyst tactical marker pinned at ${pinLat}, ${pinLon}`,
        latitude: pinLat,
        longitude: pinLon,
        credibility_score: pinCred,
        admiralty_code: pinCred >= 80 ? "A2" : "B3",
        source_name: "Analyst GIS Pin",
        threat_level: pinThreat,
      });
      setPinTitle("");
      await loadGeoJson();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to pin tactical event");
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-white">
          <Filter className="h-4 w-4 text-sky-400" />
          Tactical Spatial Filters ({geoData?.total_features ?? 0} features plotted)
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2 text-slate-300">
            <span>Min Credibility:</span>
            <input
              type="range"
              min={0}
              max={95}
              step={5}
              value={minCred}
              onChange={(e) => setMinCred(Number(e.target.value))}
              className="w-28 accent-sky-500"
            />
            <span className="font-mono text-sky-300 w-9">{minCred}</span>
          </label>

          <select
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-200"
          >
            <option value="All Topics">All Topics</option>
            {geoData?.available_topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-200"
          >
            <option value="All Sectors">All Sectors</option>
            {geoData?.available_sectors.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={threatFilter}
            onChange={(e) => setThreatFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-200"
          >
            <option value="All">All Threat Levels</option>
            <option value="Critical">Critical</option>
            <option value="Elevated">Elevated</option>
            <option value="Routine">Routine</option>
          </select>
        </div>
      </div>

      {/* Map + Inspector */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8 rounded-xl border border-slate-800 bg-slate-900/80 overflow-hidden relative">
          <div ref={mapContainerRef} className="h-[520px] w-full" />
          <div className="absolute bottom-3 left-3 rounded-lg border border-slate-700/80 bg-slate-950/90 px-3 py-1.5 text-[11px] text-slate-300 flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Critical
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Elevated
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Routine
            </span>
          </div>
        </div>

        <div className="xl:col-span-4 space-y-4">
          {/* Selected Marker Detail */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-2.5">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Globe2 className="h-4 w-4 text-sky-400" />
              Selected Tactical Event
            </h3>
            {selectedFeature ? (
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-sky-300 font-semibold">
                    {selectedFeature.properties.sector}
                  </span>
                  <span className="font-mono text-slate-300">
                    Cred: {selectedFeature.properties.credibility_score}/100 (
                    {selectedFeature.properties.admiralty_code})
                  </span>
                </div>
                <p className="text-sm font-bold text-white">{selectedFeature.properties.title}</p>
                <p className="text-slate-300 leading-relaxed">
                  {selectedFeature.properties.description}
                </p>
                <p className="font-mono text-[11px] text-slate-400">
                  Coords: {selectedFeature.geometry.coordinates[1].toFixed(4)},{" "}
                  {selectedFeature.geometry.coordinates[0].toFixed(4)} ·{" "}
                  {selectedFeature.properties.source_name}
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Click any marker or event row to inspect coordinates and credibility.
              </p>
            )}
          </div>

          {/* Event List */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Plotted Events (Click to Fly-To)
            </h4>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {geoData?.features.map((feat) => (
                <button
                  key={feat.id}
                  type="button"
                  onClick={() => handleFocusFeature(feat)}
                  className={`w-full text-left rounded-lg border px-3 py-2 text-xs transition ${
                    selectedFeature?.id === feat.id
                      ? "border-sky-500 bg-sky-950/30"
                      : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100 truncate">
                      {feat.properties.title}
                    </span>
                    <span className="font-mono text-[10px] text-sky-300 shrink-0">
                      {feat.properties.credibility_score}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Pin Event */}
          <form
            onSubmit={handleAddPin}
            className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-2.5 text-xs"
          >
            <h4 className="font-semibold text-white flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-emerald-400" />
              Pin Analyst Event
            </h4>
            <input
              type="text"
              required
              value={pinTitle}
              onChange={(e) => setPinTitle(e.target.value)}
              placeholder="Event title (e.g., Forward Radar Calibration)"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="0.0001"
                value={pinLat}
                onChange={(e) => setPinLat(Number(e.target.value))}
                placeholder="Latitude"
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100 font-mono"
              />
              <input
                type="number"
                step="0.0001"
                value={pinLon}
                onChange={(e) => setPinLon(Number(e.target.value))}
                placeholder="Longitude"
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100 font-mono"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={pinSector}
                onChange={(e) => setPinSector(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100"
              />
              <input
                type="number"
                min={0}
                max={100}
                value={pinCred}
                onChange={(e) => setPinCred(Number(e.target.value))}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100 font-mono"
              />
              <select
                value={pinThreat}
                onChange={(e) =>
                  setPinThreat(e.target.value as "Critical" | "Elevated" | "Routine")
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100"
              >
                <option value="Routine">Routine</option>
                <option value="Elevated">Elevated</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 py-1.5 font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add GIS Marker
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
