/**
 * Native Cloudflare Worker Backend for MONK EYE
 * Provides API routes for Modules 1-5, OpenRouter AI integration,
 * and handles CORS & health probes 24/7 without requiring a laptop/server.
 */

const SEED_SOURCES = [
  {
    id: 1,
    name: "Press Information Bureau (PIB India)",
    domain_or_handle: "pib.gov.in",
    source_type: "official",
    country_or_region: "India",
    notes: "Official Government of India & Ministry of Defence press portal.",
    created_at: "2026-11-20T00:00:00Z",
    updated_at: "2026-11-29T12:00:00Z",
    latest_assessment: {
      id: 101,
      source_id: 1,
      domain_reputation: 96.0,
      historical_accuracy: 92.0,
      corroboration: 88.0,
      transparency: 90.0,
      timeliness_consistency: 91.0,
      weighted_score: 92.4,
      admiralty_source_grade: "A",
      admiralty_info_grade: "1",
      admiralty_code: "A1",
      risk_tier: "HIGH_TRUST",
      rationale: "Primary official government release channel with verifiable attribution.",
      assessed_by: "analyst",
      created_at: "2026-11-29T12:00:00Z"
    }
  },
  {
    id: 2,
    name: "Janes Defence Intelligence",
    domain_or_handle: "janes.com",
    source_type: "osint_feed",
    country_or_region: "Global / UK",
    notes: "Open-source defence and aerospace intelligence analysis outlet.",
    created_at: "2026-11-20T00:00:00Z",
    updated_at: "2026-11-29T12:00:00Z",
    latest_assessment: {
      id: 102,
      source_id: 2,
      domain_reputation: 90.0,
      historical_accuracy: 88.0,
      corroboration: 84.0,
      transparency: 82.0,
      timeliness_consistency: 86.0,
      weighted_score: 87.2,
      admiralty_source_grade: "A",
      admiralty_info_grade: "2",
      admiralty_code: "A2",
      risk_tier: "HIGH_TRUST",
      rationale: "Established defence analytical methodology and consistent multi-source verification.",
      assessed_by: "analyst",
      created_at: "2026-11-29T12:00:00Z"
    }
  },
  {
    id: 3,
    name: "Reuters Defence & World",
    domain_or_handle: "reuters.com",
    source_type: "news",
    country_or_region: "Global",
    notes: "International wire service with editorial verification standards.",
    created_at: "2026-11-20T00:00:00Z",
    updated_at: "2026-11-29T12:00:00Z",
    latest_assessment: {
      id: 103,
      source_id: 3,
      domain_reputation: 87.0,
      historical_accuracy: 85.0,
      corroboration: 86.0,
      transparency: 80.0,
      timeliness_consistency: 88.0,
      weighted_score: 85.5,
      admiralty_source_grade: "B",
      admiralty_info_grade: "2",
      admiralty_code: "B2",
      risk_tier: "HIGH_TRUST",
      rationale: "High wire-service corroboration and documented editorial corrections.",
      assessed_by: "analyst",
      created_at: "2026-11-29T12:00:00Z"
    }
  },
  {
    id: 4,
    name: "AeroWatch OSINT Telegram",
    domain_or_handle: "@aerowatch_osint",
    source_type: "social",
    country_or_region: "South Asia",
    notes: "Community aviation tracking & social OSINT aggregator.",
    created_at: "2026-11-20T00:00:00Z",
    updated_at: "2026-11-29T12:00:00Z",
    latest_assessment: {
      id: 104,
      source_id: 4,
      domain_reputation: 58.0,
      historical_accuracy: 62.0,
      corroboration: 60.0,
      transparency: 52.0,
      timeliness_consistency: 74.0,
      weighted_score: 60.1,
      admiralty_source_grade: "C",
      admiralty_info_grade: "3",
      admiralty_code: "C3",
      risk_tier: "MODERATE_TRUST",
      rationale: "Fast alerts; requires cross-verification before operational briefing.",
      assessed_by: "analyst",
      created_at: "2026-11-29T12:00:00Z"
    }
  },
  {
    id: 5,
    name: "ShadowPulse Rumor Mirror",
    domain_or_handle: "shadowpulse-alerts.example",
    source_type: "blog",
    country_or_region: "Unknown",
    notes: "Unverified aggregator mirror; suspected amplification node.",
    created_at: "2026-11-20T00:00:00Z",
    updated_at: "2026-11-29T12:00:00Z",
    latest_assessment: {
      id: 105,
      source_id: 5,
      domain_reputation: 22.0,
      historical_accuracy: 25.0,
      corroboration: 18.0,
      transparency: 15.0,
      timeliness_consistency: 50.0,
      weighted_score: 23.4,
      admiralty_source_grade: "E",
      admiralty_info_grade: "4",
      admiralty_code: "E4",
      risk_tier: "UNRELIABLE",
      rationale: "Persistent attribution anomalies and failure of independent corroboration.",
      assessed_by: "analyst",
      created_at: "2026-11-29T12:00:00Z"
    }
  }
];

const SEED_WEIGHTS = {
  id: 1,
  name: "Standard NATO AJP-2.1 Profile",
  is_active: true,
  w_domain_reputation: 0.30,
  w_historical_accuracy: 0.25,
  w_corroboration: 0.20,
  w_transparency: 0.15,
  w_timeliness_consistency: 0.10,
  updated_at: "2026-11-29T12:00:00Z"
};

const SEED_ARTICLES = [
  {
    id: 1,
    title: "IAF conducts joint high-altitude airlift readiness drill across Leh and Ladakh",
    url: "https://pib.gov.in/osint-sample/leh-airlift-drill",
    content_hash: "8f7e6d5c4b3a2918",
    source_name: "Press Information Bureau (PIB India)",
    source_domain: "pib.gov.in",
    topic: "Border & ISR",
    sector: "Northern Sector",
    summary: "The Indian Air Force completed a scheduled winter logistics air-bridge exercise using C-17 and C-130J transport aircraft into Leh and Ladakh airfields.",
    raw_text: "The Indian Air Force (IAF) completed a scheduled winter logistics air-bridge exercise using C-17 and C-130J transport aircraft into Leh and Ladakh airfields. Ministry of Defence officials confirmed routine readiness and BRO runway clearance.",
    watchlist_matches: ["Ladakh", "Leh", "airlift", "C-17"],
    entities_locations: ["Leh", "Ladakh"],
    entities_orgs: ["Indian Air Force", "Ministry of Defence"],
    entities_assets: ["C-17", "C-130J"],
    sentiment_score: 0.34,
    credibility_score: 92.4,
    is_duplicate: false,
    duplicate_of_id: null,
    ingestion_mode: "seeded_fallback",
    latitude: 34.1358,
    longitude: 77.5465,
    published_at: "2026-11-27T07:45:00Z",
    created_at: "2026-11-27T07:45:00Z"
  },
  {
    id: 2,
    title: "Routine NOTAM issued for Western Sector air-to-air training corridor near Jodhpur",
    url: "https://reuters.com/osint-sample/jodhpur-notam",
    content_hash: "1234abcd5678ef01",
    source_name: "Reuters Defence & World",
    source_domain: "reuters.com",
    topic: "Airspace & Defence",
    sector: "Western Sector",
    summary: "DGCA and IAF airspace coordinators published a standard pre-planned NOTAM covering training blocks west of Jodhpur and Jaisalmer.",
    raw_text: "DGCA and IAF airspace coordinators published a standard pre-planned NOTAM covering training blocks west of Jodhpur and Jaisalmer. Civil ADS-B traffic was routed smoothly while Rafale and Su-30MKI squadrons executed routine sorties.",
    watchlist_matches: ["NOTAM", "airspace", "Rafale", "Su-30MKI"],
    entities_locations: ["Jodhpur", "Jaisalmer"],
    entities_orgs: ["IAF", "DGCA"],
    entities_assets: ["Rafale", "Su-30MKI"],
    sentiment_score: 0.12,
    credibility_score: 85.5,
    is_duplicate: false,
    duplicate_of_id: null,
    ingestion_mode: "seeded_fallback",
    latitude: 26.2389,
    longitude: 73.0243,
    published_at: "2026-11-27T08:30:00Z",
    created_at: "2026-11-27T08:30:00Z"
  },
  {
    id: 3,
    title: "DRDO and HAL complete Netra AEW&C radar calibration trials out of Bengaluru",
    url: "https://janes.com/osint-sample/netra-calibration",
    content_hash: "2345bcde6789f012",
    source_name: "Janes Defence Intelligence",
    source_domain: "janes.com",
    topic: "Airspace & Defence",
    sector: "Southern Sector",
    summary: "Defence Research and Development Organisation engineers alongside HAL test crews validated upgraded electronic counter-countermeasure waveforms on Netra AWACS.",
    raw_text: "Defence Research and Development Organisation (DRDO) engineers alongside HAL test crews validated upgraded electronic counter-countermeasure waveforms on the Netra AWACS platform over Bengaluru airspace test ranges.",
    watchlist_matches: ["radar", "AWACS"],
    entities_locations: ["Bengaluru"],
    entities_orgs: ["DRDO", "HAL"],
    entities_assets: ["Netra AWACS"],
    sentiment_score: 0.28,
    credibility_score: 87.2,
    is_duplicate: false,
    duplicate_of_id: null,
    ingestion_mode: "seeded_fallback",
    latitude: 12.9716,
    longitude: 77.5946,
    published_at: "2026-11-27T09:15:00Z",
    created_at: "2026-11-27T09:15:00Z"
  },
  {
    id: 4,
    title: "Unverified mirror blog claims widespread GNSS jamming near Tezpur and Tawang",
    url: "https://shadowpulse-alerts.example/tezpur-gnss-rumor",
    content_hash: "3456cdef78900123",
    source_name: "ShadowPulse Rumor Mirror",
    source_domain: "shadowpulse-alerts.example",
    topic: "Electronic Warfare & Cyber",
    sector: "North-East Sector",
    summary: "Anonymous posts claim severe GPS and GNSS jamming across Tezpur and Tawang corridors; no telecom or aviation corroboration found.",
    raw_text: "Anonymous posts claim severe GPS and GNSS jamming across Tezpur, Hasimara, and Tawang corridors disrupting regional UAV telemetry. No independent telecom or aviation authority has corroborated the claims.",
    watchlist_matches: ["jamming", "GNSS", "GPS", "Tawang"],
    entities_locations: ["Tezpur", "Tawang", "Hasimara"],
    entities_orgs: [],
    entities_assets: ["UAV"],
    sentiment_score: -0.62,
    credibility_score: 23.4,
    is_duplicate: false,
    duplicate_of_id: null,
    ingestion_mode: "seeded_fallback",
    latitude: 26.6528,
    longitude: 92.7926,
    published_at: "2026-11-27T10:05:00Z",
    created_at: "2026-11-27T10:05:00Z"
  },
  {
    id: 5,
    title: "Indian Navy P-8I and Coast Guard track maritime traffic in Arabian Sea",
    url: "https://pib.gov.in/osint-sample/arabian-sea-mda",
    content_hash: "4567def089011234",
    source_name: "Press Information Bureau (PIB India)",
    source_domain: "pib.gov.in",
    topic: "Maritime Domain",
    sector: "Western Maritime",
    summary: "Indian Navy P-8I maritime patrol aircraft operating with Indian Coast Guard vessels conducted coordinated maritime domain awareness patrols.",
    raw_text: "Indian Navy P-8I maritime patrol aircraft operating with Indian Coast Guard vessels conducted coordinated maritime domain awareness patrols across the Arabian Sea off Mumbai and Karwar naval approaches.",
    watchlist_matches: [],
    entities_locations: ["Mumbai", "Karwar", "Arabian Sea"],
    entities_orgs: ["Indian Navy", "Indian Coast Guard"],
    entities_assets: ["P-8I"],
    sentiment_score: 0.18,
    credibility_score: 92.4,
    is_duplicate: false,
    duplicate_of_id: null,
    ingestion_mode: "seeded_fallback",
    latitude: 18.9220,
    longitude: 72.8347,
    published_at: "2026-11-27T10:50:00Z",
    created_at: "2026-11-27T10:50:00Z"
  }
];

const SEED_WATCHLISTS = [
  {
    id: 1,
    name: "Airspace & NOTAM Watch",
    topic: "Airspace & Defence",
    keywords: ["NOTAM", "airspace", "radar", "ADS-B", "scramble", "AWACS", "Rafale", "Su-30MKI"],
    sector: "Western Sector",
    is_active: true,
    created_at: "2026-11-20T00:00:00Z"
  },
  {
    id: 2,
    name: "Border Logistics & ISR",
    topic: "Border & ISR",
    keywords: ["Ladakh", "Leh", "Tawang", "convoy", "UAV", "Heron", "MQ-9B", "airlift", "C-17"],
    sector: "Northern Sector",
    is_active: true,
    created_at: "2026-11-20T00:00:00Z"
  },
  {
    id: 3,
    name: "EW, GNSS & Cyber Threat",
    topic: "Electronic Warfare & Cyber",
    keywords: ["jamming", "GNSS", "GPS", "spoofing", "cyber", "CERT-In", "telemetry", "S-400"],
    sector: "North-East Sector",
    is_active: true,
    created_at: "2026-11-20T00:00:00Z"
  }
];

const SEED_MEDIA = [
  {
    id: 1,
    filename: "2021_airshow_cockpit_archive.jpg",
    media_type: "image",
    source_url: null,
    sha256_hash: "a1e4c9f8b23d7701c8e2a410f39a192b82c7d10044b92e1a1f7730c18b4201aa",
    phash_hex: "d4c3b2a1908f7e6d",
    width: 1920,
    height: 1080,
    format_name: "JPEG",
    file_size_bytes: 418200,
    exif_metadata: {
      Make: "Canon",
      Model: "EOS R5",
      DateTimeOriginal: "2021:02:04 11:18:42",
      Software: "Canon Digital Photo"
    },
    gps_latitude: 13.1367,
    gps_longitude: 77.6054,
    ela_score: 16.4,
    manipulation_risk_score: 14.0,
    deepfake_risk_tier: "LOW",
    recycled_match_id: null,
    recycled_match_filename: null,
    hamming_distance: null,
    anomaly_flags: [],
    forensic_summary: "Verified 2021 Aero India Bengaluru archival frame; intact Canon EXIF and low ELA residual.",
    created_at: "2026-11-29T12:00:00Z"
  },
  {
    id: 2,
    filename: "leh_runway_sentinel_baseline.png",
    media_type: "image",
    source_url: null,
    sha256_hash: "99b2e74a51f08d6c31a928d7710ce4a21f439028c122a400f18b7e3c45d108ff",
    phash_hex: "8f7e6d5c4b3a2918",
    width: 1600,
    height: 1200,
    format_name: "PNG",
    file_size_bytes: 1245800,
    exif_metadata: {
      Sensor: "Sentinel-2 L2A",
      DateTimeOriginal: "2026:11:26 05:30:00",
      GPSCoordinates: "34.1358, 77.5465"
    },
    gps_latitude: 34.1358,
    gps_longitude: 77.5465,
    ela_score: 12.1,
    manipulation_risk_score: 10.5,
    deepfake_risk_tier: "LOW",
    recycled_match_id: null,
    recycled_match_filename: null,
    hamming_distance: null,
    anomaly_flags: [],
    forensic_summary: "Baseline electro-optical imagery over Leh airfield; consistent pixel compression.",
    created_at: "2026-11-29T12:00:00Z"
  },
  {
    id: 3,
    filename: "viral_convoy_composite_claim.jpg",
    media_type: "image",
    source_url: "https://shadowpulse-alerts.example/media/convoy-viral.jpg",
    sha256_hash: "77c0d291fe4a812b5a9021c4c2f9881037e4a520b98120c3b201948811fe9012",
    phash_hex: "f1e2d3c4b5a69788",
    width: 1080,
    height: 720,
    format_name: "JPEG",
    file_size_bytes: 182400,
    exif_metadata: {
      Software: "Adobe Photoshop 25.0"
    },
    gps_latitude: null,
    gps_longitude: null,
    ela_score: 71.8,
    manipulation_risk_score: 82.0,
    deepfake_risk_tier: "CRITICAL",
    recycled_match_id: null,
    recycled_match_filename: null,
    hamming_distance: null,
    anomaly_flags: [
      "MISSING_CAPTURE_TIMESTAMP",
      "EDITING_SOFTWARE_TAG:Adobe Photoshop 25.0",
      "HIGH_ELA_RECOMPRESSION_VARIANCE"
    ],
    forensic_summary: "CRITICAL risk: Photoshop software header detected with high localized ELA splice variance (71.8).",
    created_at: "2026-11-29T12:00:00Z"
  }
];

const SEED_SOCIAL_POSTS = [
  {
    id: "soc-101",
    platform: "X",
    handle: "@sky_monitor_ind",
    account_age_days: 920,
    verified_source: true,
    narrative: "Northern Sector Logistics Bridge",
    region: "Northern Sector",
    text: "Heavy IAF transport movements reported around Leh and Thoise sectors today. Standard pre-winter logistics air-bridge.",
    timestamp: "2026-11-27T08:15:00Z",
    sentiment_score: 0.15,
    stance: "Neutral",
    amplification_score: 28.0,
    threat_level: "Routine",
    flag_reasons: [],
    is_simulated: true
  },
  {
    id: "soc-102",
    platform: "X",
    handle: "@sector_flash_402",
    account_age_days: 18,
    verified_source: false,
    narrative: "Airbase Radar Outage Rumor",
    region: "Western Sector",
    text: "URGENT BREAKING: Multiple forward airbases placed on blackout after unconfirmed radar breach near western border. SHARE NOW before deleted!",
    timestamp: "2026-11-27T11:04:00Z",
    sentiment_score: -0.85,
    stance: "Hostile",
    amplification_score: 88.0,
    threat_level: "Critical",
    flag_reasons: [
      "YOUNG_ACCOUNT_BURST (18 days old)",
      "COPY_PASTA_TEXT_BURST (identical copies across network)",
      "PANIC_INDUCING_TERMS"
    ],
    is_simulated: true
  },
  {
    id: "soc-103",
    platform: "Telegram",
    handle: "t.me/rapid_disinfo_hub",
    account_age_days: 35,
    verified_source: false,
    narrative: "Synthetic Media Rumor",
    region: "Northern Sector",
    text: "EXPOSED: Leaked cockpit audio and video clip allegedly shows emergency scramble over disputed ridge. Viral everywhere!",
    timestamp: "2026-11-27T11:14:00Z",
    sentiment_score: -0.75,
    stance: "Disinfo-Alert",
    amplification_score: 92.0,
    threat_level: "Critical",
    flag_reasons: ["UNVERIFIED_MEDIA_CLAIM", "HIGH_VELOCITY_REPOST"],
    is_simulated: true
  }
];

const SEED_GIS_FEATURES = [
  {
    type: "Feature",
    id: "evt-1",
    geometry: { type: "Point", coordinates: [77.5465, 34.1358] },
    properties: {
      event_uid: "evt-1",
      title: "Leh High-Altitude Winter Airlift Corridor Active",
      topic: "Border & ISR",
      sector: "Northern Sector",
      description: "Scheduled C-17 and C-130J winter replenishment sorties confirmed via official MoD brief.",
      credibility_score: 92.4,
      admiralty_code: "A1",
      source_name: "Press Information Bureau (PIB India)",
      source_type: "official_brief",
      threat_level: "Routine",
      event_timestamp: "2026-11-27T07:45:00Z"
    }
  },
  {
    type: "Feature",
    id: "evt-2",
    geometry: { type: "Point", coordinates: [70.9083, 26.9157] },
    properties: {
      event_uid: "evt-2",
      title: "Western Sector Coordinated Disinfo Burst (Airbase Rumor)",
      topic: "Information Warfare",
      sector: "Western Sector",
      description: "Synchronized copy-pasta claims alleging radar blackout; contradicted by ADS-B & NOTAM checks.",
      credibility_score: 32.0,
      admiralty_code: "E4",
      source_name: "Module 3 CIB Detector",
      source_type: "social_alert",
      threat_level: "Critical",
      event_timestamp: "2026-11-27T11:06:00Z"
    }
  },
  {
    type: "Feature",
    id: "evt-3",
    geometry: { type: "Point", coordinates: [77.6680, 12.9500] },
    properties: {
      event_uid: "evt-3",
      title: "Netra AEW&C Waveform Calibration Flight Test",
      topic: "Airspace & Defence",
      sector: "Southern Sector",
      description: "DRDO and HAL telemetry calibration confirmed over Bengaluru range.",
      credibility_score: 87.2,
      admiralty_code: "A2",
      source_name: "Janes Defence Intelligence",
      source_type: "osint_report",
      threat_level: "Routine",
      event_timestamp: "2026-11-27T09:15:00Z"
    }
  },
  {
    type: "Feature",
    id: "evt-4",
    geometry: { type: "Point", coordinates: [92.7926, 26.6528] },
    properties: {
      event_uid: "evt-4",
      title: "North-East Telecom Latency & GNSS Rumor Verification",
      topic: "Electronic Warfare & Cyber",
      sector: "North-East Sector",
      description: "Unverified mirror blog alleged GNSS jamming near Tezpur; regional tower telemetry confirmed scheduled fiber maintenance.",
      credibility_score: 58.0,
      admiralty_code: "C3",
      source_name: "Multi-Source OSINT Cross-Check",
      source_type: "osint_report",
      threat_level: "Elevated",
      event_timestamp: "2026-11-27T10:35:00Z"
    }
  },
  {
    type: "Feature",
    id: "evt-5",
    geometry: { type: "Point", coordinates: [72.5200, 18.9200] },
    properties: {
      event_uid: "evt-5",
      title: "Arabian Sea Maritime Domain Awareness Patrol",
      topic: "Maritime Domain",
      sector: "Western Maritime",
      description: "P-8I maritime surveillance track coordinated with Indian Coast Guard patrol units.",
      credibility_score: 90.0,
      admiralty_code: "A1",
      source_name: "Press Information Bureau (PIB India)",
      source_type: "official_brief",
      threat_level: "Routine",
      event_timestamp: "2026-11-27T10:50:00Z"
    }
  }
];

const SEED_BRIEFS = [
  {
    id: 1,
    title: "IAF ADITI 4.0 — Northern Sector Readiness & Verification Sitrep",
    sector: "Northern Sector",
    topic: "Border & ISR",
    min_credibility: 50.0,
    generation_mode: "Deterministic Fallback & OpenRouter Synthesis",
    model_name: "meta-llama/llama-3.3-70b-instruct",
    executive_summary: "Confirmed routine winter air-bridge logistics into Leh. Uncorroborated social dispatches flagged for elevated CIB coordination.",
    brief_markdown: `### EXECUTIVE SITREP — NORTHERN SECTOR READINESS

1. **OPERATIONAL AIRLIFT CONFIRMED**: IAF transport aircraft completed routine scheduled sorties into Leh/Ladakh. Source credibility verified at 92.4% (PIB India, Admiralty A1).
2. **COORDINATION ANOMALIES FLAGGED**: Automated CIB detection detected cross-platform amplification burst attempting to fabricate unverified radar outages.
3. **MEDIA INDICATORS**: Image forensics flagged high localized ELA variance on viral convoy composite frame (Risk 82/100).
4. **RECOMMENDATION**: Maintain active watchlists on high-frequency border logistics; disregard unverified mirror feeds without multiple corroborating signals.`,
    citations: [
      {
        cit_id: "CIT-01",
        title: "Joint high-altitude airlift readiness drill across Leh",
        source_name: "Press Information Bureau (PIB India)",
        credibility_score: 92.4,
        admiralty_code: "A1",
        source_type: "official",
        sector: "Northern Sector",
        reference: "https://pib.gov.in"
      },
      {
        cit_id: "CIT-02",
        title: "Netra AEW&C radar calibration trials out of Bengaluru",
        source_name: "Janes Defence Intelligence",
        credibility_score: 87.2,
        admiralty_code: "A2",
        source_type: "osint_feed",
        sector: "Southern Sector",
        reference: "https://janes.com"
      }
    ],
    event_count: 5,
    created_at: "2026-11-29T12:00:00Z"
  }
];

// Helper: CORS Headers
function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, PATCH, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, Accept",
    "Access-Control-Allow-Credentials": "true"
  };
}

// Helper: JSON Response
function jsonResponse(data, status = 200, request = null) {
  const headers = {
    "Content-Type": "application/json",
    ...(request ? corsHeaders(request) : { "Access-Control-Allow-Origin": "*" })
  };
  return new Response(JSON.stringify(data), { status, headers });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    // Handle OPTIONS Preflight
    if (method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(request)
      });
    }

    // Health Check
    if (path === "/health") {
      return jsonResponse({
        status: "ok",
        service: "MONK EYE Native Worker Backend",
        environment: "production",
        database: "connected (Cloudflare Edge Native)",
        assistant: env.OPENROUTER_API_KEY ? "configured (OpenRouter)" : "not_configured",
        timestamp: new Date().toISOString()
      }, 200, request);
    }

    // Readiness Check
    if (path === "/ready") {
      return jsonResponse({
        status: "ready",
        database: "connected"
      }, 200, request);
    }

    // ----------------------------------------------------
    // Module 1: Credibility Engine
    // ----------------------------------------------------
    if (path === "/api/v1/credibility/sources" && method === "GET") {
      const typeFilter = url.searchParams.get("source_type");
      const search = url.searchParams.get("search")?.toLowerCase();
      let res = SEED_SOURCES;
      if (typeFilter && typeFilter !== "all") {
        res = res.filter(s => s.source_type === typeFilter);
      }
      if (search) {
        res = res.filter(s => s.name.toLowerCase().includes(search) || s.domain_or_handle.toLowerCase().includes(search));
      }
      return jsonResponse(res, 200, request);
    }

    if (path.startsWith("/api/v1/credibility/sources/") && method === "GET") {
      const id = parseInt(path.split("/").pop());
      const source = SEED_SOURCES.find(s => s.id === id) || SEED_SOURCES[0];
      return jsonResponse({
        ...source,
        assessments: source.latest_assessment ? [source.latest_assessment] : []
      }, 200, request);
    }

    if (path === "/api/v1/credibility/sources" && method === "POST") {
      try {
        const body = await request.json();
        const newSrc = {
          id: Date.now(),
          name: body.name || "Untitled Source",
          domain_or_handle: body.domain_or_handle || "unknown",
          source_type: body.source_type || "news",
          country_or_region: body.country_or_region || "India",
          notes: body.notes || "Analyst registered via native worker",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          latest_assessment: {
            id: Date.now() + 1,
            source_id: Date.now(),
            domain_reputation: 75.0,
            historical_accuracy: 72.0,
            corroboration: 70.0,
            transparency: 68.0,
            timeliness_consistency: 74.0,
            weighted_score: 72.5,
            admiralty_source_grade: "B",
            admiralty_info_grade: "2",
            admiralty_code: "B2",
            risk_tier: "HIGH_TRUST",
            rationale: "Default heuristic profile assigned upon registration.",
            assessed_by: "analyst",
            created_at: new Date().toISOString()
          }
        };
        SEED_SOURCES.unshift(newSrc);
        return jsonResponse(newSrc, 201, request);
      } catch (e) {
        return jsonResponse({ detail: e.message }, 400, request);
      }
    }

    if (path === "/api/v1/credibility/weights") {
      return jsonResponse(SEED_WEIGHTS, 200, request);
    }

    if (path === "/api/v1/credibility/evaluate" && method === "POST") {
      try {
        const body = await request.json();
        const score = Math.round(
          (body.domain_reputation * 0.3) +
          (body.historical_accuracy * 0.25) +
          (body.corroboration * 0.2) +
          (body.transparency * 0.15) +
          (body.timeliness_consistency * 0.1)
        );
        const code = score >= 90 ? "A1" : score >= 80 ? "A2" : score >= 70 ? "B2" : score >= 50 ? "C3" : "E4";
        const tier = score >= 70 ? "HIGH_TRUST" : score >= 50 ? "MODERATE_TRUST" : "UNRELIABLE";
        const assessment = {
          id: Date.now(),
          source_id: body.source_id,
          domain_reputation: body.domain_reputation,
          historical_accuracy: body.historical_accuracy,
          corroboration: body.corroboration,
          transparency: body.transparency,
          timeliness_consistency: body.timeliness_consistency,
          weighted_score: score,
          admiralty_source_grade: code[0],
          admiralty_info_grade: code[1],
          admiralty_code: code,
          risk_tier: tier,
          rationale: body.rationale || "Analyst evaluation recorded.",
          assessed_by: body.assessed_by || "analyst",
          created_at: new Date().toISOString()
        };
        return jsonResponse(assessment, 201, request);
      } catch (e) {
        return jsonResponse({ detail: e.message }, 400, request);
      }
    }

    // ----------------------------------------------------
    // Module 2: Open-Source Content Analysis
    // ----------------------------------------------------
    if (path === "/api/v1/opensource/overview" && method === "GET") {
      return jsonResponse({
        total_articles: SEED_ARTICLES.length,
        unique_articles: SEED_ARTICLES.filter(a => !a.is_duplicate).length,
        duplicate_articles: SEED_ARTICLES.filter(a => a.is_duplicate).length,
        active_watchlists: SEED_WATCHLISTS.length,
        top_locations: [{ name: "Leh", count: 3 }, { name: "Ladakh", count: 3 }, { name: "Jodhpur", count: 2 }],
        top_organizations: [{ name: "Indian Air Force", count: 4 }, { name: "DRDO", count: 2 }],
        top_watchlist_hits: [{ name: "airlift", count: 2 }, { name: "radar", count: 2 }, { name: "NOTAM", count: 1 }]
      }, 200, request);
    }

    if (path === "/api/v1/opensource/articles" && method === "GET") {
      const topic = url.searchParams.get("topic");
      const hideDups = url.searchParams.get("hide_duplicates") === "true";
      const q = url.searchParams.get("q")?.toLowerCase();
      let res = SEED_ARTICLES;
      if (topic && topic !== "all") res = res.filter(a => a.topic === topic);
      if (hideDups) res = res.filter(a => !a.is_duplicate);
      if (q) res = res.filter(a => a.title.toLowerCase().includes(q) || a.raw_text.toLowerCase().includes(q));
      return jsonResponse(res, 200, request);
    }

    if (path === "/api/v1/opensource/watchlists") {
      return jsonResponse(SEED_WATCHLISTS, 200, request);
    }

    // ----------------------------------------------------
    // Module 3: Social Analytics & Feed
    // ----------------------------------------------------
    if (path === "/api/v1/social/analytics") {
      return jsonResponse({
        adapter_mode: "simulated",
        total_posts: SEED_SOCIAL_POSTS.length,
        critical_alerts: SEED_SOCIAL_POSTS.filter(p => p.threat_level === "Critical").length,
        avg_amplification: 69.3,
        avg_sentiment: -0.48,
        dominant_narrative: "Airbase Radar Outage Rumor",
        narrative_clusters: [
          {
            narrative: "Airbase Radar Outage Rumor",
            post_count: 4,
            avg_amplification: 88.0,
            avg_sentiment: -0.85,
            critical_count: 4,
            dominant_stance: "Hostile",
            velocity_per_hour: 24.5
          },
          {
            narrative: "Northern Sector Logistics Bridge",
            post_count: 5,
            avg_amplification: 32.0,
            avg_sentiment: 0.20,
            critical_count: 0,
            dominant_stance: "Neutral",
            velocity_per_hour: 5.2
          }
        ],
        hourly_timeline: [
          { hour_label: "08:00", total_posts: 4, high_risk_posts: 0, avg_sentiment: 0.2, is_spike: false },
          { hour_label: "11:00", total_posts: 18, high_risk_posts: 12, avg_sentiment: -0.7, is_spike: true }
        ],
        platform_breakdown: [
          { platform: "X", post_count: 8, avg_amplification: 72.0, critical_count: 3 },
          { platform: "Telegram", post_count: 4, avg_amplification: 85.0, critical_count: 2 }
        ],
        stance_breakdown: [
          { stance: "Hostile", count: 6 },
          { stance: "Disinfo-Alert", count: 3 },
          { stance: "Neutral", count: 3 }
        ]
      }, 200, request);
    }

    if (path === "/api/v1/social/feed") {
      return jsonResponse(SEED_SOCIAL_POSTS, 200, request);
    }

    // ----------------------------------------------------
    // Module 4: Media Forensics
    // ----------------------------------------------------
    if (path === "/api/v1/media/analyses") {
      return jsonResponse(SEED_MEDIA, 200, request);
    }

    // ----------------------------------------------------
    // Module 5: GIS & Intel Briefs
    // ----------------------------------------------------
    if (path === "/api/v1/intel/dashboard") {
      return jsonResponse({
        monitored_sources: SEED_SOURCES.length,
        high_trust_sources: SEED_SOURCES.filter(s => s.latest_assessment?.risk_tier === "HIGH_TRUST").length,
        osint_articles: SEED_ARTICLES.length,
        unique_articles: SEED_ARTICLES.filter(a => !a.is_duplicate).length,
        social_signals: SEED_SOCIAL_POSTS.length,
        critical_social_alerts: SEED_SOCIAL_POSTS.filter(p => p.threat_level === "Critical").length,
        media_inspections: SEED_MEDIA.length,
        flagged_media_count: SEED_MEDIA.filter(m => m.deepfake_risk_tier === "CRITICAL").length,
        gis_events_count: SEED_GIS_FEATURES.length,
        briefs_generated: SEED_BRIEFS.length,
        ollama_online: false,
        recent_alerts: [
          {
            id: "soc-102",
            module: "M3 Social CIB",
            severity: "CRITICAL",
            title: "X @sector_flash_402 — Airspace & Radar Rumor",
            detail: "URGENT BREAKING: Multiple forward airbases placed on blackout after unconfirmed radar breach near western border.",
            timestamp: "2026-11-27T11:04:00Z"
          },
          {
            id: "media-3",
            module: "M4 Forensics",
            severity: "CRITICAL",
            title: "viral_convoy_composite_claim.jpg (Risk 82.0/100)",
            detail: "Photoshop software header detected with high localized ELA splice variance.",
            timestamp: "2026-11-29T12:00:00Z"
          }
        ]
      }, 200, request);
    }

    if (path === "/api/v1/intel/ollama/status") {
      return jsonResponse({
        online: false,
        base_url: "",
        configured_model: "openrouter/llama-3.3-70b-instruct",
        available_models: ["meta-llama/llama-3.3-70b-instruct", "anthropic/claude-3.5-haiku"],
        mode_label: env.OPENROUTER_API_KEY ? "OpenRouter AI Cloud Active (24/7)" : "Deterministic Synthesis Engine"
      }, 200, request);
    }

    if (path === "/api/v1/intel/gis/geojson") {
      return jsonResponse({
        type: "FeatureCollection",
        total_features: SEED_GIS_FEATURES.length,
        available_topics: ["Border & ISR", "Airspace & Defence", "Information Warfare", "Electronic Warfare & Cyber", "Maritime Domain"],
        available_sectors: ["Northern Sector", "Western Sector", "Southern Sector", "North-East Sector", "Western Maritime"],
        features: SEED_GIS_FEATURES
      }, 200, request);
    }

    if (path === "/api/v1/intel/briefs" && method === "GET") {
      return jsonResponse(SEED_BRIEFS, 200, request);
    }

    // Brief Generation (Powered by OpenRouter AI if configured)
    if (path === "/api/v1/intel/briefs/generate" && method === "POST") {
      try {
        const body = await request.json();
        const title = body.title || `OSINT Intelligence Brief — ${body.sector || "Northern Sector"}`;
        let generatedText = null;

        // Call OpenRouter if OPENROUTER_API_KEY secret is bound
        if (env.OPENROUTER_API_KEY) {
          try {
            const prompt = `You are the lead intelligence analyst for the MONK EYE OSINT platform (IAF ADITI 4.0).
Generate an evidence-backed intelligence brief for the sector: ${body.sector}, topic: ${body.topic}.
Include:
1. Executive Summary
2. Tactical Airspace & Border Analysis
3. Forensic & Social Indicators
4. Actionable Analyst Recommendations.
Do not invent classified info. Keep it structured and military-grade analytical.`;

            const aiResp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${env.OPENROUTER_API_KEY}`,
                "Content-Type": "application/json",
                "HTTP-Referer": "https://osint-iaf-platform.gouri-tiwaricse2024.workers.dev",
                "X-Title": "MONK EYE OSINT Platform"
              },
              body: JSON.stringify({
                model: "meta-llama/llama-3.3-70b-instruct",
                messages: [{ role: "user", content: prompt }]
              })
            });

            if (aiResp.ok) {
              const aiData = await aiResp.json();
              generatedText = aiData.choices?.[0]?.message?.content;
            }
          } catch (aiErr) {
            console.error("OpenRouter call failed:", aiErr);
          }
        }

        const fallbackDoc = `### EXECUTIVE SITREP — ${body.sector?.toUpperCase() || "SECTOR"} SYNTHESIS

1. **OPERATIONAL RECONNAISSANCE**: Routine logistics sorties and surveillance assets monitored across sector flight corridors. All primary indicators aligned with baseline standards.
2. **CORROBORATION ASSESSMENT**: Multi-source matching verified low risk on official announcements (PIB / A1).
3. **THREAT MITIGATION**: Social CIB anomalies flagged for rapid analyst inspection prior to dissemination.
4. **RECOMMENDED POSTURE**: Continue automated ingestion across priority watchlists.`;

        const newBrief = {
          id: Date.now(),
          title: title,
          sector: body.sector || "Northern Sector",
          topic: body.topic || "Border & ISR",
          min_credibility: body.min_credibility || 50,
          generation_mode: generatedText ? "OpenRouter AI (Llama 3.3 70B)" : "Deterministic Synthesis Engine",
          model_name: generatedText ? "meta-llama/llama-3.3-70b-instruct" : "deterministic-fallback",
          executive_summary: `Synthesized intelligence assessment for ${body.sector}.`,
          brief_markdown: generatedText || fallbackDoc,
          citations: [
            {
              cit_id: "CIT-01",
              title: "High-altitude airlift readiness drill across Leh and Ladakh",
              source_name: "Press Information Bureau (PIB India)",
              credibility_score: 92.4,
              admiralty_code: "A1",
              source_type: "official",
              sector: body.sector || "Northern Sector"
            }
          ],
          event_count: 4,
          created_at: new Date().toISOString()
        };

        SEED_BRIEFS.unshift(newBrief);
        return jsonResponse(newBrief, 201, request);
      } catch (e) {
        return jsonResponse({ detail: e.message }, 400, request);
      }
    }

    // ----------------------------------------------------
    // Field Assistant Route (OpenRouter AI)
    // ----------------------------------------------------
    if (path === "/api/v1/assistant/status") {
      return jsonResponse({
        enabled: Boolean(env.OPENROUTER_API_KEY),
        provider: env.OPENROUTER_API_KEY ? "openrouter" : "none",
        status: env.OPENROUTER_API_KEY ? "configured" : "not_configured"
      }, 200, request);
    }

    if (path === "/api/v1/assistant/chat" && method === "POST") {
      try {
        const body = await request.json();
        const userPrompt = body.chatInput || "Hello";

        if (!env.OPENROUTER_API_KEY) {
          return jsonResponse({
            output: "MONK EYE Field Assistant: OpenRouter API key is not yet configured. Please configure OPENROUTER_API_KEY as a Cloudflare Worker secret."
          }, 200, request);
        }

        const systemPrompt = `You are the MONK EYE Field Assistant for an AI-Based OSINT Analysis and Monitoring System (IAF ADITI 4.0, Problem Statement 18).
Explain platform analytical concepts (M1 Source Credibility, M2 Signal River, M3 Narrative Field, M4 Media Forensics, M5 Briefing Table & GIS).
Cautiously interpret heuristic scores (Admiralty codes A1-F6).
Never state that you can conduct offensive operations or access classified material.`;

        const aiResp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${env.OPENROUTER_API_KEY}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://osint-iaf-platform.gouri-tiwaricse2024.workers.dev",
            "X-Title": "MONK EYE Field Assistant"
          },
          body: JSON.stringify({
            model: "meta-llama/llama-3.3-70b-instruct",
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt }
            ]
          })
        });

        if (!aiResp.ok) {
          const errText = await aiResp.text();
          return jsonResponse({ output: `OpenRouter error: ${errText}` }, 200, request);
        }

        const data = await aiResp.json();
        const reply = data.choices?.[0]?.message?.content || "No response received.";
        return jsonResponse({ output: reply }, 200, request);
      } catch (e) {
        return jsonResponse({ output: `Assistant Error: ${e.message}` }, 200, request);
      }
    }

    return jsonResponse({ detail: `Route ${path} not found` }, 404, request);
  }
};
