import { FormEvent, useEffect, useState } from "react";
import { BookOpenCheck, Cpu, Download, FileText, Sparkles } from "lucide-react";
import {
  fetchIntelBriefs,
  fetchOllamaStatus,
  generateIntelBrief,
} from "../services/api";
import type { IntelBrief, OllamaStatus } from "../types";

export function Reports() {
  const [briefs, setBriefs] = useState<IntelBrief[]>([]);
  const [selected, setSelected] = useState<IntelBrief | null>(null);
  const [ollama, setOllama] = useState<OllamaStatus | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [sector, setSector] = useState("All Sectors");
  const [topic, setTopic] = useState("All Topics");
  const [minCredibility, setMinCredibility] = useState(50);
  const [modelOverride, setModelOverride] = useState("");
  const [includeSocial, setIncludeSocial] = useState(true);
  const [includeMedia, setIncludeMedia] = useState(true);

  const loadData = async () => {
    try {
      const [list, status] = await Promise.all([fetchIntelBriefs(), fetchOllamaStatus()]);
      setBriefs(list);
      setOllama(status);
      if (list.length > 0 && !selected) {
        setSelected(list[0]);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load intelligence briefs");
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    try {
      const created = await generateIntelBrief({
        title: title.trim() || undefined,
        sector,
        topic,
        min_credibility: minCredibility,
        model_override: modelOverride.trim() || undefined,
        include_social_warnings: includeSocial,
        include_media_forensics: includeMedia,
      });
      setSelected(created);
      setTitle("");
      await loadData();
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
    a.download = `iaf-osint-brief-${brief.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Ollama Status + Brief Generator */}
      <form
        onSubmit={handleGenerate}
        className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-sky-400" />
            Synthesize Verified Intelligence Brief (Local LLM / Citation Engine)
          </h3>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              ollama?.online
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border-amber-500/40 bg-amber-500/15 text-amber-300"
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            {ollama ? ollama.mode_label : "Checking Ollama..."}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 text-xs">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Custom Brief Title (optional)"
            className="md:col-span-4 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
          />
          <select
            value={sector}
            onChange={(e) => setSector(e.target.value)}
            className="md:col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-slate-100"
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
            className="md:col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-slate-100"
          >
            <option value="All Topics">All Topics</option>
            <option value="Airspace & Defence">Airspace &amp; Defence</option>
            <option value="Border & ISR">Border &amp; ISR</option>
            <option value="Electronic Warfare & Cyber">EW &amp; Cyber</option>
            <option value="Maritime Domain">Maritime Domain</option>
          </select>
          <div className="md:col-span-2 flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5">
            <span className="text-slate-400">Min Cred</span>
            <input
              type="number"
              min={0}
              max={100}
              value={minCredibility}
              onChange={(e) => setMinCredibility(Number(e.target.value))}
              className="w-14 bg-transparent text-sky-300 font-mono focus:outline-none"
            />
          </div>
          <input
            type="text"
            value={modelOverride}
            onChange={(e) => setModelOverride(e.target.value)}
            placeholder={ollama?.configured_model || "llama3"}
            className="md:col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-slate-300">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={includeSocial}
                onChange={(e) => setIncludeSocial(e.target.checked)}
              />
              Include Module 3 CIB Warnings
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={includeMedia}
                onChange={(e) => setIncludeMedia(e.target.checked)}
              />
              Include Module 4 Media Forensics
            </label>
          </div>
          <button
            type="submit"
            disabled={generating}
            className="rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-5 py-2 text-xs font-semibold text-white transition"
          >
            {generating ? "Synthesizing Brief..." : "Generate Cited Intelligence Brief"}
          </button>
        </div>
      </form>

      {/* Brief Archive + Viewer */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-4 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <FileText className="h-4 w-4 text-sky-400" />
            Brief Archive ({briefs.length})
          </h3>
          <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {briefs.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelected(b)}
                className={`w-full text-left rounded-lg border p-3.5 space-y-1 transition ${
                  selected?.id === b.id
                    ? "border-sky-500 bg-sky-950/30"
                    : "border-slate-800 bg-slate-950/70 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white truncate">{b.title}</span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-sky-300 shrink-0">
                    {b.event_count} CIT
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  {b.sector} · {b.generation_mode}
                </p>
              </button>
            ))}
          </div>
        </div>

        <div className="xl:col-span-8 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-5">
          {selected ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-white">{selected.title}</h3>
                  <p className="text-xs text-slate-400">
                    Model: {selected.model_name} · Mode: {selected.generation_mode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadMd(selected)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-medium text-slate-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export .MD
                </button>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-4 overflow-x-auto">
                <pre className="whitespace-pre-wrap font-sans text-xs text-slate-200 leading-relaxed">
                  {selected.brief_markdown}
                </pre>
              </div>

              <div className="space-y-2.5">
                <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <BookOpenCheck className="h-4 w-4 text-emerald-400" />
                  Verified Evidence Citations ({selected.citations.length})
                </h4>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {selected.citations.map((cit) => (
                    <div
                      key={cit.cit_id}
                      className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-sky-300">[{cit.cit_id}]</span>
                        <span className="font-mono text-[11px] text-slate-400">
                          Cred {cit.credibility_score}/100 · {cit.admiralty_code}
                        </span>
                      </div>
                      <p className="font-semibold text-slate-100">{cit.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {cit.source_name} · {cit.sector}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500">Select or generate an intelligence brief.</p>
          )}
        </div>
      </div>
    </div>
  );
}
