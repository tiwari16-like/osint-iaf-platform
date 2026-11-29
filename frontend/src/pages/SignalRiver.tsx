/**
 * M2 — THE SIGNAL RIVER
 * Time-based open-source signal stream with watchlist management,
 * RSS/Atom ingestion, manual/URL analysis, entity extraction, and deduplication.
 */
import { FormEvent, useEffect, useState } from "react";
import { BookmarkPlus, ExternalLink, Rss, Search, Trash2 } from "lucide-react";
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

export function SignalRiver() {
  const [overview, setOverview] = useState<OpensourceOverview | null>(null);
  const [articles, setArticles] = useState<OsintArticle[]>([]);
  const [watchlists, setWatchlists] = useState<Watchlist[]>([]);
  const [selectedArticle, setSelectedArticle] = useState<OsintArticle | null>(null);

  const [hideDuplicates, setHideDuplicates] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [topicFilter, setTopicFilter] = useState("all");
  const [loading, setLoading] = useState(true);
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

  const loadAll = async () => {
    try {
      const [ov, arts, wls] = await Promise.all([
        fetchOpensourceOverview(),
        fetchOsintArticles({ topic: topicFilter, hideDuplicates, q: searchQ }),
        fetchWatchlists(),
      ]);
      setOverview(ov);
      setArticles(arts);
      setWatchlists(wls);
      if (arts.length > 0 && !selectedArticle) {
        setSelectedArticle(arts[0]);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load open-source signal stream");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hideDuplicates, searchQ, topicFilter]);

  const handleRssIngest = async (e: FormEvent) => {
    e.preventDefault();
    if (!rssUrl.trim()) return;
    setIngestingRss(true);
    setError(null);
    setNotice(null);
    try {
      const res = await ingestRssFeed({
        feed_url: rssUrl.trim(),
        source_name: rssSourceName.trim() || undefined,
        topic: "Airspace & Defence",
        limit: 8,
      });
      setNotice(`[${res.mode}] ${res.message} (new: ${res.ingested_count}, dup: ${res.duplicate_count})`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "RSS ingestion failed");
    } finally {
      setIngestingRss(false);
    }
  };

  const handleAnalyzeArticle = async (e: FormEvent) => {
    e.preventDefault();
    if (!artTitle.trim()) return;
    setAnalyzingArt(true);
    setError(null);
    setNotice(null);
    try {
      const created = await analyzeOsintArticle({
        title: artTitle.trim(),
        text: artText.trim() || undefined,
        url: artUrl.trim() || undefined,
        source_name: "Analyst Submission",
        topic: "Defence & Aerospace",
      });
      setArtTitle("");
      setArtText("");
      setArtUrl("");
      setSelectedArticle(created);
      setNotice(`Analyzed dispatch '${created.title}' (${created.ingestion_mode}).`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Article analysis failed");
    } finally {
      setAnalyzingArt(false);
    }
  };

  const handleCreateWatchlist = async (e: FormEvent) => {
    e.preventDefault();
    const kws = wlKeywords.split(",").map((k) => k.trim()).filter(Boolean);
    if (!wlName.trim() || kws.length === 0) return;
    try {
      await createWatchlist({
        name: wlName.trim(),
        topic: "Airspace & Defence",
        keywords: kws,
      });
      setWlName("");
      setWlKeywords("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create watchlist");
    }
  };

  const handleDeleteWatchlist = async (id: number) => {
    try {
      await deleteWatchlist(id);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete watchlist");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="me-display text-2xl" style={{ color: "var(--me-text)" }}>
            The Signal River
          </h1>
          <p className="text-xs" style={{ color: "var(--me-muted)" }}>
            Open-source RSS/Atom ingestion, entity extraction, and deduplication. Sample dispatches are visibly labelled.
          </p>
        </div>
        {overview && (
          <div className="flex items-center gap-2 me-mono text-[11px]">
            <span className="me-badge-cyan rounded px-2 py-0.5">{overview.unique_articles} UNIQUE</span>
            <span className="me-badge-amber rounded px-2 py-0.5">{overview.duplicate_articles} DUP</span>
            <span className="me-badge-blue rounded px-2 py-0.5">{overview.active_watchlists} WATCHLISTS</span>
          </div>
        )}
      </div>

      {notice && <div className="me-panel-ink px-4 py-2 text-xs me-badge-cyan">{notice}</div>}
      {error && <div className="me-panel-ink px-4 py-2 text-xs me-badge-vermil">{error}</div>}

      {/* Ingestion & Watchlist Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form onSubmit={handleRssIngest} className="lg:col-span-6 me-panel-ink p-4 space-y-3">
          <div className="me-mono text-[11px] uppercase flex items-center gap-1.5" style={{ color: "var(--me-cyan)" }}>
            <Rss size={13} /> Ingest RSS / Atom Feed
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="url"
              required
              value={rssUrl}
              onChange={(e) => setRssUrl(e.target.value)}
              placeholder="https://example.com/rss.xml"
              className="sm:col-span-2 me-input"
            />
            <input
              type="text"
              value={rssSourceName}
              onChange={(e) => setRssSourceName(e.target.value)}
              placeholder="Source label"
              className="me-input"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="me-mono text-[10px]" style={{ color: "var(--me-muted)" }}>
              SSRF-guarded outbound fetch
            </span>
            <button type="submit" disabled={ingestingRss} className="me-btn me-btn-primary">
              {ingestingRss ? "Ingesting..." : "Fetch Feed"}
            </button>
          </div>
        </form>

        <form onSubmit={handleAnalyzeArticle} className="lg:col-span-6 me-panel-ink p-4 space-y-3">
          <div className="me-mono text-[11px] uppercase" style={{ color: "var(--me-blue)" }}>
            Analyze Manual Dispatch or URL
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={artTitle}
              onChange={(e) => setArtTitle(e.target.value)}
              placeholder="Dispatch headline"
              className="me-input"
            />
            <input
              type="url"
              value={artUrl}
              onChange={(e) => setArtUrl(e.target.value)}
              placeholder="Optional source URL"
              className="me-input"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={artText}
              onChange={(e) => setArtText(e.target.value)}
              placeholder="Paste article text (optional if URL provided)"
              className="me-input"
            />
            <button type="submit" disabled={analyzingArt} className="me-btn me-btn-primary shrink-0">
              {analyzingArt ? "Analyzing..." : "Analyze"}
            </button>
          </div>
        </form>
      </div>

      {/* Main River + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Signal Stream */}
        <div className="xl:col-span-8 me-panel-ink p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search size={12} className="absolute left-2.5 top-2.5" style={{ color: "var(--me-muted)" }} />
                <input
                  type="text"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Search dispatches..."
                  className="me-input pl-7"
                  style={{ width: 190 }}
                />
              </div>
              <select
                value={topicFilter}
                onChange={(e) => setTopicFilter(e.target.value)}
                className="me-input"
                style={{ width: 160 }}
              >
                <option value="all">All Topics</option>
                <option value="Airspace & Defence">Airspace &amp; Defence</option>
                <option value="Border & ISR">Border &amp; ISR</option>
                <option value="Electronic Warfare & Cyber">EW &amp; Cyber</option>
                <option value="Maritime Domain">Maritime Domain</option>
              </select>
            </div>
            <label className="flex items-center gap-1.5 text-xs" style={{ color: "var(--me-muted)" }}>
              <input
                type="checkbox"
                checked={hideDuplicates}
                onChange={(e) => setHideDuplicates(e.target.checked)}
              />
              Hide duplicates
            </label>
          </div>

          {loading ? (
            <div className="space-y-2 py-4">
              <div className="skeleton h-16 w-full" />
              <div className="skeleton h-16 w-full" />
            </div>
          ) : articles.length === 0 ? (
            <p className="text-xs py-8 text-center" style={{ color: "var(--me-muted)" }}>
              No dispatches match the current filter.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {articles.map((art) => {
                const isSel = selectedArticle?.id === art.id;
                const isSample = art.ingestion_mode !== "live_rss" && art.ingestion_mode !== "live_url";
                return (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => setSelectedArticle(art)}
                    className="w-full text-left me-panel-abyss p-3.5 space-y-1.5 me-transition"
                    style={{
                      borderColor: isSel ? "var(--me-cyan)" : "var(--me-border)",
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="me-mono text-[10px]" style={{ color: "var(--me-cyan)" }}>
                        {art.source_name} · {art.sector}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {isSample && (
                          <span className="simdata-label">{art.ingestion_mode.toUpperCase()}</span>
                        )}
                        {art.is_duplicate && (
                          <span className="me-mono text-[10px] me-badge-amber rounded px-1.5 py-0.5">
                            DUP #{art.duplicate_of_id}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-sm font-semibold" style={{ color: "var(--me-text)" }}>
                      {art.title}
                    </div>
                    <p className="text-xs line-clamp-2" style={{ color: "var(--me-muted)" }}>
                      {art.summary}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1 me-mono text-[10px]" style={{ color: "var(--me-muted)" }}>
                      <span>Sentiment: {art.sentiment_score.toFixed(2)}</span>
                      <span>·</span>
                      <span>Source Credibility: {art.credibility_score}/100</span>
                      {art.watchlist_matches.length > 0 && (
                        <span style={{ color: "var(--me-amber)" }}>
                          · Hits: {art.watchlist_matches.join(", ")}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Provenance Inspector + Watchlists */}
        <aside className="xl:col-span-4 space-y-4">
          {selectedArticle && (
            <div className="me-panel p-4 space-y-3">
              <div className="me-mono text-[10px] uppercase" style={{ color: "var(--me-cyan)" }}>
                Dispatch Provenance &amp; Entities
              </div>
              <h3 className="text-sm font-semibold" style={{ color: "var(--me-text)" }}>
                {selectedArticle.title}
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: "var(--me-muted)" }}>
                {selectedArticle.raw_text}
              </p>
              <div className="space-y-1.5 pt-2 me-mono text-[11px]" style={{ borderTop: "1px solid var(--me-border)" }}>
                <div>Published: {selectedArticle.published_at}</div>
                <div>Mode: {selectedArticle.ingestion_mode}</div>
                <div>Locations: {selectedArticle.entities_locations.join(", ") || "None"}</div>
                <div>Orgs: {selectedArticle.entities_orgs.join(", ") || "None"}</div>
                <div>Assets: {selectedArticle.entities_assets.join(", ") || "None"}</div>
              </div>
              {selectedArticle.url && (
                <a
                  href={selectedArticle.url}
                  target="_blank"
                  rel="noreferrer"
                  className="me-btn me-btn-ghost w-full text-xs"
                >
                  Open Source URL <ExternalLink size={12} />
                </a>
              )}
            </div>
          )}

          {/* Watchlists */}
          <div className="me-panel-ink p-4 space-y-3">
            <div className="me-mono text-[11px] uppercase flex items-center gap-1.5" style={{ color: "var(--me-amber)" }}>
              <BookmarkPlus size={13} /> Watchlists ({watchlists.length})
            </div>
            <form onSubmit={handleCreateWatchlist} className="space-y-2">
              <input
                type="text"
                value={wlName}
                onChange={(e) => setWlName(e.target.value)}
                placeholder="Watchlist name"
                className="me-input"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={wlKeywords}
                  onChange={(e) => setWlKeywords(e.target.value)}
                  placeholder="Keywords (comma-separated)"
                  className="me-input"
                />
                <button type="submit" className="me-btn me-btn-amber shrink-0">
                  Add
                </button>
              </div>
            </form>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {watchlists.map((wl) => (
                <div key={wl.id} className="me-panel-abyss p-2.5 flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold" style={{ color: "var(--me-text)" }}>
                      {wl.name}
                    </div>
                    <div className="me-mono text-[10px]" style={{ color: "var(--me-muted)" }}>
                      {wl.keywords.join(" · ")}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteWatchlist(wl.id)}
                    aria-label={`Delete watchlist ${wl.name}`}
                    className="p-1 hover:text-[#E47761]"
                    style={{ color: "var(--me-muted)" }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
