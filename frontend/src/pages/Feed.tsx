import { FormEvent, useEffect, useState } from "react";
import {
  BookmarkPlus,
  Filter,
  Globe,
  Newspaper,
  Radio,
  Rss,
  Trash2,
} from "lucide-react";
import { SocialAnalyticsPanel } from "../components/SocialAnalyticsPanel";
import {
  analyzeOsintArticle,
  createWatchlist,
  deleteWatchlist,
  fetchOpensourceOverview,
  fetchOsintArticles,
  fetchWatchlists,
  ingestRssFeed,
} from "../services/api";
import type { OpensourceOverview, OsintArticle, Watchlist } from "../types";

export function Feed() {
  const [activeTab, setActiveTab] = useState<"opensource" | "social">("opensource");

  // Module 2 state
  const [overview, setOverview] = useState<OpensourceOverview | null>(null);
  const [articles, setArticles] = useState<OsintArticle[]>([]);
  const [watchlists, setWatchlists] = useState<Watchlist[]>([]);
  const [hideDuplicates, setHideDuplicates] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [topicFilter, setTopicFilter] = useState("all");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // RSS form
  const [rssUrl, setRssUrl] = useState("https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3");
  const [rssSourceName, setRssSourceName] = useState("PIB Defence RSS");
  const [ingestingRss, setIngestingRss] = useState(false);

  // Manual / URL analyzer
  const [artTitle, setArtTitle] = useState("");
  const [artText, setArtText] = useState("");
  const [artUrl, setArtUrl] = useState("");
  const [analyzingArt, setAnalyzingArt] = useState(false);

  // Watchlist form
  const [wlName, setWlName] = useState("");
  const [wlKeywords, setWlKeywords] = useState("");

  const loadModule2 = async () => {
    try {
      const [ov, arts, wls] = await Promise.all([
        fetchOpensourceOverview(),
        fetchOsintArticles({
          topic: topicFilter,
          hideDuplicates,
          q: searchQ,
        }),
        fetchWatchlists(),
      ]);
      setOverview(ov);
      setArticles(arts);
      setWatchlists(wls);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load open-source OSINT feed");
    }
  };

  useEffect(() => {
    if (activeTab === "opensource") {
      void loadModule2();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, hideDuplicates, searchQ, topicFilter]);

  const handleRssIngest = async (e: FormEvent) => {
    e.preventDefault();
    if (!rssUrl.trim()) return;
    setIngestingRss(true);
    try {
      const res = await ingestRssFeed({
        feed_url: rssUrl,
        source_name: rssSourceName,
        topic: "Defence & Aerospace",
        limit: 5,
      });
      setNotice(res.message);
      await loadModule2();
    } catch (err) {
      setError(err instanceof Error ? err.message : "RSS ingestion failed");
    } finally {
      setIngestingRss(false);
    }
  };

  const handleArticleAnalyze = async (e: FormEvent) => {
    e.preventDefault();
    if (!artTitle.trim()) return;
    setAnalyzingArt(true);
    try {
      const created = await analyzeOsintArticle({
        title: artTitle,
        text: artText || undefined,
        url: artUrl || undefined,
        source_name: "Analyst Submission",
        topic: "Defence & Aerospace",
      });
      setArtTitle("");
      setArtText("");
      setArtUrl("");
      setNotice(
        `Analyzed '${created.title}' → Sector: ${created.sector}, Locations: ${
          created.entities_locations.join(", ") || "None"
        }${created.is_duplicate ? " (Flagged Duplicate)" : ""}`
      );
      await loadModule2();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Article analysis failed");
    } finally {
      setAnalyzingArt(false);
    }
  };

  const handleCreateWatchlist = async (e: FormEvent) => {
    e.preventDefault();
    if (!wlName.trim() || !wlKeywords.trim()) return;
    try {
      await createWatchlist({
        name: wlName,
        topic: "Custom Watchlist",
        keywords: wlKeywords.split(",").map((s) => s.trim()).filter(Boolean),
      });
      setWlName("");
      setWlKeywords("");
      setNotice("Watchlist added.");
      await loadModule2();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add watchlist");
    }
  };

  const handleDeleteWatchlist = async (id: number) => {
    try {
      await deleteWatchlist(id);
      await loadModule2();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  return (
    <div className="space-y-6">
      {/* Module 2 vs Module 3 Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("opensource")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === "opensource"
              ? "bg-sky-600 text-white"
              : "bg-slate-900 text-slate-400 border border-slate-800 hover:text-white"
          }`}
        >
          <Newspaper className="h-4 w-4" />
          Module 2 · Open-Source News, RSS &amp; Watchlists
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("social")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === "social"
              ? "bg-sky-600 text-white"
              : "bg-slate-900 text-slate-400 border border-slate-800 hover:text-white"
          }`}
        >
          <Radio className="h-4 w-4" />
          Module 3 · Social Media Stack &amp; CIB Analytics
        </button>
      </div>

      {activeTab === "social" ? (
        <SocialAnalyticsPanel />
      ) : (
        <div className="space-y-6">
          {notice && (
            <div className="rounded-lg border border-sky-500/40 bg-sky-950/30 px-4 py-2.5 text-xs text-sky-300">
              {notice}
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          {/* Overview KPIs */}
          {overview && (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                <p className="text-xs text-slate-400">Ingested Articles</p>
                <p className="text-2xl font-bold text-white mt-1">{overview.total_articles}</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                <p className="text-xs text-slate-400">Unique Intelligence</p>
                <p className="text-2xl font-bold text-emerald-400 mt-1">
                  {overview.unique_articles}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                <p className="text-xs text-slate-400">Deduplicated Clones</p>
                <p className="text-2xl font-bold text-amber-400 mt-1">
                  {overview.duplicate_articles}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                <p className="text-xs text-slate-400">Active Watchlists</p>
                <p className="text-2xl font-bold text-sky-400 mt-1">
                  {overview.active_watchlists}
                </p>
              </div>
            </div>
          )}

          {/* RSS Ingestion + Custom Text/URL Analyzer */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleRssIngest}
              className="lg:col-span-5 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-3"
            >
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Rss className="h-4 w-4 text-amber-400" />
                RSS / Atom Feed Ingestion (With Fallback)
              </h3>
              <input
                type="url"
                required
                value={rssUrl}
                onChange={(e) => setRssUrl(e.target.value)}
                placeholder="https://example.com/rss.xml"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={rssSourceName}
                  onChange={(e) => setRssSourceName(e.target.value)}
                  placeholder="Source label"
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                />
                <button
                  type="submit"
                  disabled={ingestingRss}
                  className="rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white"
                >
                  {ingestingRss ? "Fetching..." : "Ingest Feed"}
                </button>
              </div>
            </form>

            <form
              onSubmit={handleArticleAnalyze}
              className="lg:col-span-7 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-3"
            >
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Globe className="h-4 w-4 text-sky-400" />
                Analyze News Dispatch or Live Article URL
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={artTitle}
                  onChange={(e) => setArtTitle(e.target.value)}
                  placeholder="Headline / Dispatch Title"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                />
                <input
                  type="url"
                  value={artUrl}
                  onChange={(e) => setArtUrl(e.target.value)}
                  placeholder="Optional article URL to scrape"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                />
              </div>
              <div className="flex gap-2">
                <textarea
                  rows={2}
                  value={artText}
                  onChange={(e) => setArtText(e.target.value)}
                  placeholder="Paste OSINT dispatch text (e.g., IAF Rafale sortie near Leh/Ladakh with DRDO AWACS)..."
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                />
                <button
                  type="submit"
                  disabled={analyzingArt}
                  className="shrink-0 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white"
                >
                  {analyzingArt ? "Running NLP..." : "Extract & Dedup"}
                </button>
              </div>
            </form>
          </div>

          {/* Watchlists + Article Feed */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Watchlists */}
            <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <BookmarkPlus className="h-4 w-4 text-emerald-400" />
                Keyword &amp; Topic Watchlists
              </h3>

              <form onSubmit={handleCreateWatchlist} className="space-y-2">
                <input
                  type="text"
                  value={wlName}
                  onChange={(e) => setWlName(e.target.value)}
                  placeholder="Watchlist name (e.g., Maritime ISR)"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={wlKeywords}
                    onChange={(e) => setWlKeywords(e.target.value)}
                    placeholder="Keywords comma-separated (P-8I, BrahMos)"
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Save
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {watchlists.map((wl) => (
                  <div
                    key={wl.id}
                    className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">{wl.name}</span>
                      <button
                        type="button"
                        onClick={() => void handleDeleteWatchlist(wl.id)}
                        className="text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {wl.keywords.map((kw) => (
                        <span
                          key={kw}
                          className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-sky-300"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Article Feed */}
            <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Filter className="h-4 w-4 text-sky-400" />
                  Analyzed Open-Source Feed ({articles.length})
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={searchQ}
                    onChange={(e) => setSearchQ(e.target.value)}
                    placeholder="Filter dispatches..."
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200"
                  />
                  <select
                    value={topicFilter}
                    onChange={(e) => setTopicFilter(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <option value="all">All Topics</option>
                    <option value="Airspace & Defence">Airspace &amp; Defence</option>
                    <option value="Border & ISR">Border &amp; ISR</option>
                    <option value="Electronic Warfare & Cyber">EW &amp; Cyber</option>
                    <option value="Maritime Domain">Maritime Domain</option>
                    <option value="Defence & Aerospace">Defence &amp; Aerospace</option>
                  </select>
                  <label className="flex items-center gap-1.5 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={hideDuplicates}
                      onChange={(e) => setHideDuplicates(e.target.checked)}
                    />
                    Hide Duplicates
                  </label>
                </div>
              </div>

              <div className="space-y-3">
                {articles.map((art) => (
                  <article
                    key={art.id}
                    className="rounded-lg border border-slate-800 bg-slate-950/70 p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="rounded bg-slate-800 px-2 py-0.5 font-semibold text-sky-300">
                          {art.sector}
                        </span>
                        <span className="text-slate-400">{art.source_name}</span>
                        <span className="font-mono text-slate-500">
                          Cred: {art.credibility_score}/100
                        </span>
                        <span className="rounded bg-slate-900 border border-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                          {art.ingestion_mode}
                        </span>
                      </div>
                      {art.is_duplicate && (
                        <span className="rounded-full bg-amber-500/15 border border-amber-500/40 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                          DUPLICATE OF #{art.duplicate_of_id}
                        </span>
                      )}
                    </div>

                    <h4 className="text-sm font-semibold text-white">{art.title}</h4>
                    <p className="text-xs text-slate-300 leading-relaxed">{art.summary}</p>

                    <div className="flex flex-wrap gap-1.5 pt-1 text-[10px]">
                      {art.entities_locations.map((loc) => (
                        <span
                          key={loc}
                          className="rounded bg-emerald-950/60 border border-emerald-800/70 px-2 py-0.5 text-emerald-300"
                        >
                          LOC: {loc}
                        </span>
                      ))}
                      {art.entities_orgs.map((org) => (
                        <span
                          key={org}
                          className="rounded bg-indigo-950/60 border border-indigo-800/70 px-2 py-0.5 text-indigo-300"
                        >
                          ORG: {org}
                        </span>
                      ))}
                      {art.entities_assets.map((asset) => (
                        <span
                          key={asset}
                          className="rounded bg-sky-950/60 border border-sky-800/70 px-2 py-0.5 text-sky-300"
                        >
                          ASSET: {asset}
                        </span>
                      ))}
                      {art.watchlist_matches.map((hit) => (
                        <span
                          key={hit}
                          className="rounded bg-amber-950/60 border border-amber-800/70 px-2 py-0.5 text-amber-300"
                        >
                          WATCHLIST: {hit}
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
