/**
 * ═══════════════════════════════════════════════════════════════════════
 * SafetyCell Publication Contract — Phase 5B
 * ═══════════════════════════════════════════════════════════════════════
 *
 * This contract defines the ONLY shape that may be returned to clients
 * from heatmap and intelligence endpoints.
 *
 * It is server-authoritative: the frontend MUST NOT compute safety,
 * privacy, trust, or confidence. It consumes this contract as-is.
 *
 * PRIVACY: No raw incident coordinates, reporter IDs, precise timestamps,
 * device identifiers, or internal trust mechanics are exposed.
 *
 * SECURITY: Internal fields (_id, __v, sourceComposition internals)
 * are excluded from the publication shape.
 */

// ─────────────────────────────────────────────────────────────────────
// Canonical Data Status — used across all intelligence contracts
// ─────────────────────────────────────────────────────────────────────

/**
 * IntelligenceDataStatus enumerates every valid state for a published
 * intelligence datum. No other status may be used in public contracts.
 *
 * SUFFICIENT          — data meets quality and privacy thresholds.
 * LIMITED_DATA        — data exists but does not meet full confidence.
 * INSUFFICIENT_DATA   — too few observations to derive intelligence.
 * STALE              — data exceeds freshness threshold.
 * UNAVAILABLE        — no data source exists for this factor/area.
 * PRIVACY_RESTRICTED — data exists but cannot be published due to
 *                      privacy thresholds (e.g., K-anonymity).
 */
export type IntelligenceDataStatus =
  | 'SUFFICIENT'
  | 'LIMITED_DATA'
  | 'INSUFFICIENT_DATA'
  | 'STALE'
  | 'UNAVAILABLE'
  | 'PRIVACY_RESTRICTED';

// ─────────────────────────────────────────────────────────────────────
// Published SafetyCell Result — the public API contract
// ─────────────────────────────────────────────────────────────────────

export interface PublishedSafetyCellResult {
  /** Opaque cell identifier (geohash-based, but not raw geohash). */
  cellId: string;

  /** Approximate bounds of this aggregated cell; never a report location. */
  bounds: [number, number, number, number]; // minLat, minLng, maxLat, maxLng

  /**
   * Safety score (0–100) or null.
   * Null when data is INSUFFICIENT, UNAVAILABLE, or PRIVACY_RESTRICTED.
   * The frontend MUST NOT interpret null as "safe" or "dangerous".
   */
  safetyScore: number | null;

  /**
   * Confidence in the safety score (0.0–1.0) or null.
   * Null when safetyScore is null.
   * Derived from sample size, freshness, and source diversity.
   */
  confidence: number | null;

  /** Canonical data status for this cell. */
  dataStatus: IntelligenceDataStatus;

  /**
   * ISO 8601 timestamp of the last intelligence computation.
   * Consumers may use this for staleness indication.
   */
  freshness: string;

  /**
   * Temporal context at the time of computation.
   * Does NOT imply lighting or safety — it is temporal state only.
   */
  temporalContext: 'DAY' | 'TRANSITION' | 'NIGHT' | 'UNKNOWN';

  /**
   * Qualitative evidence quality indicator.
   * Based on sample size and source diversity.
   */
  evidenceQuality: 'HIGH' | 'MODERATE' | 'LOW' | 'NONE';

  /**
   * Safety classification derived from safetyScore.
   * Never fabricated — null when score is null.
   */
  classification: 'LOW_RISK' | 'MODERATE_RISK' | 'ELEVATED_RISK' | null;

  /** Contract version for cache invalidation and compatibility. */
  version: string;

  /** ISO 8601 timestamp when this response was generated. */
  generatedAt: string;
}

// ─────────────────────────────────────────────────────────────────────
// Bounded Heatmap Response — wraps published cells
// ─────────────────────────────────────────────────────────────────────

export interface PublishedHeatmapResponse {
  status: 'success' | 'error';
  data: {
    cells: PublishedSafetyCellResult[];
    viewport: {
      minLat: number;
      minLng: number;
      maxLat: number;
      maxLng: number;
    };
    meta: {
      totalCells: number;
      publishedCells: number;
      suppressedCells: number;
      dataStatus: IntelligenceDataStatus;
      generatedAt: string;
      version: string;
    };
  };
  error?: {
    code: string;
    message: string;
  };
}

// ─────────────────────────────────────────────────────────────────────
// Intelligence Error Codes — explicit failure semantics
// ─────────────────────────────────────────────────────────────────────

export enum IntelligenceErrorCode {
  INTELLIGENCE_UNAVAILABLE = 'INTELLIGENCE_UNAVAILABLE',
  INSUFFICIENT_DATA = 'INSUFFICIENT_DATA',
  PRIVACY_THRESHOLD_NOT_MET = 'PRIVACY_THRESHOLD_NOT_MET',
  INVALID_VIEWPORT = 'INVALID_VIEWPORT',
  VIEWPORT_TOO_LARGE = 'VIEWPORT_TOO_LARGE',
  PROVIDER_UNAVAILABLE = 'PROVIDER_UNAVAILABLE',
  CACHE_UNAVAILABLE = 'CACHE_UNAVAILABLE',
  DATA_STALE = 'DATA_STALE',
  UNAUTHORIZED = 'UNAUTHORIZED',
  INVALID_SEGMENT = 'INVALID_SEGMENT',
  RATE_LIMITED = 'RATE_LIMITED',
}

// ─────────────────────────────────────────────────────────────────────
// Publication Constants
// ─────────────────────────────────────────────────────────────────────

export const PUBLICATION_CONTRACT_VERSION = '5B.2';
