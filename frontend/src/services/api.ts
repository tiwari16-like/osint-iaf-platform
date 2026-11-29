/**
 * MONK EYE — Central API service layer.
 * All backend calls go through here. API base URL is configured via
 * VITE_API_BASE_URL env variable (no secrets in env variables).
 */
import type {
  AssistantStatus,
  CommandDashboard,
  CredibilityAssessment,
  GisGeoJsonResponse,
  HealthStatus,
  IngestSummary,
  IntelBrief,
  MediaAnalysis,
  OllamaStatus,
  OpensourceOverview,
  OsintArticle,
  OsintSource,
  OsintSourceDetail,
  SourceType,
  Watchlist,
  WeightConfig,
} from "../types";

// In production, VITE_API_BASE_URL should be a relative path "" (same-origin)
// or the backend's public URL. Never put secrets here.
export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ?? "";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const url = API_BASE_URL ? `${API_BASE_URL}${path}` : path;
    const response = await fetch(url, init);
    if (!response.ok) {
      let detail = `${response.status} ${response.statusText}`;
      try {
        const body = (await response.json()) as { detail?: string };
        if (body?.detail) detail = body.detail;
      } catch {
        // ignore JSON parse failure on error body
      }
      throw new Error(detail);
    }
    return (await response.json()) as T;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Network error";
    throw new Error(message);
  }
}

// System
export function fetchHealth(): Promise<HealthStatus> {
  return apiFetch<HealthStatus>("/health");
}

// Module 1: Source Credibility
export function fetchSources(sourceType?: string, search?: string): Promise<OsintSource[]> {
  const params = new URLSearchParams();
  if (sourceType && sourceType !== "all") params.set("source_type", sourceType);
  if (search?.trim()) params.set("search", search.trim());
  const qs = params.toString();
  return apiFetch<OsintSource[]>(`/api/v1/credibility/sources${qs ? `?${qs}` : ""}`);
}

export function fetchSourceDetail(sourceId: number): Promise<OsintSourceDetail> {
  return apiFetch<OsintSourceDetail>(`/api/v1/credibility/sources/${sourceId}`);
}

export function createSource(payload: {
  name: string;
  domain_or_handle: string;
  source_type: SourceType;
  country_or_region?: string;
  notes?: string;
}): Promise<OsintSource> {
  return apiFetch<OsintSource>("/api/v1/credibility/sources", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function deleteSource(sourceId: number): Promise<{ status: string }> {
  return apiFetch<{ status: string }>(`/api/v1/credibility/sources/${sourceId}`, {
    method: "DELETE",
  });
}

export function fetchWeights(): Promise<WeightConfig> {
  return apiFetch<WeightConfig>("/api/v1/credibility/weights");
}

export function updateWeights(payload: {
  w_domain_reputation: number;
  w_historical_accuracy: number;
  w_corroboration: number;
  w_transparency: number;
  w_timeliness_consistency: number;
  recalculate_existing: boolean;
}): Promise<WeightConfig> {
  return apiFetch<WeightConfig>("/api/v1/credibility/weights", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function evaluateSource(payload: {
  source_id: number;
  domain_reputation: number;
  historical_accuracy: number;
  corroboration: number;
  transparency: number;
  timeliness_consistency: number;
  cannot_be_judged: boolean;
  rationale?: string;
  assessed_by: string;
}): Promise<CredibilityAssessment> {
  return apiFetch<CredibilityAssessment>("/api/v1/credibility/evaluate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

// Module 2: Open-Source OSINT
export function fetchOpensourceOverview(): Promise<OpensourceOverview> {
  return apiFetch<OpensourceOverview>("/api/v1/opensource/overview");
}

export function fetchOsintArticles(filters: {
  topic?: string;
  sector?: string;
  hideDuplicates?: boolean;
  q?: string;
}): Promise<OsintArticle[]> {
  const params = new URLSearchParams();
  if (filters.topic && filters.topic !== "all") params.set("topic", filters.topic);
  if (filters.sector && filters.sector !== "all") params.set("sector", filters.sector);
  if (filters.hideDuplicates) params.set("hide_duplicates", "true");
  if (filters.q?.trim()) params.set("q", filters.q.trim());
  const qs = params.toString();
  return apiFetch<OsintArticle[]>(`/api/v1/opensource/articles${qs ? `?${qs}` : ""}`);
}

export function ingestRssFeed(payload: {
  feed_url: string;
  source_name?: string;
  topic: string;
  limit: number;
}): Promise<IngestSummary> {
  return apiFetch<IngestSummary>("/api/v1/opensource/ingest/rss", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function analyzeOsintArticle(payload: {
  title: string;
  text?: string;
  url?: string;
  source_name: string;
  topic: string;
}): Promise<OsintArticle> {
  return apiFetch<OsintArticle>("/api/v1/opensource/articles/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function fetchWatchlists(): Promise<Watchlist[]> {
  return apiFetch<Watchlist[]>("/api/v1/opensource/watchlists");
}

export function createWatchlist(payload: {
  name: string;
  topic: string;
  keywords: string[];
  sector?: string;
}): Promise<Watchlist> {
  return apiFetch<Watchlist>("/api/v1/opensource/watchlists", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function deleteWatchlist(id: number): Promise<{ status: string }> {
  return apiFetch<{ status: string }>(`/api/v1/opensource/watchlists/${id}`, {
    method: "DELETE",
  });
}

// Module 4: Media Forensics
export function fetchMediaAnalyses(): Promise<MediaAnalysis[]> {
  return apiFetch<MediaAnalysis[]>("/api/v1/media/analyses");
}

export function uploadMediaForForensics(file: File): Promise<MediaAnalysis> {
  const form = new FormData();
  form.append("file", file);
  return apiFetch<MediaAnalysis>("/api/v1/media/analyze-upload", {
    method: "POST",
    body: form,
  });
}

export function analyzeMediaUrl(payload: {
  url: string;
  label?: string;
}): Promise<MediaAnalysis> {
  return apiFetch<MediaAnalysis>("/api/v1/media/analyze-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

// Module 5: Intelligence Briefs & GIS
export function fetchCommandDashboard(): Promise<CommandDashboard> {
  return apiFetch<CommandDashboard>("/api/v1/intel/dashboard");
}

export function fetchOllamaStatus(): Promise<OllamaStatus> {
  return apiFetch<OllamaStatus>("/api/v1/intel/ollama/status");
}

export function fetchGisGeoJson(filters: {
  min_credibility: number;
  topic?: string;
  sector?: string;
  threat_level?: string;
}): Promise<GisGeoJsonResponse> {
  const params = new URLSearchParams();
  params.set("min_credibility", String(filters.min_credibility));
  if (filters.topic && filters.topic !== "All Topics") params.set("topic", filters.topic);
  if (filters.sector && filters.sector !== "All Sectors") params.set("sector", filters.sector);
  if (filters.threat_level && filters.threat_level !== "All") {
    params.set("threat_level", filters.threat_level);
  }
  return apiFetch<GisGeoJsonResponse>(`/api/v1/intel/gis/geojson?${params.toString()}`);
}

export function createGisPin(payload: {
  title: string;
  topic: string;
  sector: string;
  description: string;
  latitude: number;
  longitude: number;
  credibility_score: number;
  admiralty_code: string;
  source_name: string;
  threat_level: "Critical" | "Elevated" | "Routine";
}): Promise<unknown> {
  return apiFetch("/api/v1/intel/gis/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function fetchIntelBriefs(): Promise<IntelBrief[]> {
  return apiFetch<IntelBrief[]>("/api/v1/intel/briefs");
}

export function generateIntelBrief(payload: {
  title?: string;
  sector: string;
  topic: string;
  min_credibility: number;
  model_override?: string;
  include_social_warnings: boolean;
  include_media_forensics: boolean;
}): Promise<IntelBrief> {
  return apiFetch<IntelBrief>("/api/v1/intel/briefs/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

// Assistant
export function fetchAssistantStatus(): Promise<AssistantStatus> {
  return apiFetch<AssistantStatus>("/api/v1/assistant/status");
}

export function sendAssistantMessage(payload: {
  action?: string;
  chatInput: string;
  sessionId?: string;
  metadata?: Record<string, string | number | boolean>;
}): Promise<{ output?: string; text?: string; message?: string }> {
  return apiFetch("/api/v1/assistant/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: payload.action ?? "sendMessage",
      chatInput: payload.chatInput,
      sessionId: payload.sessionId,
      metadata: payload.metadata,
    }),
  });
}
