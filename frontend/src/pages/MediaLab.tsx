/**
 * M4 — MEDIA LAB
 * Focused evidence inspection surface: upload/URL analysis, SHA-256, 64-bit pHash,
 * Hamming distance, ELA indicators, EXIF metadata, and explicit GPS redaction.
 * Uses honest wording: Forensic Anomaly Indicators — never claims deepfake proof.
 */
import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { Eye, EyeOff, Fingerprint, Link2, MapPin, Upload } from "lucide-react";
import {
  analyzeMediaUrl,
  fetchMediaAnalyses,
  uploadMediaForForensics,
} from "../services/api";
import type { MediaAnalysis } from "../types";

const TIER_BADGE: Record<string, string> = {
  LOW: "me-badge-cyan",
  MEDIUM: "me-badge-blue",
  HIGH: "me-badge-amber",
  CRITICAL: "me-badge-vermil",
};

export function MediaLab() {
  const [records, setRecords] = useState<MediaAnalysis[]>([]);
  const [selected, setSelected] = useState<MediaAnalysis | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [urlLabel, setUrlLabel] = useState("");
  const [uploading, setUploading] = useState(false);
  const [redactGps, setRedactGps] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRecords = async () => {
    try {
      const data = await fetchMediaAnalyses();
      setRecords(data);
      if (data.length > 0 && !selected) {
        setSelected(data[0]);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load media forensics");
    }
  };

  useEffect(() => {
    void loadRecords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setError("File exceeds the 15 MB upload limit.");
      e.target.value = "";
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const res = await uploadMediaForForensics(file);
      setSelected(res);
      await loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload forensic analysis failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleUrlSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setUploading(true);
    setError(null);
    try {
      const res = await analyzeMediaUrl({
        url: urlInput.trim(),
        label: urlLabel.trim() || undefined,
      });
      setSelected(res);
      setUrlInput("");
      setUrlLabel("");
      await loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : "URL forensic inspection failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="me-display text-2xl" style={{ color: "var(--me-text)" }}>
            Media Lab
          </h1>
          <p className="text-xs" style={{ color: "var(--me-muted)" }}>
            Forensic Anomaly Indicators (EXIF, SHA-256, pHash, ELA). Heuristic signals only — requires analyst review, not automated proof of manipulation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRedactGps((r) => !r)}
          className={`me-btn ${redactGps ? "me-btn-amber" : "me-btn-ghost"}`}
        >
          {redactGps ? <EyeOff size={13} /> : <Eye size={13} />}
          {redactGps ? "EXIF GPS Redacted" : "Showing EXIF GPS"}
        </button>
      </div>

      {error && <div className="me-panel-ink px-4 py-2 text-xs me-badge-vermil">{error}</div>}

      {/* Upload & URL Ingestion */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 me-panel-ink p-4 space-y-2.5">
          <div className="me-mono text-[11px] uppercase flex items-center gap-1.5" style={{ color: "var(--me-cyan)" }}>
            <Upload size={13} /> Upload Image or Video (Max 15 MB)
          </div>
          <label className="block cursor-pointer me-panel-abyss p-4 text-center hover:border-[#70D6D0] me-transition">
            <input
              type="file"
              accept="image/*,video/mp4,video/quicktime,video/webm"
              onChange={handleFileChange}
              disabled={uploading}
              className="sr-only"
            />
            <div className="text-xs font-semibold" style={{ color: "var(--me-text)" }}>
              {uploading ? "Processing forensic hashes & ELA..." : "Select image or video file"}
            </div>
            <div className="me-mono text-[10px] mt-1" style={{ color: "var(--me-muted)" }}>
              JPEG · PNG · WEBP · MP4 · MOV (temp file cleaned after inspection)
            </div>
          </label>
        </div>

        <form onSubmit={handleUrlSubmit} className="lg:col-span-7 me-panel-ink p-4 space-y-2.5">
          <div className="me-mono text-[11px] uppercase flex items-center gap-1.5" style={{ color: "var(--me-blue)" }}>
            <Link2 size={13} /> Inspect Remote Media URL (SSRF-Guarded)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="url"
              required
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/photo.jpg"
              className="sm:col-span-2 me-input"
            />
            <input
              type="text"
              value={urlLabel}
              onChange={(e) => setUrlLabel(e.target.value)}
              placeholder="Optional label"
              className="me-input"
            />
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={uploading} className="me-btn me-btn-primary">
              {uploading ? "Analyzing..." : "Fetch & Inspect"}
            </button>
          </div>
        </form>
      </div>

      {/* Registry + Forensic Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 me-panel-ink p-4 space-y-3">
          <div className="me-mono text-[11px] uppercase" style={{ color: "var(--me-muted)" }}>
            Inspection History ({records.length})
          </div>
          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
            {records.map((rec) => {
              const isSel = selected?.id === rec.id;
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => setSelected(rec)}
                  className="w-full text-left me-panel-abyss p-3 space-y-1 me-transition"
                  style={{ borderColor: isSel ? "var(--me-cyan)" : "var(--me-border)" }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate" style={{ color: "var(--me-text)" }}>
                      {rec.filename}
                    </span>
                    <span className={`me-mono rounded px-1.5 py-0.5 text-[10px] ${TIER_BADGE[rec.deepfake_risk_tier] ?? ""}`}>
                      {rec.deepfake_risk_tier}
                    </span>
                  </div>
                  <div className="me-mono text-[10px]" style={{ color: "var(--me-muted)" }}>
                    {rec.format_name} · {rec.width}×{rec.height} · ELA {rec.ela_score}/100 · pHash {rec.phash_hex}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <aside className="xl:col-span-7">
          {selected ? (
            <div className="me-panel p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="me-mono text-[10px] uppercase" style={{ color: "var(--me-cyan)" }}>
                    Forensic Anomaly Indicators · Requires Analyst Review
                  </div>
                  <h2 className="text-base font-semibold mt-0.5" style={{ color: "var(--me-text)" }}>
                    {selected.filename}
                  </h2>
                </div>
                <span className={`me-mono rounded px-2 py-0.5 text-xs ${TIER_BADGE[selected.deepfake_risk_tier] ?? ""}`}>
                  Anomaly Index: {selected.manipulation_risk_score}/100 ({selected.deepfake_risk_tier})
                </span>
              </div>

              <p className="text-xs leading-relaxed" style={{ color: "var(--me-muted)" }}>
                {selected.forensic_summary}
              </p>

              {/* Hashes & Indicators */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 me-mono text-[11px]">
                <div className="me-panel-abyss p-3 space-y-1">
                  <div className="text-[10px] uppercase" style={{ color: "var(--me-muted)" }}>
                    SHA-256 Digest
                  </div>
                  <div className="break-all" style={{ color: "var(--me-text)" }}>
                    {selected.sha256_hash}
                  </div>
                </div>
                <div className="me-panel-abyss p-3 space-y-1">
                  <div className="text-[10px] uppercase" style={{ color: "var(--me-muted)" }}>
                    64-bit Perceptual Hash &amp; ELA
                  </div>
                  <div style={{ color: "var(--me-cyan)" }}>pHash: {selected.phash_hex}</div>
                  <div style={{ color: "var(--me-amber)" }}>ELA Residual: {selected.ela_score}/100</div>
                </div>
              </div>

              {/* Recycled match */}
              {selected.recycled_match_filename && (
                <div className="me-panel-abyss p-3 flex items-center gap-2 text-xs me-badge-amber">
                  <Fingerprint size={15} className="shrink-0" />
                  <span>
                    Perceptual similarity match: <strong>{selected.recycled_match_filename}</strong> (Hamming distance {selected.hamming_distance}/64)
                  </span>
                </div>
              )}

              {/* GPS */}
              {selected.gps_latitude !== null && selected.gps_longitude !== null && (
                <div className="me-panel-abyss p-3 flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5" style={{ color: "var(--me-amber)" }}>
                    <MapPin size={14} />
                    {redactGps
                      ? "EXIF GPS Coordinates present (Redacted — toggle button above to reveal)"
                      : `EXIF GPS: ${selected.gps_latitude}, ${selected.gps_longitude}`}
                  </span>
                </div>
              )}

              {/* Anomaly Flags */}
              <div className="space-y-1.5">
                <div className="me-mono text-[10px] uppercase" style={{ color: "var(--me-muted)" }}>
                  Metadata Findings &amp; Flags ({selected.anomaly_flags.length})
                </div>
                {selected.anomaly_flags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {selected.anomaly_flags.map((flag) => (
                      <span key={flag} className="me-mono text-[10px] me-badge-amber rounded px-2 py-0.5">
                        {flag}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs" style={{ color: "var(--me-muted)" }}>No structural anomaly flags recorded.</p>
                )}
              </div>

              {/* EXIF table */}
              <div className="space-y-1.5">
                <div className="me-mono text-[10px] uppercase" style={{ color: "var(--me-muted)" }}>
                  Metadata Fields
                </div>
                <div className="me-panel-abyss p-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5 me-mono text-[11px] max-h-40 overflow-y-auto">
                  {Object.entries(selected.exif_metadata).map(([k, v]) => (
                    <div key={k} className="truncate">
                      <span style={{ color: "var(--me-muted)" }}>{k}: </span>
                      <span style={{ color: "var(--me-text)" }}>
                        {redactGps && k.toLowerCase().includes("gps") ? "[REDACTED]" : String(v)}
                      </span>
                    </div>
                  ))}
                  {Object.keys(selected.exif_metadata).length === 0 && (
                    <span style={{ color: "var(--me-muted)" }}>No EXIF metadata present.</span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="me-panel-ink p-8 text-center text-xs" style={{ color: "var(--me-muted)" }}>
              Select a media record or upload a file to inspect forensic indicators.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
