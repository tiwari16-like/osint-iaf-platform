// MONK EYE — Type definitions (aligned with backend Pydantic schemas)

export type ModuleId = "m1" | "m2" | "m3" | "m4" | "m5";
export type PageId = "dashboard" | "credibility" | "feed" | "media" | "gis" | "reports";

export interface HealthStatus {
  status: string;
  service: string;
  environment?: string;
  database?: string;
  assistant?: string;
  timestamp?: string;
}

// Module 1: Source Credibility
export type SourceType = "official" | "news" | "social" | "osint_feed" | "blog" | "other";
export type CredibilityRiskTier = "HIGH_TRUST" | "MODERATE_TRUST" | "LOW_TRUST" | "UNRELIABLE";

export interface WeightConfig {
  id: number;
  name: string;
  is_active: boolean;
  w_domain_reputation: number;
  w_historical_accuracy: number;
  w_corroboration: number;
  w_transparency: number;
  w_timeliness_consistency: number;
  updated_at: string;
}

export interface CredibilityAssessment {
  id: number;
  source_id: number;
  domain_reputation: number;
  historical_accuracy: number;
  corroboration: number;
  transparency: number;
  timeliness_consistency: number;
  weighted_score: number;
  admiralty_source_grade: string;
  admiralty_info_grade: string;
  admiralty_code: string;
  risk_tier: CredibilityRiskTier;
  rationale?: string | null;
  assessed_by: string;
  created_at: string;
}

export interface OsintSource {
  id: number;
  name: string;
  domain_or_handle: string;
  source_type: SourceType;
  country_or_region?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
  latest_assessment?: CredibilityAssessment | null;
}

export interface OsintSourceDetail extends OsintSource {
  assessments: CredibilityAssessment[];
}

// Module 2: Open-Source Content Analysis
export interface Watchlist {
  id: number;
  name: string;
  topic: string;
  keywords: string[];
  sector?: string | null;
  is_active: boolean;
  created_at: string;
}

export interface OsintArticle {
  id: number;
  title: string;
  url?: string | null;
  content_hash: string;
  source_name: string;
  source_domain: string;
  topic: string;
  sector: string;
  summary: string;
  raw_text: string;
  watchlist_matches: string[];
  entities_locations: string[];
  entities_orgs: string[];
  entities_assets: string[];
  sentiment_score: number;
  credibility_score: number;
  is_duplicate: boolean;
  duplicate_of_id?: number | null;
  ingestion_mode: string;
  latitude?: number | null;
  longitude?: number | null;
  published_at: string;
  created_at: string;
}

export interface OpensourceOverview {
  total_articles: number;
  unique_articles: number;
  duplicate_articles: number;
  active_watchlists: number;
  top_locations: { name: string; count: number }[];
  top_organizations: { name: string; count: number }[];
  top_watchlist_hits: { name: string; count: number }[];
}

export interface IngestSummary {
  mode: string;
  ingested_count: number;
  duplicate_count: number;
  message: string;
  articles: OsintArticle[];
}

// Module 4: Media Forensics
export type MediaRiskTier = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface MediaAnalysis {
  id: number;
  filename: string;
  media_type: "image" | "video";
  source_url?: string | null;
  sha256_hash: string;
  phash_hex: string;
  width: number;
  height: number;
  format_name: string;
  file_size_bytes: number;
  exif_metadata: Record<string, string | number>;
  gps_latitude?: number | null;
  gps_longitude?: number | null;
  ela_score: number;
  manipulation_risk_score: number;
  deepfake_risk_tier: MediaRiskTier;
  recycled_match_id?: number | null;
  recycled_match_filename?: string | null;
  hamming_distance?: number | null;
  anomaly_flags: string[];
  forensic_summary: string;
  created_at: string;
}

// Module 5: GIS & Intelligence Briefs
export interface GisFeatureProperties {
  event_uid: string;
  title: string;
  topic: string;
  sector: string;
  description: string;
  credibility_score: number;
  admiralty_code: string;
  source_name: string;
  source_type: string;
  threat_level: "Critical" | "Elevated" | "Routine";
  event_timestamp: string;
}

export interface GisFeature {
  type: "Feature";
  id: string;
  geometry: {
    type: "Point";
    coordinates: [number, number]; // [longitude, latitude]
  };
  properties: GisFeatureProperties;
}

export interface GisGeoJsonResponse {
  type: "FeatureCollection";
  total_features: number;
  available_topics: string[];
  available_sectors: string[];
  features: GisFeature[];
}

export interface CitationItem {
  cit_id: string;
  title: string;
  source_name: string;
  credibility_score: number;
  admiralty_code: string;
  source_type: string;
  sector: string;
  reference?: string | null;
}

export interface IntelBrief {
  id: number;
  title: string;
  sector: string;
  topic: string;
  min_credibility: number;
  generation_mode: string;
  model_name: string;
  executive_summary: string;
  brief_markdown: string;
  citations: CitationItem[];
  event_count: number;
  created_at: string;
}

export interface OllamaStatus {
  online: boolean;
  base_url: string;
  configured_model: string;
  available_models: string[];
  mode_label: string;
}

export interface CommandDashboard {
  monitored_sources: number;
  high_trust_sources: number;
  osint_articles: number;
  unique_articles: number;
  social_signals: number;
  critical_social_alerts: number;
  media_inspections: number;
  flagged_media_count: number;
  gis_events_count: number;
  briefs_generated: number;
  ollama_online: boolean;
  recent_alerts: {
    id: string;
    module: string;
    severity: string;
    title: string;
    detail: string;
    timestamp: string;
  }[];
}

// Assistant
export interface AssistantStatus {
  enabled: boolean;
  provider: string;
  status: "disabled" | "not_configured" | "configured";
}
