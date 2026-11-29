/**
 * M1 — SOURCE FINGERPRINT
 * Searchable source directory paired with 5-factor reliability fingerprint,
 * configurable weights, evaluation form, and assessment history.
 */
import { FormEvent, useEffect, useState } from "react";
import { Plus, Scale, Search, Sliders, Trash2 } from "lucide-react";
import {
  createSource,
  deleteSource,
  evaluateSource,
  fetchSourceDetail,
  fetchSources,
  fetchWeights,
  updateWeights,
} from "../services/api";
import type {
  OsintSource,
  OsintSourceDetail,
  SourceType,
  WeightConfig,
} from "../types";

const TIER_BADGE: Record<string, string> = {
  HIGH_TRUST: "me-badge-cyan",
  MODERATE_TRUST: "me-badge-blue",
  LOW_TRUST: "me-badge-amber",
  UNRELIABLE: "me-badge-vermil",
};

export function SourceFingerprint() {
  const [sources, setSources] = useState<OsintSource[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<OsintSourceDetail | null>(null);
  const [weights, setWeights] = useState<WeightConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [typeFilter, setTypeFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  // Weight sliders
  const [wDomain, setWDomain] = useState(0.3);
  const [wHistory, setWHistory] = useState(0.25);
  const [wCorrob, setWCorrob] = useState(0.2);
  const [wTransp, setWTransp] = useState(0.15);
  const [wTime, setWTime] = useState(0.1);
  const [savingWeights, setSavingWeights] = useState(false);

  // New source form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDomain, setNewDomain] = useState("");
  const [newType, setNewType] = useState<SourceType>("news");
  const [newRegion, setNewRegion] = useState("India");

  // Evaluation form
  const [fDomain, setFDomain] = useState(75);
  const [fHistory, setFHistory] = useState(72);
  const [fCorrob, setFCorrob] = useState(70);
  const [fTransp, setFTransp] = useState(68);
  const [fTime, setFTime] = useState(74);
  const [fRationale, setFRationale] = useState("");
  const [cannotJudge, setCannotJudge] = useState(false);

  const loadAll = async () => {
    try {
      const [srcList, wCfg] = await Promise.all([
        fetchSources(typeFilter, searchTerm),
        fetchWeights(),
      ]);
      setSources(srcList);
      setWeights(wCfg);
      setWDomain(wCfg.w_domain_reputation);
      setWHistory(wCfg.w_historical_accuracy);
      setWCorrob(wCfg.w_corroboration);
      setWTransp(wCfg.w_transparency);
      setWTime(wCfg.w_timeliness_consistency);
      if (srcList.length > 0 && !selectedDetail) {
        const det = await fetchSourceDetail(srcList[0].id);
        setSelectedDetail(det);
        if (det.latest_assessment) {
          setFDomain(det.latest_assessment.domain_reputation);
          setFHistory(det.latest_assessment.historical_accuracy);
          setFCorrob(det.latest_assessment.corroboration);
          setFTransp(det.latest_assessment.transparency);
          setFTime(det.latest_assessment.timeliness_consistency);
        }
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load credibility data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeFilter, searchTerm]);

  const handleSelectSource = async (id: number) => {
    try {
      const det = await fetchSourceDetail(id);
      setSelectedDetail(det);
      if (det.latest_assessment) {
        setFDomain(det.latest_assessment.domain_reputation);
        setFHistory(det.latest_assessment.historical_accuracy);
        setFCorrob(det.latest_assessment.corroboration);
        setFTransp(det.latest_assessment.transparency);
        setFTime(det.latest_assessment.timeliness_consistency);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load source detail");
    }
  };

  const handleSaveWeights = async (e: FormEvent) => {
    e.preventDefault();
    setSavingWeights(true);
    try {
      const updated = await updateWeights({
        w_domain_reputation: wDomain,
        w_historical_accuracy: wHistory,
        w_corroboration: wCorrob,
        w_transparency: wTransp,
        w_timeliness_consistency: wTime,
        recalculate_existing: true,
      });
      setWeights(updated);
      setStatusMsg("Weights normalized to 1.00 and existing source scores recalculated.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Weight update failed");
    } finally {
      setSavingWeights(false);
    }
  };

  const handleCreateSource = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newDomain.trim()) return;
    try {
      const created = await createSource({
        name: newName,
        domain_or_handle: newDomain,
        source_type: newType,
        country_or_region: newRegion,
      });
      setNewName("");
      setNewDomain("");
      setShowAddForm(false);
      setStatusMsg(`Registered source '${created.name}'.`);
      await loadAll();
      await handleSelectSource(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Source registration failed");
    }
  };

  const handleEvaluate = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDetail) return;
    try {
      await evaluateSource({
        source_id: selectedDetail.id,
        domain_reputation: fDomain,
        historical_accuracy: fHistory,
        corroboration: fCorrob,
        transparency: fTransp,
        timeliness_consistency: fTime,
        cannot_be_judged: cannotJudge,
        rationale: fRationale || "Analyst periodic review",
        assessed_by: "analyst",
      });
      setFRationale("");
      setStatusMsg("Assessment recorded with updated Admiralty grade.");
      await loadAll();
      await handleSelectSource(selectedDetail.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Evaluation failed");
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteSource(id);
      if (selectedDetail?.id === id) setSelectedDetail(null);
      setStatusMsg(`Removed source #${id}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const latest = selectedDetail?.latest_assessment;
  const rawWeightSum = (wDomain + wHistory + wCorrob + wTransp + wTime).toFixed(2);

  return (
    <div className="space-y-5">
      {/* Heuristic notice */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="me-display text-2xl" style={{ color: "var(--me-text)" }}>
            Source Fingerprint
          </h1>
          <p className="text-xs" style={{ color: "var(--me-muted)" }}>
            Reliability heuristic — not claim verification. Seeded records are illustrative samples.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="me-btn me-btn-primary"
        >
          <Plus size={14} /> {showAddForm ? "Close Form" : "Register Source"}
        </button>
      </div>

      {statusMsg && (
        <div className="me-panel-ink px-4 py-2 text-xs me-badge-cyan">{statusMsg}</div>
      )}
      {error && (
        <div className="me-panel-ink px-4 py-2 text-xs me-badge-vermil">{error}</div>
      )}

      {showAddForm && (
        <form onSubmit={handleCreateSource} className="me-panel p-4 space-y-3">
          <div className="me-mono text-[10px] uppercase" style={{ color: "var(--me-cyan)" }}>
            Register New OSINT Source
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Outlet / Channel Name"
              className="me-input"
            />
            <input
              type="text"
              required
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="domain.com or @handle"
              className="me-input"
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as SourceType)}
              className="me-input"
            >
              <option value="official">Official</option>
              <option value="news">News</option>
              <option value="osint_feed">OSINT Feed</option>
              <option value="social">Social Handle</option>
              <option value="blog">Blog / Mirror</option>
            </select>
            <div className="flex gap-2">
              <input
                type="text"
                value={newRegion}
                onChange={(e) => setNewRegion(e.target.value)}
                placeholder="Region"
                className="me-input"
              />
              <button type="submit" className="me-btn me-btn-primary shrink-0">
                Save
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Asymmetric 12-col workspace: Directory (7) + Fingerprint Inspector (5) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Source Directory */}
        <div className="xl:col-span-7 space-y-4">
          <div className="me-panel-ink p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="me-mono text-[11px] uppercase" style={{ color: "var(--me-muted)" }}>
                Monitored Directory ({sources.length})
              </span>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search size={12} className="absolute left-2.5 top-2.5" style={{ color: "var(--me-muted)" }} />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search source..."
                    className="me-input pl-7"
                    style={{ width: 170 }}
                    aria-label="Search sources"
                  />
                </div>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="me-input"
                  style={{ width: 120 }}
                  aria-label="Filter source type"
                >
                  <option value="all">All Types</option>
                  <option value="official">Official</option>
                  <option value="news">News</option>
                  <option value="osint_feed">OSINT Feed</option>
                  <option value="social">Social</option>
                  <option value="blog">Blog</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="space-y-2 py-4">
                <div className="skeleton h-10 w-full" />
                <div className="skeleton h-10 w-full" />
                <div className="skeleton h-10 w-full" />
              </div>
            ) : sources.length === 0 ? (
              <p className="text-xs py-6 text-center" style={{ color: "var(--me-muted)" }}>
                No sources match the current filter.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="me-mono text-[10px] uppercase" style={{ color: "var(--me-muted)", borderBottom: "1px solid var(--me-border)" }}>
                      <th className="py-2 pr-3">Source</th>
                      <th className="py-2 pr-3">Type</th>
                      <th className="py-2 pr-3">Heuristic</th>
                      <th className="py-2 pr-3">Admiralty</th>
                      <th className="py-2 pr-3">Tier</th>
                      <th className="py-2 text-right">Del</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sources.map((src) => {
                      const a = src.latest_assessment;
                      const isSel = selectedDetail?.id === src.id;
                      return (
                        <tr
                          key={src.id}
                          onClick={() => void handleSelectSource(src.id)}
                          className="cursor-pointer me-transition"
                          style={{
                            borderBottom: "1px solid var(--me-border)",
                            background: isSel ? "color-mix(in srgb, var(--me-cyan) 8%, transparent)" : "transparent",
                          }}
                        >
                          <td className="py-2.5 pr-3">
                            <div className="font-semibold" style={{ color: "var(--me-text)" }}>
                              {src.name}
                            </div>
                            <div className="me-mono text-[10px]" style={{ color: "var(--me-muted)" }}>
                              {src.domain_or_handle}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3 me-mono text-[10px] uppercase" style={{ color: "var(--me-muted)" }}>
                            {src.source_type}
                          </td>
                          <td className="py-2.5 pr-3 me-mono font-semibold" style={{ color: "var(--me-text)" }}>
                            {a ? `${a.weighted_score}/100` : "Unscored"}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span className="me-mono rounded px-1.5 py-0.5 text-[10px] me-badge-blue">
                              {a ? a.admiralty_code : "--"}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3">
                            {a ? (
                              <span className={`me-mono rounded px-1.5 py-0.5 text-[10px] ${TIER_BADGE[a.risk_tier] ?? ""}`}>
                                {a.risk_tier}
                              </span>
                            ) : (
                              <span className="text-[10px]" style={{ color: "var(--me-muted)" }}>Pending</span>
                            )}
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDelete(src.id);
                              }}
                              aria-label={`Delete ${src.name}`}
                              className="p-1 hover:text-[#E47761]"
                              style={{ color: "var(--me-muted)" }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Configurable Weight Profile */}
          <form onSubmit={handleSaveWeights} className="me-panel-ink p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="me-mono text-[11px] uppercase flex items-center gap-1.5" style={{ color: "var(--me-cyan)" }}>
                <Sliders size={13} /> 5-Factor Weight Profile
              </span>
              <span className="me-mono text-[10px]" style={{ color: "var(--me-muted)" }}>
                Sum: {rawWeightSum} (auto-normalized to 1.00)
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                { label: "Domain Reputation", val: wDomain, set: setWDomain },
                { label: "Historical Accuracy", val: wHistory, set: setWHistory },
                { label: "Corroboration", val: wCorrob, set: setWCorrob },
                { label: "Transparency", val: wTransp, set: setWTransp },
                { label: "Timeliness / Consistency", val: wTime, set: setWTime },
              ].map((w) => (
                <label key={w.label} className="space-y-1">
                  <div className="flex justify-between">
                    <span style={{ color: "var(--me-muted)" }}>{w.label}</span>
                    <span className="me-mono" style={{ color: "var(--me-cyan)" }}>{w.val.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={w.val}
                    onChange={(e) => w.set(Number(e.target.value))}
                    className="w-full accent-[#70D6D0]"
                  />
                </label>
              ))}
            </div>
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="me-mono text-[10px]" style={{ color: "var(--me-muted)" }}>
                {weights ? `Profile: ${weights.name}` : ""}
              </span>
              <button type="submit" disabled={savingWeights} className="me-btn me-btn-primary">
                {savingWeights ? "Recalculating..." : "Apply & Recalculate"}
              </button>
            </div>
          </form>
        </div>

        {/* Source Fingerprint Inspector & Evaluation */}
        <aside className="xl:col-span-5 space-y-4">
          {selectedDetail ? (
            <>
              {/* Fingerprint Profile */}
              <div className="me-panel p-4 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="me-mono text-[10px] uppercase" style={{ color: "var(--me-cyan)" }}>
                      Reliability Fingerprint · Sample / Stored
                    </div>
                    <h2 className="text-base font-semibold mt-0.5" style={{ color: "var(--me-text)" }}>
                      {selectedDetail.name}
                    </h2>
                    <p className="me-mono text-[11px]" style={{ color: "var(--me-muted)" }}>
                      {selectedDetail.domain_or_handle} · {selectedDetail.country_or_region ?? "Region unknown"}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="me-mono text-xl font-bold" style={{ color: "var(--me-cyan)" }}>
                      {latest ? `${latest.weighted_score}` : "--"}
                      <span className="text-xs font-normal" style={{ color: "var(--me-muted)" }}>/100</span>
                    </div>
                    <div className="me-mono text-[10px]" style={{ color: "var(--me-amber)" }}>
                      Admiralty {latest?.admiralty_code ?? "F6"}
                    </div>
                  </div>
                </div>

                {/* 5-Factor horizontal bars */}
                {latest ? (
                  <div className="space-y-2">
                    {[
                      { label: "Domain Reputation", val: latest.domain_reputation },
                      { label: "Historical Accuracy", val: latest.historical_accuracy },
                      { label: "Corroboration", val: latest.corroboration },
                      { label: "Transparency", val: latest.transparency },
                      { label: "Timeliness & Consistency", val: latest.timeliness_consistency },
                    ].map((dim) => (
                      <div key={dim.label} className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span style={{ color: "var(--me-muted)" }}>{dim.label}</span>
                          <span className="me-mono" style={{ color: "var(--me-text)" }}>{dim.val}/100</span>
                        </div>
                        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--me-abyss)" }}>
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, Math.max(0, dim.val))}%`,
                              background: dim.val >= 70 ? "var(--me-cyan)" : dim.val >= 45 ? "var(--me-amber)" : "var(--me-vermil)",
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs" style={{ color: "var(--me-muted)" }}>
                    No assessment recorded yet — submit an evaluation below.
                  </p>
                )}
              </div>

              {/* Evaluate Form */}
              <form onSubmit={handleEvaluate} className="me-panel-ink p-4 space-y-3">
                <div className="me-mono text-[11px] uppercase flex items-center gap-1.5" style={{ color: "var(--me-amber)" }}>
                  <Scale size={13} /> Record Analyst Evaluation
                </div>
                <div className="grid grid-cols-5 gap-2 text-xs">
                  {[
                    { label: "Domain", val: fDomain, set: setFDomain },
                    { label: "History", val: fHistory, set: setFHistory },
                    { label: "Corrob", val: fCorrob, set: setFCorrob },
                    { label: "Transp", val: fTransp, set: setFTransp },
                    { label: "Timely", val: fTime, set: setFTime },
                  ].map((f) => (
                    <label key={f.label} className="space-y-1">
                      <span className="block text-[10px]" style={{ color: "var(--me-muted)" }}>{f.label}</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={f.val}
                        onChange={(e) => f.set(Number(e.target.value))}
                        className="me-input me-mono px-2 py-1"
                      />
                    </label>
                  ))}
                </div>
                <input
                  type="text"
                  value={fRationale}
                  onChange={(e) => setFRationale(e.target.value)}
                  placeholder="Rationale / evidence notes..."
                  className="me-input"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs" style={{ color: "var(--me-muted)" }}>
                    <input
                      type="checkbox"
                      checked={cannotJudge}
                      onChange={(e) => setCannotJudge(e.target.checked)}
                    />
                    Cannot be judged (Grade F6)
                  </label>
                  <button type="submit" className="me-btn me-btn-amber">
                    Save Assessment
                  </button>
                </div>
              </form>

              {/* Assessment History */}
              <div className="me-panel-ink p-4 space-y-2.5">
                <div className="me-mono text-[11px] uppercase" style={{ color: "var(--me-muted)" }}>
                  Assessment History ({selectedDetail.assessments.length})
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {selectedDetail.assessments.map((a) => (
                    <div
                      key={a.id}
                      className="me-panel-abyss p-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="me-mono font-semibold" style={{ color: "var(--me-text)" }}>
                          {a.weighted_score}/100 ({a.admiralty_code})
                        </span>
                        <span className="me-mono text-[10px]" style={{ color: "var(--me-muted)" }}>
                          {a.assessed_by}
                        </span>
                      </div>
                      {a.rationale && (
                        <p className="text-[11px]" style={{ color: "var(--me-muted)" }}>{a.rationale}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="me-panel-ink p-6 text-center text-xs" style={{ color: "var(--me-muted)" }}>
              Select a source from the directory to inspect its reliability fingerprint.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
