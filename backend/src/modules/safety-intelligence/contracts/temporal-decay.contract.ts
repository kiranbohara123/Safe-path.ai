/**
 * ═══════════════════════════════════════════════════════════════════════
 * Phase 5D — Temporal Decay Internal Contract
 * ═══════════════════════════════════════════════════════════════════════
 *
 * INTERNAL CONTRACT — NOT A PUBLIC API.
 * This interface is consumed only by Phase 5D services and future
 * Phase 5E aggregation. It is never serialized to clients directly.
 *
 * No PII, reporter IDs, or private trace data are included.
 * ═══════════════════════════════════════════════════════════════════════
 */

/**
 * Freshness classification derived directly from the decay curve.
 * Not a safety judgment — solely evidence quality indicator.
 *
 * VERY_FRESH:       decayWeight >= 0.8
 * FRESH:            0.8 > decayWeight >= 0.5
 * AGING:            0.5 > decayWeight >= 0.2
 * STALE:            0.2 > decayWeight > 0.0
 * EXPIRED:          decayWeight == 0.0 (below MIN_WEIGHT_THRESHOLD)
 */
export type FreshnessClassification =
  | 'VERY_FRESH'
  | 'FRESH'
  | 'AGING'
  | 'STALE'
  | 'EXPIRED';

/**
 * The result of temporal decay calculation for a single evidence item.
 *
 * Invariants:
 * - decayWeight ∈ [0, 1]
 * - decayWeight is strictly monotonically decreasing with respect to ageMs
 * - freshness is a direct derivation from decayWeight thresholds
 * - ageMs >= 0 for all valid (non-rejected) evidence
 */
export interface TemporalDecayResult {
  /**
   * The calculated decay weight ∈ [0, 1].
   * 1.0 = brand new evidence, 0.0 = expired/rejected evidence.
   */
  readonly decayWeight: number;

  /**
   * Evidence age in milliseconds.
   * Calculated as: evaluationTimestampMs - evidencePersistenceTimestampMs.
   *
   * IMPORTANT: This measures time elapsed since the evidence was persisted
   * (Incident.createdAt), NOT since the event was observed. The current
   * repository has no separate observation timestamp.
   */
  readonly ageMs: number;

  /**
   * Qualitative freshness classification derived from decayWeight thresholds.
   */
  readonly freshness: FreshnessClassification;

  /**
   * Whether this evidence was rejected due to future timestamp anomaly.
   * true when ageMs < -CLOCK_SKEW_TOLERANCE_MS.
   */
  readonly isFutureSkewRejected: boolean;

  /** Algorithm version that produced this result. */
  readonly algorithmVersion: string;
}
