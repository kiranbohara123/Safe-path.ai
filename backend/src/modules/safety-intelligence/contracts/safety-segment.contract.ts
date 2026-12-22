/**
 * ═══════════════════════════════════════════════════════════════════════
 * Safety Segment Contract — Phase 5B
 * ═══════════════════════════════════════════════════════════════════════
 *
 * A SafetySegment is a ROUTE/ROAD geometry unit.
 * A SafetyCell is a SPATIAL aggregation unit.
 *
 * THEY ARE NOT THE SAME THING.
 *
 * This contract defines:
 *   - What constitutes a route segment.
 *   - How segments relate to cells (many-to-many).
 *   - Segment identification rules.
 *   - Deterministic segmentation strategy.
 *
 * RULES:
 * - Do NOT conflate ONE GEOHASH = ONE ROAD.
 * - Do NOT use fake road names.
 * - If road identity cannot be reliably determined, represent the
 *   segment using geometric coordinates only.
 * - Segmentation must be deterministic for the same route input.
 * - The frontend consumes these contracts — it does NOT compute them.
 */

import { IntelligenceDataStatus } from './published-cell.contract';

// ─────────────────────────────────────────────────────────────────────
// Segment Identity
// ─────────────────────────────────────────────────────────────────────

/**
 * How a segment was identified.
 *
 * PROVIDER_STEP:   Segmentation derived from routing provider step data
 *                  (e.g., OSRM steps with road name/ref).
 * GEOMETRIC:       Segmentation derived from geometry-based splitting
 *                  (e.g., distance-based chunks). No road identity.
 * MANUAL:          Administrative/curated segmentation.
 */
export type SegmentIdentificationMethod = 'PROVIDER_STEP' | 'GEOMETRIC' | 'MANUAL';

// ─────────────────────────────────────────────────────────────────────
// Safety Segment Contract — server-authoritative
// ─────────────────────────────────────────────────────────────────────

export interface SafetySegment {
  /**
   * Unique segment identifier.
   * Format: `seg-{routeVersion}-{index}`
   * Deterministic: same route + same version = same IDs.
   */
  segmentId: string;

  /** Zero-based index within the route's segment array. */
  index: number;

  /**
   * Road/street name from the routing provider, or null.
   * NEVER fabricated. If the provider does not supply a name,
   * this is null — not "Unknown Road" or similar.
   */
  roadName: string | null;

  /**
   * Road reference/number from the routing provider, or null.
   * e.g., "A1", "US-101", "NH48".
   */
  roadRef: string | null;

  /** How this segment was identified. */
  identificationMethod: SegmentIdentificationMethod;

  /**
   * Ordered coordinates defining this segment's geometry.
   * Format: [lat, lng][] — consistent with backend standard.
   */
  geometry: [number, number][];

  /** Segment distance in meters. */
  distanceMeters: number;

  /** Estimated duration in seconds (from routing provider). */
  durationSeconds: number | null;

  /**
   * Route version this segment belongs to.
   * Used for cache invalidation and consistency.
   */
  routeVersion: string;

  /** Index of the route this segment belongs to. */
  routeIndex: number;

  /** The routing/map provider source. */
  source: string;

  // ─── Intelligence Status (populated by later stages) ────────

  /** Temporal context at expected traversal time. */
  temporalContext: 'DAY' | 'TRANSITION' | 'NIGHT' | 'UNKNOWN';

  /** Data status for safety intelligence on this segment. */
  intelligenceStatus: IntelligenceDataStatus;

  /**
   * Safety score for this segment, or null.
   * Populated by the segment scoring engine in a later stage.
   * Stage 5B sets this to null (scoring not yet implemented).
   */
  safetyScore: number | null;

  /** Confidence in the safety score (0.0–1.0), or null. */
  confidence: number | null;
}

// ─────────────────────────────────────────────────────────────────────
// Route Segmentation Input — what the segmenter receives
// ─────────────────────────────────────────────────────────────────────

export interface RouteSegmentationInput {
  /** Full route coordinates [lat, lng][]. */
  routeCoordinates: [number, number][];

  /** Route version identifier. */
  routeVersion: string;

  /** Route index (for multi-route responses). */
  routeIndex: number;

  /**
   * Provider steps if available (e.g., from OSRM).
   * Each step may contain road name, geometry, distance, duration.
   */
  providerSteps?: ProviderStep[];

  /** Source provider name (e.g., 'osrm'). */
  source: string;

  /** Departure time (for temporal context). */
  departureTime: Date;

  /** Total route duration in seconds. */
  totalDurationSeconds: number | null;
}

export interface ProviderStep {
  /** Road/street name, or empty string if unknown. */
  name: string;
  /** Road reference (e.g., "A1"), or empty string. */
  ref: string;
  /** Step geometry coordinates [lng, lat][] (provider format). */
  geometry: { coordinates: [number, number][] };
  /** Step distance in meters. */
  distance: number;
  /** Step duration in seconds. */
  duration: number;
}

// ─────────────────────────────────────────────────────────────────────
// Segmentation Output
// ─────────────────────────────────────────────────────────────────────

export interface RouteSegmentationResult {
  /** Ordered array of segments. */
  segments: SafetySegment[];

  /** Method used for segmentation. */
  method: SegmentIdentificationMethod;

  /** Total route distance in meters. */
  totalDistanceMeters: number;

  /** Number of segments produced. */
  segmentCount: number;

  /** Route version. */
  routeVersion: string;

  /** Generation timestamp. */
  generatedAt: string;
}

// ─────────────────────────────────────────────────────────────────────
// Cell-to-Segment Association — the bridge between spatial and road
// ─────────────────────────────────────────────────────────────────────

/**
 * Documents the many-to-many relationship between SafetyCells and
 * SafetySegments. A segment traverses multiple cells, and a cell
 * may be covered by multiple segments from different routes.
 *
 * This association is computed during segment scoring (later stage).
 * Stage 5B defines the contract only.
 */
export interface CellSegmentAssociation {
  /** Segment identifier. */
  segmentId: string;
  /** Cell identifier (geohash). */
  cellId: string;
  /** Fraction of the segment that falls within this cell (0.0–1.0). */
  coverageFraction: number;
  /** Distance of segment within this cell (meters). */
  distanceInCellMeters: number;
}

// ─────────────────────────────────────────────────────────────────────
// Segment Constants
// ─────────────────────────────────────────────────────────────────────

/** Minimum segment distance (meters). Segments shorter than this are
 *  merged with the next segment to avoid noise. */
export const MIN_SEGMENT_DISTANCE_METERS = 50;

/** Maximum segment distance (meters). Longer provider steps are split. */
export const MAX_SEGMENT_DISTANCE_METERS = 2000;

/** Default geometric segmentation distance when no provider steps exist. */
export const DEFAULT_GEOMETRIC_SEGMENT_DISTANCE_METERS = 500;
