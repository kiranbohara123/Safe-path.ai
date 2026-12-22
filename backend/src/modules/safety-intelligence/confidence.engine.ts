/**
 * ═══════════════════════════════════════════════════════════════════════
 * Phase 5D — Confidence Engine
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Server-authoritative, deterministic mathematical service calculating
 * bounded confidence (evidence substantiation quality).
 *
 * Confidence is NOT a proxy for safety.
 * - High Confidence + Low Safety = "We are confident this area is risky"
 * - Low Confidence + High Safety = "We don't have enough evidence"
 * - Confidence is NEVER derived from the final safety score.
 *
 * This engine is entirely independent of:
 * - Final safety scoring (Phase 5E+)
 * - Spatial aggregation
 * - Route/cell intelligence
 * - Phase 4 night safety penalties
 *
 * MODEL: Saturating Michaelis-Menten (Hill equation)
 *   Confidence = (E_total / (E_total + H)) × Consistency × TemporalRelevance
 *
 * Where:
 *   E_total = Σ effectiveEvidenceWeight_i (over unique sources)
 *   Consistency = E_net / max(E_total, epsilon)
 *   H = half-saturation constant
 *
 * INVARIANTS:
 *   confidence ∈ [0, 1)
 *   confidence(E=0) == 0.0
 *   Monotonically increasing with E_total (given stable consistency)
 *   Saturates toward 1.0 as E_total → ∞
 *   No NaN, no Infinity, no negative values
 *
 * KNOWN LIMITATION (documented):
 *   The current Incident model does not distinguish "safe" vs "danger"
 *   evidence. All incidents are danger-indicating. Therefore, the
 *   Consistency term is always 1.0 when any evidence exists. This is
 *   correct behavior given the current data model and will evolve
 *   when safe-indicating evidence sources are introduced.
 *
 * ALGORITHM VERSION: 5D.1
 * ═══════════════════════════════════════════════════════════════════════
 */

import type { TemporalState } from '../safety/solar.utils';

import {
  ConfidenceResult,
  ConfidenceClassification,
  WeightedEvidence,
} from './contracts/confidence.contract';

import {
  CONFIDENCE_HALF_SATURATION_H,
  TEMPORAL_RELEVANCE_MATRIX,
  PHASE_5D_ALGORITHM_VERSION,
} from './phase5d.config';

export class InvalidNumericInputError extends Error {
  constructor(message: string) {
    super(`INVALID_NUMERIC_INPUT: ${message}`);
    this.name = 'InvalidNumericInputError';
  }
}

export class InvalidTemporalContextError extends Error {
  constructor(message: string) {
    super(`INVALID_TEMPORAL_CONTEXT: ${message}`);
    this.name = 'InvalidTemporalContextError';
  }
}

// ─────────────────────────────────────────────────────────────────────
// Confidence Classification Thresholds
// ─────────────────────────────────────────────────────────────────────

const CONFIDENCE_HIGH_THRESHOLD = 0.7;
const CONFIDENCE_MODERATE_THRESHOLD = 0.4;

export class ConfidenceEngine {
  /**
   * Calculates confidence for a set of weighted evidence items.
   *
   * @param evidence - Array of WeightedEvidence items. Each item's
   *   effectiveWeight is the Phase 5D-derived quantity:
   *   Incident.confidenceScore (Phase 5C trustScore) × decayWeight.
   *
   * @param evaluationTemporalContext - The current temporal state at the
   *   evaluation location, sourced from Phase 4 getTemporalState().
   *   Used to calculate temporal relevance between evidence context
   *   and evaluation context.
   *
   * @returns ConfidenceResult with bounded confidence ∈ [0, 1).
   */
  public static calculateConfidence(
    evidence: ReadonlyArray<WeightedEvidence>,
    evaluationTemporalContext: TemporalState
  ): ConfidenceResult {
    // ── Context Validation ────────────────────────────────────────────
    if (evaluationTemporalContext !== 'DAY' && evaluationTemporalContext !== 'TRANSITION' && evaluationTemporalContext !== 'NIGHT') {
      throw new InvalidTemporalContextError(`Temporal context UNKNOWN is not supported for confidence evaluation.`);
    }

    // ── Missing Data ──────────────────────────────────────────────────
    if (!evidence || evidence.length === 0) {
      return ConfidenceEngine.buildInsufficientDataResult(evaluationTemporalContext);
    }

    // ── Deduplicate by Source ─────────────────────────────────────────
    // For multiple reports from the same source, take the maximum
    // effectiveWeight (most recent/freshest). This prevents same-source
    // inflation of E_total while preserving the strongest signal.
    const sourceMaxWeights = new Map<string, { weight: number; temporalContext: TemporalState }>();

    for (const item of evidence) {
      if (typeof item.sourceId !== 'string' || item.sourceId.trim().length === 0) {
        throw new InvalidNumericInputError('A non-empty source identifier is required.');
      }
      // Validate temporal context even for duplicate or zero-weight input.
      ConfidenceEngine.getTemporalRelevance(item.evidenceTemporalContext, evaluationTemporalContext);
      // Validate each input
      if (!Number.isFinite(item.effectiveWeight) || item.effectiveWeight < 0 || item.effectiveWeight > 1) {
        throw new InvalidNumericInputError(
          `effectiveWeight must be in [0, 1]. Got: ${item.effectiveWeight}`
        );
      }

      const existing = sourceMaxWeights.get(item.sourceId);
      // Resolve equal-weight reports conservatively and deterministically.
      // The same evidence must give the same confidence in any input order.
      if (
        !existing ||
        item.effectiveWeight > existing.weight ||
        (item.effectiveWeight === existing.weight &&
          ConfidenceEngine.getTemporalRelevance(item.evidenceTemporalContext, evaluationTemporalContext) <
          ConfidenceEngine.getTemporalRelevance(existing.temporalContext, evaluationTemporalContext))
      ) {
        sourceMaxWeights.set(item.sourceId, {
          weight: item.effectiveWeight,
          temporalContext: item.evidenceTemporalContext,
        });
      }
    }

    // Fixed source ordering also avoids order-dependent floating-point sums.
    const orderedEntries = Array.from(sourceMaxWeights.entries())
      .sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)
      .map(([, entry]) => entry);
    const uniqueSourceCount = sourceMaxWeights.size;

    // ── E_total: Sum of deduplicated effective weights ─────────────────
    let eTotal = 0;
    for (const entry of orderedEntries) {
      eTotal += entry.weight;
    }

    if (eTotal <= 0) {
      return ConfidenceEngine.buildInsufficientDataResult(evaluationTemporalContext);
    }

    // ── Consistency ───────────────────────────────────────────────────
    // KNOWN LIMITATION: The current Incident model has no "safe" vs
    // "danger" classification. All incidents are danger-indicating.
    // Therefore:
    //   E_danger = eTotal
    //   E_safe = 0
    //   E_net = |eTotal - 0| = eTotal
    //   Consistency = eTotal / max(eTotal, 1) = 1.0 (when eTotal > 0)
    //
    // When safe-indicating evidence is introduced, this section must
    // be updated to compute actual conflict. The interface already
    // includes the consistency field for forward compatibility.
    const eDanger = eTotal; // All incidents are danger-indicating
    const eSafe = 0;        // No safe-indicating evidence exists
    const eNet = Math.abs(eDanger - eSafe);
    const consistency = eNet / Math.max(eTotal, 1);

    // ── Temporal Relevance ────────────────────────────────────────────
    // Weighted average of per-source temporal relevance.
    // Each source's temporal relevance is determined by the match
    // between its evidence context and the evaluation context.
    let weightedRelevanceSum = 0;
    let weightSum = 0;

    for (const entry of orderedEntries) {
      const relevance = ConfidenceEngine.getTemporalRelevance(
        entry.temporalContext,
        evaluationTemporalContext
      );
      weightedRelevanceSum += relevance * entry.weight;
      weightSum += entry.weight;
    }

    const temporalRelevance = weightSum > 0
      ? weightedRelevanceSum / weightSum
      : 0;

    // ── Michaelis-Menten Confidence ───────────────────────────────────
    // Confidence = (E_total / (E_total + H)) × Consistency × TemporalRelevance
    const baseSaturation = eTotal / (eTotal + CONFIDENCE_HALF_SATURATION_H);
    let confidence = baseSaturation * consistency * temporalRelevance;

    // ── Numerical Stability ───────────────────────────────────────────
    // Ensure bounds [0, 1). The formula guarantees < 1.0 mathematically
    // (since baseSaturation < 1.0 for finite eTotal), but protect
    // against floating-point edge cases.
    confidence = Math.max(0, Math.min(confidence, 1 - Number.EPSILON));

    // Guard against NaN
    if (!Number.isFinite(confidence)) {
      throw new InvalidNumericInputError(`Calculated confidence is not a finite number.`);
    }

    // ── Classification ────────────────────────────────────────────────
    const classification = ConfidenceEngine.classifyConfidence(confidence);

    return {
      confidence,
      classification,
      totalEvidenceVolume: eTotal,
      uniqueSourceCount,
      consistency,
      temporalRelevance,
      evaluationTemporalContext,
      algorithmVersion: PHASE_5D_ALGORITHM_VERSION,
    };
  }

  /**
   * Looks up temporal relevance from the Phase 5D configuration matrix.
   * Phase 4 is authoritative for temporal state — this only maps
   * evidence-vs-evaluation context to a relevance weight.
   */
  public static getTemporalRelevance(
    evidenceContext: TemporalState,
    evaluationContext: TemporalState
  ): number {
    if (!['DAY', 'TRANSITION', 'NIGHT'].includes(evidenceContext) || !['DAY', 'TRANSITION', 'NIGHT'].includes(evaluationContext)) {
      throw new InvalidTemporalContextError(`Temporal context UNKNOWN is not supported for confidence evaluation.`);
    }
    const row = TEMPORAL_RELEVANCE_MATRIX[evidenceContext];
    if (!row) {
      throw new InvalidTemporalContextError(`Missing temporal relevance matrix for evidence context: ${evidenceContext}`);
    }
    const val = row[evaluationContext];
    if (val === undefined) {
      throw new InvalidTemporalContextError(`Missing temporal relevance for evaluation context: ${evaluationContext}`);
    }
    return val;
  }

  /**
   * Classifies confidence score into qualitative categories.
   */
  public static classifyConfidence(confidence: number): ConfidenceClassification {
    if (confidence <= 0) return 'INSUFFICIENT_DATA';
    if (confidence >= CONFIDENCE_HIGH_THRESHOLD) return 'HIGH';
    if (confidence >= CONFIDENCE_MODERATE_THRESHOLD) return 'MODERATE';
    return 'LOW';
  }

  /**
   * Builds the canonical INSUFFICIENT_DATA result.
   * Used when no evidence exists or all evidence has zero weight.
   */
  private static buildInsufficientDataResult(
    evaluationTemporalContext: TemporalState
  ): ConfidenceResult {
    return {
      confidence: 0,
      classification: 'INSUFFICIENT_DATA',
      totalEvidenceVolume: 0,
      uniqueSourceCount: 0,
      consistency: 0,
      temporalRelevance: 0,
      evaluationTemporalContext,
      algorithmVersion: PHASE_5D_ALGORITHM_VERSION,
    };
  }
}
