import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Fingerprint,
  Link2,
  MapPin,
  Upload,
} from "lucide-react";
import {
  analyzeMediaUrl,
  fetchMediaAnalyses,
  uploadMediaForForensics,
} from "../services/api";
import type { MediaAnalysis } from "../types";

const RISK_STYLES: Record<string, string> = {
  LOW: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  MEDIUM: "bg-sky-500/15 text-sky-300 border-sky-500/40",
  HIGH: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  CRITICAL: "bg-rose-500/15 text-rose-300 border-rose-500/40",
};

export function MediaLab() {
  const [records, setRecords] = useState<MediaAnalysis[]>([]);
  const [selected, setSelected] = useState<MediaAnalysis | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [urlLabel, setUrlLabel] = useState("");
  const [uploading, setUploading] = useState(false);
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
      setError(err instanceof Error ? err.message : "URL forensic fetch failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Upload & URL Analyzer */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Upload className="h-4 w-4 text-sky-400" />
            Upload Image / Video for Forensic Inspection
          </h3>
          <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 hover:border-sky-500/60 bg-slate-950/60 p-6 cursor-pointer transition text-center">
            <Camera className="h-8 w-8 text-sky-400 mb-2" />
            <span className="text-xs font-semibold text-slate-200">
              {uploading ? "Running EXIF, ELA & pHash checks..." : "Select JPG, PNG, WEBP, or MP4"}
            </span>
            <span className="text-[11px] text-slate-500 mt-1">
              Extracts EXIF/GPS, computes 64-bit DCT pHash &amp; checks recycled media archive
            </span>
            <input
              type="file"
              accept="image/*,video/*"
              disabled={uploading}
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
          </label>
        </div>

        <form
          onSubmit={handleUrlSubmit}
          className="lg:col-span-7 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Link2 className="h-4 w-4 text-amber-400" />
            Analyze Remote Media URL
          </h3>
          <div className="space-y-3">
            <input
              type="url"
              required
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/suspect-satellite-or-cockpit-frame.jpg"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={urlLabel}
                onChange={(e) => setUrlLabel(e.target.value)}
                placeholder="Optional filename / evidence tag"
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
              />
              <button
                type="submit"
                disabled={uploading}
                className="rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white"
              >
                {uploading ? "Inspecting..." : "Fetch & Inspect"}
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Tip: Upload the same image twice (or a re-saved version) to verify 64-bit pHash Hamming-distance recycled media detection.
          </p>
        </form>
      </div>

      {/* Forensic Archive + Detail Inspector */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-5 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Fingerprint className="h-4 w-4 text-sky-400" />
            pHash Registry &amp; Forensic History ({records.length})
          </h3>

          <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
            {records.map((rec) => {
              const active = selected?.id === rec.id;
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => setSelected(rec)}
                  className={`w-full text-left rounded-lg border p-3.5 transition space-y-1.5 ${
                    active
                      ? "border-sky-500 bg-sky-950/30"
                      : "border-slate-800 bg-slate-950/70 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white truncate">
                      {rec.filename}
                    </span>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        RISK_STYLES[rec.deepfake_risk_tier] || ""
                      }`}
                    >
                      {rec.deepfake_risk_tier} · {rec.manipulation_risk_score}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span>pHash: {rec.phash_hex}</span>
                    <span>
                      {rec.width}×{rec.height} {rec.format_name}
                    </span>
                  </div>
                  {rec.recycled_match_id && (
                    <p className="text-[11px] text-amber-300">
                      Matches #{rec.recycled_match_id} ({rec.recycled_match_filename}, dist{" "}
                      {rec.hamming_distance})
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-7 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
          {selected ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white">{selected.filename}</h3>
                  <p className="text-xs font-mono text-slate-400">
                    SHA-256: {selected.sha256_hash.slice(0, 24)}... · pHash: {selected.phash_hex}
                  </p>
                </div>
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-bold ${
                    RISK_STYLES[selected.deepfake_risk_tier] || ""
                  }`}
                >
                  Manipulation Risk: {selected.manipulation_risk_score}/100 ({selected.deepfake_risk_tier})
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                  <p className="text-slate-400">ELA Score</p>
                  <p className="text-lg font-bold text-white mt-0.5">{selected.ela_score}/100</p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                  <p className="text-slate-400">Resolution</p>
                  <p className="text-lg font-bold text-white mt-0.5">
                    {selected.width}×{selected.height}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                  <p className="text-slate-400">Size</p>
                  <p className="text-lg font-bold text-white mt-0.5">
                    {(selected.file_size_bytes / 1024).toFixed(1)} KB
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                  <p className="text-slate-400">Recycled Check</p>
                  <p className="text-sm font-bold text-white mt-1">
                    {selected.recycled_match_id
                      ? `MATCH (dist ${selected.hamming_distance})`
                      : "Novel Frame"}
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 text-xs space-y-2">
                <p className="font-semibold text-slate-200 flex items-center gap-1.5">
                  {selected.manipulation_risk_score >= 50 ? (
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  )}
                  Forensic Summary
                </p>
                <p className="text-slate-300 leading-relaxed">{selected.forensic_summary}</p>
                {selected.anomaly_flags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selected.anomaly_flags.map((flag) => (
                      <span
                        key={flag}
                        className="rounded bg-rose-950/70 border border-rose-800/70 px-2 py-0.5 font-mono text-[10px] text-rose-300"
                      >
                        {flag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {selected.gps_latitude !== null &&
                selected.gps_latitude !== undefined &&
                selected.gps_longitude !== null &&
                selected.gps_longitude !== undefined && (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-3.5 py-2.5 text-xs text-emerald-300 flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    Embedded EXIF GPS Coordinates: {selected.gps_latitude}, {selected.gps_longitude}{" "}
                    (auto-projected onto Module 5 GIS Map)
                  </div>
                )}

              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-slate-300">Extracted EXIF / Stream Tags</h4>
                {Object.keys(selected.exif_metadata).length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {Object.entries(selected.exif_metadata).map(([k, v]) => (
                      <div
                        key={k}
                        className="flex items-center justify-between rounded border border-slate-800 bg-slate-950/70 px-3 py-1.5"
                      >
                        <span className="text-slate-400">{k}</span>
                        <span className="font-mono text-slate-200 truncate max-w-[180px]">
                          {String(v)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-amber-300">
                    No EXIF headers found (metadata stripped or synthetic render).
                  </p>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500">Select an inspected media record.</p>
          )}
        </div>
      </div>
    </div>
  );
}
