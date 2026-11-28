export type PlatformType = "X" | "Telegram" | "Reddit";
export type ThreatLevel = "Critical" | "Elevated" | "Routine";
export type ThreatStance =
  | "Hostile"
  | "Disinfo-Alert"
  | "Fear-Panic"
  | "Neutral"
  | "Verified-Info";

export interface SocialPost {
  id: string;
  platform: PlatformType;
  handle: string;
  account_age_days: number;
  verified_source: boolean;
  narrative: string;
  region: string;
  text: string;
  timestamp: string;
  sentiment_score: number;
  stance: ThreatStance;
  amplification_score: number;
  threat_level: ThreatLevel;
  flag_reasons: string[];
  is_simulated: boolean;
}

export interface NarrativeCluster {
  narrative: string;
  post_count: number;
  avg_amplification: number;
  avg_sentiment: number;
  critical_count: number;
  dominant_stance: ThreatStance;
  velocity_per_hour: number;
}

export interface HourlyPoint {
  hour_label: string;
  total_posts: number;
  high_risk_posts: number;
  avg_sentiment: number;
  is_spike: boolean;
}

export interface PlatformBreakdown {
  platform: PlatformType;
  post_count: number;
  avg_amplification: number;
  critical_count: number;
}

export interface StanceBreakdown {
  stance: ThreatStance;
  count: number;
}

export interface SocialAnalyticsSummary {
  adapter_mode: string;
  total_posts: number;
  critical_alerts: number;
  avg_amplification: number;
  avg_sentiment: number;
  dominant_narrative: string;
  narrative_clusters: NarrativeCluster[];
  hourly_timeline: HourlyPoint[];
  platform_breakdown: PlatformBreakdown[];
  stance_breakdown: StanceBreakdown[];
}

export interface SocialAnalyzeRequest {
  text: string;
  platform: PlatformType;
  handle: string;
  account_age_days: number;
  verified_source: boolean;
  region: string;
  narrative: string;
}

export interface SocialAnalyzeResponse {
  post: SocialPost;
  analyst_note: string;
}
