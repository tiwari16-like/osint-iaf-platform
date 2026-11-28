import { FormEvent, useEffect, useState } from "react";
import { Plus, Scale, ShieldCheck, Sliders, Trash2 } from "lucide-react";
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

const TIER_STYLES: Record<string, string> = {
  HIGH_TRUST: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  MODERATE_TRUST: "bg-sky-500/15 text-sky-300 border-sky-500/40",
  LOW_TRUST: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  UNRELIABLE: "bg-rose-500/15 text-rose-300 border-rose-500/40",
};

export function Credibility() {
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
  const [newName, setNewName] = useState("");
  const [newDomain, setNewDomain] = useState("");
  const [newType, setNewType] = useState<SourceType>("news");
  const [newRegion, setNewRegion] = useState("India");

  // Evaluation form
  const [evalTargetId, setEvalTargetId] = useState<number>(0);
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
      if (srcList.length > 0 && evalTargetId === 0) {
        setEvalTargetId(srcList[0].id);
        const det = await fetchSourceDetail(srcList[0].id);
        setSelectedDetail(det);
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
    setEvalTargetId(id);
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
      setWDomain(updated.w_domain_reputation);
      setWHistory(updated.w_historical_accuracy);
      setWCorrob(updated.w_corroboration);
      setWTransp(updated.w_transparency);
      setWTime(updated.w_timeliness_consistency);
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
      setStatusMsg(`Registered source '${created.name}'.`);
      await loadAll();
      await handleSelectSource(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Source registration failed");
    }
  };

  const handleEvaluate = async (e: FormEvent) => {
    e.preventDefault();
    if (!evalTargetId) return;
    try {
      await evaluateSource({
        source_id: evalTargetId,
        domain_reputation: fDomain,
        historical_accuracy: fHistory,
        corroboration: fCorrob,
        transparency: fTransp,
        timeliness_consistency: fTime,
        cannot_be_judged: cannotJudge,
        rationale: fRationale || "Analyst periodic review",
        assessed_by: "iaf_analyst",
      });
      setFRationale("");
      setStatusMsg("Assessment recorded with updated NATO Admiralty grade.");
      await loadAll();
      await handleSelectSource(evalTargetId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Evaluation failed");
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteSource(id);
      if (selectedDetail?.id === id) setSelectedDetail(null);
      setStatusMsg(`Deleted source #${id}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const rawWeightSum = (wDomain + wHistory + wCorrob + wTransp + wTime).toFixed(2);

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-300">
          {statusMsg}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Configurable Weights */}
        <form
          onSubmit={handleSaveWeights}
          className="xl:col-span-5 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sliders className="h-4 w-4 text-sky-400" />
              Configurable Scoring Weights
            </h3>
            <span className="font-mono text-xs text-slate-400">
              Raw sum: {rawWeightSum} → auto-normalized
            </span>
          </div>

          <div className="space-y-3 text-xs">
            {[
              { label: "Domain Reputation", val: wDomain, set: setWDomain },
              { label: "Historical Accuracy", val: wHistory, set: setWHistory },
              { label: "Cross-Corroboration", val: wCorrob, set: setWCorrob },
              { label: "Editorial Transparency", val: wTransp, set: setWTransp },
              { label: "Timeliness & Consistency", val: wTime, set: setWTime },
            ].map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between text-slate-300">
                  <span>{item.label}</span>
                  <span className="font-mono text-sky-300">{item.val.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={item.val}
                  onChange={(e) => item.set(Number(e.target.value))}
                  className="w-full accent-sky-500"
                />
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={savingWeights}
            className="w-full rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 py-2 text-xs font-semibold text-white transition"
          >
            {savingWeights ? "Recalculating..." : "Apply Weights & Recalculate All Scores"}
          </button>
          {weights && (
            <p className="text-[11px] text-slate-500">
              Active profile: {weights.name} · Updated {new Date(weights.updated_at).toLocaleString()}
            </p>
          )}
        </form>

        {/* Register Source + Evaluate Source */}
        <div className="xl:col-span-7 space-y-6">
          <form
            onSubmit={handleCreateSource}
            className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-3"
          >
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Plus className="h-4 w-4 text-emerald-400" />
              Register Monitored OSINT Source
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Outlet / Channel Name"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
              />
              <input
                type="text"
                required
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="domain.com or @handle"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
              />
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as SourceType)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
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
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-semibold text-white"
                >
                  Add
                </button>
              </div>
            </div>
          </form>

          <form
            onSubmit={handleEvaluate}
            className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Scale className="h-4 w-4 text-amber-400" />
                Evaluate Source Credibility (0–100)
              </h3>
              <select
                value={evalTargetId}
                onChange={(e) => void handleSelectSource(Number(e.target.value))}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
              >
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.domain_or_handle})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-xs">
              {[
                { label: "Domain", val: fDomain, set: setFDomain },
                { label: "History", val: fHistory, set: setFHistory },
                { label: "Corrob.", val: fCorrob, set: setFCorrob },
                { label: "Transp.", val: fTransp, set: setFTransp },
                { label: "Timely", val: fTime, set: setFTime },
              ].map((f) => (
                <label key={f.label} className="space-y-1">
                  <span className="block text-slate-400">{f.label}</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={f.val}
                    onChange={(e) => f.set(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100 font-mono"
                  />
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={fRationale}
                onChange={(e) => setFRationale(e.target.value)}
                placeholder="Analyst rationale / verification notes..."
                className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
              />
              <label className="flex items-center gap-1.5 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={cannotJudge}
                  onChange={(e) => setCannotJudge(e.target.checked)}
                />
                Override Grade F6
              </label>
              <button
                type="submit"
                className="rounded-lg bg-amber-600 hover:bg-amber-500 px-4 py-2 text-xs font-semibold text-white"
              >
                Score &amp; Persist
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Sources Registry + Timeline */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Monitored Source Credibility Matrix ({sources.length})
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search name or domain..."
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200"
              />
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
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
            <p className="text-xs text-slate-400">Loading sources...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Source</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Score</th>
                    <th className="py-2 pr-3">Admiralty</th>
                    <th className="py-2 pr-3">Trust Tier</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {sources.map((src) => {
                    const latest = src.latest_assessment;
                    const selected = selectedDetail?.id === src.id;
                    return (
                      <tr
                        key={src.id}
                        onClick={() => void handleSelectSource(src.id)}
                        className={`cursor-pointer transition ${
                          selected ? "bg-sky-950/30" : "hover:bg-slate-950/60"
                        }`}
                      >
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-white">{src.name}</p>
                          <p className="font-mono text-[11px] text-slate-400">
                            {src.domain_or_handle}
                          </p>
                        </td>
                        <td className="py-3 pr-3 uppercase text-[11px] text-slate-400">
                          {src.source_type}
                        </td>
                        <td className="py-3 pr-3 font-mono font-bold text-white">
                          {latest ? `${latest.weighted_score}/100` : "Unscored"}
                        </td>
                        <td className="py-3 pr-3">
                          <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-sky-300 border border-slate-700">
                            {latest ? latest.admiralty_code : "--"}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          {latest ? (
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                TIER_STYLES[latest.risk_tier] || ""
                              }`}
                            >
                              {latest.risk_tier}
                            </span>
                          ) : (
                            <span className="text-slate-500">Pending</span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDelete(src.id);
                            }}
                            title="Delete source"
                            className="text-slate-500 hover:text-rose-400 p-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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

        {/* Assessment Timeline */}
        <div className="xl:col-span-4 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">
            Source Assessment History
          </h3>
          {selectedDetail ? (
            <div className="space-y-3">
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                <p className="text-xs font-semibold text-sky-300">{selectedDetail.name}</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {selectedDetail.notes || "No analyst notes."}
                </p>
              </div>
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {selectedDetail.assessments.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-white">
                        {a.weighted_score}/100 ({a.admiralty_code})
                      </span>
                      <span className="text-[10px] text-slate-500">{a.assessed_by}</span>
                    </div>
                    {a.rationale && <p className="text-[11px] text-slate-400">{a.rationale}</p>}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Select a source row to inspect timeline.</p>
          )}
        </div>
      </div>
    </div>
  );
}
