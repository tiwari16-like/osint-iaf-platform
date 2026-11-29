/**
 * M3 — NARRATIVE FIELD
 * Spatial social-analysis view: narrative clusters, simulated/live adapter status,
 * post inspection, and custom signal analyzer.
 */
import { FormEvent, useEffect, useState } from "react";
import { Radio, Search, Send } from "lucide-react";
import {
  analyzeSocialSignal,
  fetchSocialAnalytics,
  fetchSocialFeed,
} from "../services/socialApi";
import type {
  PlatformType,
  SocialAnalyticsSummary,
  SocialPost,
  ThreatLevel,
} from "../types/social";

const THREAT_BADGE: Record<ThreatLevel, string> = {
  Critical: "me-badge-vermil",
  Elevated: "me-badge-amber",
  Routine: "me-badge-cyan",
};

export function NarrativeField() {
  const [analytics, setAnalytics] = useState<SocialAnalyticsSummary | null>(null);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [selectedPost, setSelectedPost] = useState<SocialPost | null>(null);

  const [adapterMode, setAdapterMode] = useState<string>("auto");
  const [platformFilter, setPlatformFilter] = useState<PlatformType | "">("");
  const [threatFilter, setThreatFilter] = useState<ThreatLevel | "">("");
  const [narrativeFilter, setNarrativeFilter] = useState<string>("");
  const [searchQ, setSearchQ] = useState<string>("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Custom signal analyzer
  const [customText, setCustomText] = useState("");
  const [customPlatform, setCustomPlatform] = useState<PlatformType>("Reddit");
  const [customHandle, setCustomHandle] = useState("@analyst_test");
  const [analyzing, setAnalyzing] = useState(false);
  const [analystNote, setAnalystNote] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const [sum, feed] = await Promise.all([
        fetchSocialAnalytics(adapterMode),
        fetchSocialFeed({
          adapter: adapterMode,
          platform: platformFilter,
          threat_level: threatFilter,
          narrative: narrativeFilter,
          q: searchQ,
        }),
      ]);
      setAnalytics(sum);
      setPosts(feed);
      if (feed.length > 0 && !selectedPost) {
        setSelectedPost(feed[0]);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load social narrative field");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adapterMode, platformFilter, threatFilter, narrativeFilter, searchQ]);

  const handleAnalyze = async (e: FormEvent) => {
    e.preventDefault();
    if (!customText.trim()) return;
    setAnalyzing(true);
    setError(null);
    try {
      const res = await analyzeSocialSignal({
        text: customText.trim(),
        platform: customPlatform,
        handle: customHandle.trim() || "@analyst_test",
        account_age_days: 120,
        verified_source: false,
        region: "Unspecified",
        narrative: narrativeFilter || "Custom Signal Probe",
      });
      setSelectedPost(res.post);
      setAnalystNote(res.analyst_note);
      setCustomText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Signal analysis failed");
    } finally {
      setAnalyzing(false);
    }
  };

  const isSimulated =
    !analytics ||
    analytics.adapter_mode.toLowerCase().includes("sim") ||
    posts.some((p) => p.is_simulated);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="me-display text-2xl" style={{ color: "var(--me-text)" }}>
              Narrative Field
            </h1>
            {isSimulated && <span className="simdata-label">SIMULATED DATA</span>}
            {analytics && (
              <span className="me-mono text-[10px] me-badge-blue rounded px-2 py-0.5 uppercase">
                MODE: {analytics.adapter_mode}
              </span>
            )}
          </div>
          <p className="text-xs mt-0.5" style={{ color: "var(--me-muted)" }}>
            Stance, sentiment, and coordination outputs are heuristic indicators — requires analyst verification.
          </p>
        </div>

        <select
          value={adapterMode}
          onChange={(e) => setAdapterMode(e.target.value)}
          className="me-input"
          style={{ width: 170 }}
          aria-label="Select social adapter mode"
        >
          <option value="auto">Adapter: Auto</option>
          <option value="simulated">Adapter: Simulated</option>
          <option value="reddit_live">Adapter: Reddit Public JSON</option>
        </select>
      </div>

      {error && <div className="me-panel-ink px-4 py-2 text-xs me-badge-vermil">{error}</div>}
      {analystNote && (
        <div className="me-panel-ink px-4 py-2 text-xs me-badge-cyan">
          Signal Probe: {analystNote}
        </div>
      )}

      {/* Narrative Clusters */}
      {analytics && (
        <section aria-label="Narrative clusters" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {analytics.narrative_clusters.map((cl) => {
            const active = narrativeFilter === cl.narrative;
            return (
              <button
                key={cl.narrative}
                type="button"
                onClick={() => setNarrativeFilter(active ? "" : cl.narrative)}
                className="me-panel-ink p-3.5 text-left space-y-1.5 me-transition"
                style={{
                  borderColor: active ? "var(--me-cyan)" : "var(--me-border)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="me-mono text-[10px] uppercase" style={{ color: "var(--me-cyan)" }}>
                    {cl.dominant_stance}
                  </span>
                  <span className="me-mono text-[10px]" style={{ color: "var(--me-amber)" }}>
                    {cl.post_count} posts
                  </span>
                </div>
                <div className="text-xs font-semibold truncate" style={{ color: "var(--me-text)" }}>
                  {cl.narrative}
                </div>
                <div className="me-mono text-[10px]" style={{ color: "var(--me-muted)" }}>
                  Heuristic amp: {cl.avg_amplification.toFixed(1)} · Crit: {cl.critical_count}
                </div>
              </button>
            );
          })}
        </section>
      )}

      {/* Main Split: Feed (7) + Inspector & Probe (5) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 me-panel-ink p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[160px]">
              <Search size={12} className="absolute left-2.5 top-2.5" style={{ color: "var(--me-muted)" }} />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Filter posts, handles, regions..."
                className="me-input pl-7"
              />
            </div>
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as PlatformType | "")}
              className="me-input"
              style={{ width: 120 }}
            >
              <option value="">All Platforms</option>
              <option value="X">X (Sim)</option>
              <option value="Telegram">Telegram (Sim)</option>
              <option value="Reddit">Reddit</option>
            </select>
            <select
              value={threatFilter}
              onChange={(e) => setThreatFilter(e.target.value as ThreatLevel | "")}
              className="me-input"
              style={{ width: 120 }}
            >
              <option value="">All Levels</option>
              <option value="Critical">Critical</option>
              <option value="Elevated">Elevated</option>
              <option value="Routine">Routine</option>
            </select>
          </div>

          {loading ? (
            <div className="space-y-2 py-4">
              <div className="skeleton h-16 w-full" />
              <div className="skeleton h-16 w-full" />
            </div>
          ) : posts.length === 0 ? (
            <p className="text-xs py-8 text-center" style={{ color: "var(--me-muted)" }}>
              No social signals match the current filters.
            </p>
          ) : (
            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {posts.map((p) => {
                const isSel = selectedPost?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPost(p)}
                    className="w-full text-left me-panel-abyss p-3 space-y-1.5 me-transition"
                    style={{ borderColor: isSel ? "var(--me-cyan)" : "var(--me-border)" }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="me-mono text-[10px]" style={{ color: "var(--me-cyan)" }}>
                        {p.platform} · {p.handle} · {p.region}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {p.is_simulated && <span className="simdata-label">SIM</span>}
                        <span className={`me-mono rounded px-1.5 py-0.5 text-[10px] ${THREAT_BADGE[p.threat_level]}`}>
                          {p.threat_level}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: "var(--me-text)" }}>
                      {p.text}
                    </p>
                    <div className="me-mono text-[10px]" style={{ color: "var(--me-muted)" }}>
                      Cluster: {p.narrative} · Amp: {p.amplification_score}/100 · Sent: {p.sentiment_score.toFixed(2)}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <aside className="xl:col-span-5 space-y-4">
          {selectedPost && (
            <div className="me-panel p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="me-mono text-[10px] uppercase" style={{ color: "var(--me-cyan)" }}>
                  Signal Inspector
                </span>
                {selectedPost.is_simulated && <span className="simdata-label">SIMULATED DATA</span>}
              </div>
              <div className="text-sm font-semibold" style={{ color: "var(--me-text)" }}>
                {selectedPost.handle} ({selectedPost.platform})
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--me-muted)" }}>
                {selectedPost.text}
              </p>
              <div className="me-panel-abyss p-3 space-y-1 me-mono text-[11px]">
                <div>Narrative Cluster: {selectedPost.narrative}</div>
                <div>Heuristic Stance: {selectedPost.stance}</div>
                <div>Heuristic Coordination Score: {selectedPost.amplification_score}/100</div>
                <div>Account Age: {selectedPost.account_age_days} days</div>
                <div>Region: {selectedPost.region}</div>
              </div>
              {selectedPost.flag_reasons.length > 0 && (
                <div className="space-y-1">
                  <div className="me-mono text-[10px] uppercase" style={{ color: "var(--me-amber)" }}>
                    Heuristic Coordination Indicators (Requires Review)
                  </div>
                  <ul className="space-y-1 text-xs" style={{ color: "var(--me-muted)" }}>
                    {selectedPost.flag_reasons.map((r) => (
                      <li key={r}>• {r}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Custom Signal Probe */}
          <form onSubmit={handleAnalyze} className="me-panel-ink p-4 space-y-3">
            <div className="me-mono text-[11px] uppercase flex items-center gap-1.5" style={{ color: "var(--me-cyan)" }}>
              <Radio size={13} /> Evaluate Custom Post Text
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={customPlatform}
                onChange={(e) => setCustomPlatform(e.target.value as PlatformType)}
                className="me-input"
              >
                <option value="Reddit">Reddit</option>
                <option value="X">X</option>
                <option value="Telegram">Telegram</option>
              </select>
              <input
                type="text"
                value={customHandle}
                onChange={(e) => setCustomHandle(e.target.value)}
                placeholder="@handle"
                className="me-input"
              />
            </div>
            <textarea
              rows={3}
              required
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="Paste post text to compute VADER sentiment and heuristic amplification indicators..."
              className="me-input"
            />
            <button type="submit" disabled={analyzing} className="me-btn me-btn-primary w-full">
              <Send size={12} /> {analyzing ? "Evaluating..." : "Run Heuristic Check"}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
