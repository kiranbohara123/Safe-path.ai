/**
 * ═══════════════════════════════════════════════════════════════════════
 * Phase 5D — Confidence Engine Internal Contract
 * ═══════════════════════════════════════════════════════════════════════
 *
 * INTERNAL CONTRACT — NOT A PUBLIC API.
 * Consumed only by Phase 5D services and future Phase 5E aggregation.
 * Never serialized to clients directly.
 *
 * Confidence is independent of safety score. It quantifies how well
 * the available evidence substantiates an intelligence signal.
 *
 * No PII, reporter IDs, or private trace data are included.
 * ═══════════════════════════════════════════════════════════════════════
 */

import type { TemporalState } from '../../safety/solar.utils';

/**
 * Confidence classification derived from the confidence score.
 *
 * HIGH:               confidence >= 0.7
 * MODERATE:           0.7 > confidence >= 0.4
 * LOW:                0.4 > confidence > 0.0
 * INSUFFICIENT_DATA:  confidence == 0.0 or no evidence
 */
export type ConfidenceClassification =
  | 'HIGH'
  | 'MODERATE'
  | 'LOW'
  | 'INSUFFICIENT_DATA';

/**
 * A single evidence item prepared for confidence calculation.
 * This is the input contract for the ConfidenceEngine.
 *
 * effectiveWeight = trustScore × decayWeight (Phase 5D-derived quantity).
 */
export interface WeightedEvidence {
  /**
   * The Phase 5D-derived effective evidence weight.
   * effectiveWeight = Incident.confidenceScore (Phase 5C trustScore) × decayWeight
   * ∈ [0, 1]
   */
  readonly effectiveWeight: number;

  /**
   * Unique source identifier for deduplication.
   * Used to count independent sources and prevent same-source inflation.
   * This is the reporter ObjectId string, NOT exposed in output.
   */
  readonly sourceId: string;

  /**
   * The temporal context (DAY/TRANSITION/NIGHT/UNKNOWN) when the
   * evidence was persisted, derived from Phase 4 getTemporalState()
   * evaluated at the evidence's geographic coordinates and createdAt time.
   */
  readonly evidenceTemporalContext: TemporalState;
}

/**
 * The result of confidence calculation for a set of evidence.
 *
 * Invariants:
 * - confidence ∈ [0, 1)
 * - confidence == 0.0 when E_total == 0 (INSUFFICIENT_DATA)
 * - confidence == 0.0 when E_safe == E_danger (perfect conflict)
 * - confidence is monotonically increasing with E_total (given stable consistency)
 * - confidence is independent of and never derived from the final safety score
 */
export interface ConfidenceResult {
  /**
   * Confidence score ∈ [0, 1).
   * Quantifies evidence substantiation quality, NOT safety.
   */
  readonly confidence: number;

  /** Qualitative classification derived from confidence thresholds. */
  readonly classification: ConfidenceClassification;

  /** Total effective evidence volume (sum of all effectiveWeights). */
  readonly totalEvidenceVolume: number;

  /** Number of unique independent sources. */
  readonly uniqueSourceCount: number;

  /**
   * Consistency measure ∈ [0, 1].
   * 1.0 = all evidence is directionally consistent.
   * 0.0 = evidence is perfectly split (conflicting).
   *
   * NOTE: In the current model, all incident types are treated as
   * danger-indicating evidence. Safe-indicating evidence does not
   * exist in the current Incident model. Consistency is therefore 1.0
   * when any evidence exists. This is documented as a known limitation.
   * When safe-indicating evidence sources are added in the future,
   * this field will reflect actual conflict measurement.
   */
  readonly consistency: number;

  /** Temporal relevance factor ∈ [0, 1] applied to confidence. */
  readonly temporalRelevance: number;

  /**
   * The temporal context at evaluation time, sourced from Phase 4.
   * Included for transparency, not for downstream safety determination.
   */
  readonly evaluationTemporalContext: TemporalState;

  /** Algorithm version that produced this result. */
  readonly algorithmVersion: string;
}
