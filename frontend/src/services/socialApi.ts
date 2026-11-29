/**
 * MONK EYE — Module 3 Social Intelligence API client.
 * Uses the shared API_BASE_URL from ./api (never hardcoded localhost in production).
 */
import { API_BASE_URL } from "./api";
import type {
  PlatformType,
  SocialAnalyticsSummary,
  SocialAnalyzeRequest,
  SocialAnalyzeResponse,
  SocialPost,
  ThreatLevel,
} from "../types/social";

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const url = API_BASE_URL ? `${API_BASE_URL}${path}` : path;
  const response = await fetch(url, init);
  if (!response.ok) {
    let detail = `HTTP ${response.status}: ${response.statusText}`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body?.detail) detail = body.detail;
    } catch {
      // ignore non-JSON error
    }
    throw new Error(detail);
  }
  return (await response.json()) as T;
}

export function fetchSocialAnalytics(adapter = "auto"): Promise<SocialAnalyticsSummary> {
  const params = new URLSearchParams({ adapter });
  return requestJson<SocialAnalyticsSummary>(`/api/v1/social/analytics?${params.toString()}`);
}

export interface SocialFeedFilters {
  adapter?: string;
  platform?: PlatformType | "";
  threat_level?: ThreatLevel | "";
  narrative?: string;
  q?: string;
}

export function fetchSocialFeed(filters: SocialFeedFilters): Promise<SocialPost[]> {
  const params = new URLSearchParams();
  if (filters.adapter) params.set("adapter", filters.adapter);
  if (filters.platform) params.set("platform", filters.platform);
  if (filters.threat_level) params.set("threat_level", filters.threat_level);
  if (filters.narrative) params.set("narrative", filters.narrative);
  if (filters.q?.trim()) params.set("q", filters.q.trim());
  const qs = params.toString();
  const suffix = qs ? `?${qs}` : "";
  return requestJson<SocialPost[]>(`/api/v1/social/feed${suffix}`);
}

export function analyzeSocialSignal(
  payload: SocialAnalyzeRequest
): Promise<SocialAnalyzeResponse> {
  return requestJson<SocialAnalyzeResponse>("/api/v1/social/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
  });
}
