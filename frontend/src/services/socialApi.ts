import type {
  PlatformType,
  SocialAnalyticsSummary,
  SocialAnalyzeRequest,
  SocialAnalyzeResponse,
  SocialPost,
  ThreatLevel,
} from "../types/social";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }
  return (await response.json()) as T;
}

export function fetchSocialAnalytics(): Promise<SocialAnalyticsSummary> {
  return requestJson<SocialAnalyticsSummary>(`${API_BASE_URL}/api/v1/social/analytics`);
}

export interface SocialFeedFilters {
  platform?: PlatformType | "";
  threat_level?: ThreatLevel | "";
  narrative?: string;
  q?: string;
}

export function fetchSocialFeed(filters: SocialFeedFilters): Promise<SocialPost[]> {
  const params = new URLSearchParams();
  if (filters.platform) params.set("platform", filters.platform);
  if (filters.threat_level) params.set("threat_level", filters.threat_level);
  if (filters.narrative) params.set("narrative", filters.narrative);
  if (filters.q?.trim()) params.set("q", filters.q.trim());
  const qs = params.toString();
  const suffix = qs ? `?${qs}` : "";
  return requestJson<SocialPost[]>(`${API_BASE_URL}/api/v1/social/feed${suffix}`);
}

export function analyzeSocialSignal(
  payload: SocialAnalyzeRequest
): Promise<SocialAnalyzeResponse> {
  return requestJson<SocialAnalyzeResponse>(`${API_BASE_URL}/api/v1/social/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
  });
}
