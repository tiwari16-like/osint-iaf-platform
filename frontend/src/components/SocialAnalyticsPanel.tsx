import { FormEvent, useEffect, useState } from "react";
import {
  AlertOctagon,
  BarChart3,
  Bot,
  Flame,
  MessageSquareWarning,
  Radio,
  Search,
  Send,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import {
  analyzeSocialSignal,
  fetchSocialAnalytics,
  fetchSocialFeed,
} from "../services/socialApi";
import type {
  PlatformType,
  SocialAnalyticsSummary,
  SocialAnalyzeResponse,
  SocialPost,
  ThreatLevel,
  ThreatStance,
} from "../types/social";

const THREAT_BADGE_STYLES: Record<ThreatLevel, string> = {
  Critical: "bg-rose-500/15 text-rose-300 border border-rose-500/40",
  Elevated: "bg-amber-500/15 text-amber-300 border border-amber-500/40",
  Routine: "bg-emerald-500/15 text-emerald-300 border border-emerald-500/40",
};

const STANCE_BADGE_STYLES: Record<ThreatStance, string> = {
  Hostile: "bg-rose-950/70 text-rose-300 border border-rose-800/70",
  "Disinfo-Alert": "bg-fuchsia-950/70 text-fuchsia-300 border border-fuchsia-800/70",
  "Fear-Panic": "bg-amber-950/70 text-amber-300 border border-amber-800/70",
  Neutral: "bg-slate-800 text-slate-300 border border-slate-700",
  "Verified-Info": "bg-sky-950/70 text-sky-300 border border-sky-800/70",
};

export function SocialAnalyticsPanel() {
  const [summary, setSummary] = useState<SocialAnalyticsSummary | null>(null);
  const [feed, setFeed] = useState<SocialPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Feed filter state
  const [platformFilter, setPlatformFilter] = useState<PlatformType | "">("");
  const [threatFilter, setThreatFilter] = useState<ThreatLevel | "">("");
  const [narrativeFilter, setNarrativeFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Live ad-hoc signal analyzer state
  const [sampleText, setSampleText] = useState<string>(
    "URGENT BREAKING: Multiple forward airbases put on blackout after unconfirmed radar breach. SHARE NOW!"
  );
  const [samplePlatform, setSamplePlatform] = useState<PlatformType>("X");
  const [sampleHandle, setSampleHandle] = useState<string>("@new_intel_bot");
  const [sampleAgeDays, setSampleAgeDays] = useState<number>(7);
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<SocialAnalyzeResponse | null>(null);

  useEffect(() => {
    let active = true;
    const loadSummary = async () => {
      try {
        const data = await fetchSocialAnalytics();
        if (active) {
          setSummary(data);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load social analytics");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadSummary();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadFeed = async () => {
      try {
        const items = await fetchSocialFeed({
          platform: platformFilter,
          threat_level: threatFilter,
          narrative: narrativeFilter,
          q: searchQuery,
        });
        if (active) setFeed(items);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load signal feed");
        }
      }
    };
    void loadFeed();
    return () => {
      active = false;
    };
  }, [platformFilter, threatFilter, narrativeFilter, searchQuery]);

  const handleAnalyzeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!sampleText.trim()) return;
    setAnalyzing(true);
    try {
      const res = await analyzeSocialSignal({
        text: sampleText,
        platform: samplePlatform,
        handle: sampleHandle || "@unverified_handle",
        account_age_days: Number.isFinite(sampleAgeDays) ? sampleAgeDays : 10,
        verified_source: false,
        region: "Western Sector",
        narrative: "Analyst Ad-Hoc Check",
      });
      setAnalysisResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Signal analysis failed");
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 text-sm text-slate-400">
        Loading Module 3 Social Intelligence Analytics...
      </div>
    );
  }

  if (error && !summary) {
    return (
      <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-6 text-sm text-amber-300">
        Social Analytics unavailable: {error}
      </div>
    );
  }

  if (!summary) return null;

  const maxHourlyTotal = Math.max(1, ...summary.hourly_timeline.map((h) => h.total_posts));

  return (
    <section className="space-y-6">
      {/* Mode Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Radio className="h-4 w-4 text-sky-400" />
          <span className="text-sm font-semibold text-white">
            Module 3 · Social Media Stack &amp; Information-Warfare Analytics
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
          Adapter Mode: {summary.adapter_mode.toUpperCase()} (Offline Defence Dataset)
        </span>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          icon={<BarChart3 className="h-4 w-4 text-sky-400" />}
          label="Monitored Signals"
          value={String(summary.total_posts)}
          subtext="Across X, Telegram & Reddit"
        />
        <KpiCard
          icon={<AlertOctagon className="h-4 w-4 text-rose-400" />}
          label="Critical CIB Alerts"
          value={String(summary.critical_alerts)}
          subtext="Amplification score ≥ 70"
        />
        <KpiCard
          icon={<Bot className="h-4 w-4 text-amber-400" />}
          label="Avg Amplification Risk"
          value={`${summary.avg_amplification}/100`}
          subtext="Burst & copy-pasta heuristic"
        />
        <KpiCard
          icon={<Flame className="h-4 w-4 text-fuchsia-400" />}
          label="Dominant Narrative"
          value={summary.dominant_narrative}
          subtext={`Avg sentiment: ${summary.avg_sentiment >= 0 ? "+" : ""}${summary.avg_sentiment}`}
          compactValue
        />
      </div>

      {/* Charts & Narrative Clusters */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Hourly Velocity & Spike Chart */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-sky-400" />
              Hourly Signal Velocity &amp; Anomaly Spikes
            </h2>
            <span className="text-xs text-slate-400">UTC Window</span>
          </div>

          <div className="space-y-3">
            {summary.hourly_timeline.map((point) => {
              const totalWidth = Math.round((point.total_posts / maxHourlyTotal) * 100);
              const riskWidth = Math.round((point.high_risk_posts / maxHourlyTotal) * 100);
              return (
                <div key={point.hour_label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-slate-300 flex items-center gap-2">
                      {point.hour_label}
                      {point.is_spike && (
                        <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300 border border-rose-500/40">
                          SPIKE
                        </span>
                      )}
                    </span>
                    <span className="text-slate-400">
                      {point.total_posts} posts ({point.high_risk_posts} high-risk) · Sent{" "}
                      {point.avg_sentiment >= 0 ? "+" : ""}
                      {point.avg_sentiment}
                    </span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-950 overflow-hidden relative border border-slate-800">
                    <div
                      className="h-full bg-sky-500/50 rounded-full"
                      style={{ width: `${totalWidth}%` }}
                    />
                    <div
                      className="h-full bg-rose-500/80 rounded-full absolute top-0 left-0"
                      style={{ width: `${riskWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-800 flex flex-wrap gap-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-sky-500/60" /> Total Volume
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-rose-500/80" /> Critical / Elevated
            </span>
          </div>
        </div>

        {/* Narrative Threat Clusters */}
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-400" />
              Active Narrative Clusters &amp; Stance Breakdown
            </h2>
            <span className="text-xs text-slate-400">Click narrative to filter feed</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {summary.narrative_clusters.map((cluster) => {
              const selected = narrativeFilter === cluster.narrative;
              return (
                <button
                  key={cluster.narrative}
                  type="button"
                  onClick={() =>
                    setNarrativeFilter(selected ? "" : cluster.narrative)
                  }
                  className={`text-left rounded-lg border p-3.5 transition ${
                    selected
                      ? "border-sky-500 bg-sky-950/30"
                      : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-white">{cluster.narrative}</p>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        STANCE_BADGE_STYLES[cluster.dominant_stance]
                      }`}
                    >
                      {cluster.dominant_stance}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-xs text-slate-400">
                    <span>
                      {cluster.post_count} posts · {cluster.velocity_per_hour}/hr
                    </span>
                    <span className="text-rose-300 font-medium">
                      {cluster.critical_count} critical
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${Math.min(100, cluster.avg_amplification)}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Avg Amplification: {cluster.avg_amplification}/100 · Sentiment:{" "}
                    {cluster.avg_sentiment >= 0 ? "+" : ""}
                    {cluster.avg_sentiment}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Stance & Platform chips */}
          <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-400 mr-1">Stances:</span>
            {summary.stance_breakdown.map((item) => (
              <span
                key={item.stance}
                className={`rounded-full px-2.5 py-0.5 font-medium ${
                  STANCE_BADGE_STYLES[item.stance]
                }`}
              >
                {item.stance}: {item.count}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Live Analyst Signal Checker */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <MessageSquareWarning className="h-4 w-4 text-sky-400" />
            Live Signal &amp; Bot-Amplification Analyzer
          </h2>
          <span className="text-xs text-slate-400">
            Test any suspicious post against stream baseline
          </span>
        </div>

        <form onSubmit={handleAnalyzeSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-6">
            <textarea
              rows={2}
              value={sampleText}
              onChange={(e) => setSampleText(e.target.value)}
              placeholder="Paste suspicious social media post or Telegram message..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-[11px] text-slate-400 mb-1">Platform</label>
            <select
              value={samplePlatform}
              onChange={(e) => setSamplePlatform(e.target.value as PlatformType)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm text-slate-100"
            >
              <option value="X">X</option>
              <option value="Telegram">Telegram</option>
              <option value="Reddit">Reddit</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-[11px] text-slate-400 mb-1">Account Age (days)</label>
            <input
              type="number"
              min={0}
              max={5000}
              value={sampleAgeDays}
              onChange={(e) => setSampleAgeDays(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm text-slate-100"
            />
          </div>
          <div className="md:col-span-2 flex flex-col justify-end">
            <input
              type="text"
              value={sampleHandle}
              onChange={(e) => setSampleHandle(e.target.value)}
              placeholder="@handle"
              className="mb-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200"
            />
            <button
              type="submit"
              disabled={analyzing}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-3 py-2 text-xs font-semibold text-white transition"
            >
              <Send className="h-3.5 w-3.5" />
              {analyzing ? "Scoring..." : "Analyze Signal"}
            </button>
          </div>
        </form>

        {analysisResult && (
          <div className="rounded-lg border border-slate-700 bg-slate-950/80 p-4 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  THREAT_BADGE_STYLES[analysisResult.post.threat_level]
                }`}
              >
                {analysisResult.post.threat_level} · {analysisResult.post.amplification_score}/100
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  STANCE_BADGE_STYLES[analysisResult.post.stance]
                }`}
              >
                Stance: {analysisResult.post.stance}
              </span>
              <span className="text-xs text-slate-400">
                Sentiment: {analysisResult.post.sentiment_score >= 0 ? "+" : ""}
                {analysisResult.post.sentiment_score}
              </span>
              {analysisResult.post.flag_reasons.map((reason) => (
                <span
                  key={reason}
                  className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-amber-300 border border-slate-700"
                >
                  {reason}
                </span>
              ))}
            </div>
            <p className="text-xs text-slate-300">{analysisResult.analyst_note}</p>
          </div>
        )}
      </div>

      {/* Filterable Signal & Amplification Feed */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-white">
            Flagged Social Signal Feed ({feed.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-500 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search text, handle, sector..."
                className="rounded-lg border border-slate-700 bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as PlatformType | "")}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="">All Platforms</option>
              <option value="X">X</option>
              <option value="Telegram">Telegram</option>
              <option value="Reddit">Reddit</option>
            </select>

            <select
              value={threatFilter}
              onChange={(e) => setThreatFilter(e.target.value as ThreatLevel | "")}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="">All Risk Levels</option>
              <option value="Critical">Critical</option>
              <option value="Elevated">Elevated</option>
              <option value="Routine">Routine</option>
            </select>

            {narrativeFilter && (
              <button
                type="button"
                onClick={() => setNarrativeFilter("")}
                className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1.5 text-xs text-sky-300"
              >
                Clear: {narrativeFilter} ×
              </button>
            )}
          </div>
        </div>

        <div className="space-y-3">
          {feed.map((post) => (
            <div
              key={post.id}
              className="rounded-lg border border-slate-800 bg-slate-950/70 p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded bg-slate-800 px-2 py-0.5 font-semibold text-slate-200">
                    {post.platform}
                  </span>
                  <span className="font-mono text-sky-300">{post.handle}</span>
                  <span className="text-slate-500">
                    · Age: {post.account_age_days}d · {post.region}
                  </span>
                  {post.verified_source && (
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                      VERIFIED SOURCE
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      STANCE_BADGE_STYLES[post.stance]
                    }`}
                  >
                    {post.stance}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      THREAT_BADGE_STYLES[post.threat_level]
                    }`}
                  >
                    {post.threat_level} · {post.amplification_score}/100
                  </span>
                </div>
              </div>

              <p className="text-sm text-slate-200 leading-relaxed">{post.text}</p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-400">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-slate-500">Flags:</span>
                  {post.flag_reasons.length > 0 ? (
                    post.flag_reasons.map((reason) => (
                      <span
                        key={reason}
                        className="rounded bg-slate-900 border border-slate-700 px-1.5 py-0.5 font-mono text-amber-300"
                      >
                        {reason}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-500">None</span>
                  )}
                </div>
                <span>
                  Narrative: <strong className="text-slate-300">{post.narrative}</strong> · Sent:{" "}
                  {post.sentiment_score >= 0 ? "+" : ""}
                  {post.sentiment_score} · {post.timestamp}
                </span>
              </div>
            </div>
          ))}

          {feed.length === 0 && (
            <p className="text-center text-xs text-slate-500 py-6">
              No signals match the active filters.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

interface KpiCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  subtext: string;
  compactValue?: boolean;
}

function KpiCard({ icon, label, value, subtext, compactValue }: KpiCardProps) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-400">{label}</span>
        {icon}
      </div>
      <p className={compactValue ? "text-base font-bold text-white" : "text-2xl font-bold text-white"}>
        {value}
      </p>
      <p className="text-xs text-slate-500">{subtext}</p>
    </div>
  );
}
