/**
 * ═══════════════════════════════════════════════════════════════════════
 * Phase 5D — Temporal Decay Engine
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Server-authoritative, deterministic mathematical service calculating
 * exponential half-life decay over time.
 *
 * This engine is entirely independent of:
 * - Final safety scoring (Phase 5E+)
 * - Spatial aggregation
 * - Route/cell intelligence
 * - Phase 4 night safety penalties
 *
 * It consumes only timestamps and produces a bounded decayWeight.
 *
 * TIMESTAMP SEMANTICS:
 * The "age" computed by this engine measures the elapsed time between
 * evidence PERSISTENCE (Incident.createdAt — Mongoose document-creation
 * time) and the server EVALUATION time (Date.now() at computation).
 *
 * The current repository has NO client-supplied observation timestamp.
 * Incident.createdAt is the best available server-controlled proxy.
 * This is NOT event-occurrence time; it is persistence time.
 *
 * FORMULA:
 *   decayWeight(age) = exp(-ln(2) * (age / halfLife))
 *
 * INVARIANTS:
 *   decay(0) == 1.0
 *   decay(halfLife) == 0.5
 *   decay(2 * halfLife) == 0.25
 *   Monotonically decreasing
 *   Output ∈ [0, 1]
 *   No NaN, no Infinity
 *
 * ALGORITHM VERSION: 5D.1
 * ═══════════════════════════════════════════════════════════════════════
 */

import {
  TemporalDecayResult,
  FreshnessClassification,
} from './contracts/temporal-decay.contract';

import {
  DECAY_HALF_LIFE_MS,
  DECAY_MIN_WEIGHT_THRESHOLD,
  CLOCK_SKEW_TOLERANCE_MS,
  FRESHNESS_VERY_FRESH_THRESHOLD,
  FRESHNESS_FRESH_THRESHOLD,
  FRESHNESS_AGING_THRESHOLD,
  PHASE_5D_ALGORITHM_VERSION,
} from './phase5d.config';

/**
 * Error thrown when evidence timestamp is in the future beyond
 * the configured clock-skew tolerance.
 */
export class FutureSkewRejectedError extends Error {
  public readonly ageMs: number;
  public readonly toleranceMs: number;

  constructor(ageMs: number, toleranceMs: number) {
    super(
      `FUTURE_SKEW_REJECTED: Evidence age ${ageMs}ms is beyond clock-skew tolerance of -${toleranceMs}ms`
    );
    this.name = 'FutureSkewRejectedError';
    this.ageMs = ageMs;
    this.toleranceMs = toleranceMs;
  }
}

/**
 * Error thrown when an invalid timestamp is provided.
 */
export class InvalidNumericInputError extends Error {
  constructor(message: string) {
    super(`INVALID_NUMERIC_INPUT: ${message}`);
    this.name = 'InvalidNumericInputError';
  }
}

export class InvalidTimestampError extends Error {
  constructor(message: string) {
    super(`INVALID_TIMESTAMP: ${message}`);
    this.name = 'InvalidTimestampError';
  }
}

// Pre-computed constant: ln(2) ≈ 0.6931471805599453
const LN2 = Math.LN2;

export class TemporalDecayEngine {
  /**
   * Calculates the temporal decay weight for a single piece of evidence.
   *
   * @param evidencePersistenceTimestampMs - The Incident.createdAt timestamp
   *   in milliseconds since Unix epoch. This is the Mongoose document-creation
   *   time, NOT an event-occurrence time.
   * @param evaluationTimestampMs - The server time at which decay is being
   *   calculated. Defaults to Date.now(). Injectable for deterministic testing.
   *
   * @returns TemporalDecayResult with bounded decayWeight ∈ [0, 1].
   * @throws InvalidTimestampError if timestamps are NaN or non-finite.
   * @throws FutureSkewRejectedError if evidence is from the future beyond tolerance.
   */
  public static calculateDecay(
    evidencePersistenceTimestampMs: number,
    evaluationTimestampMs: number = Date.now()
  ): TemporalDecayResult {
    // ── Input Validation ──────────────────────────────────────────────
    if (!Number.isFinite(evidencePersistenceTimestampMs)) {
      throw new InvalidTimestampError(
        `evidencePersistenceTimestampMs is not a finite number: ${evidencePersistenceTimestampMs}`
      );
    }

    if (!Number.isFinite(evaluationTimestampMs)) {
      throw new InvalidTimestampError(
        `evaluationTimestampMs is not a finite number: ${evaluationTimestampMs}`
      );
    }

    // ── Age Calculation ───────────────────────────────────────────────
    const ageMs = evaluationTimestampMs - evidencePersistenceTimestampMs;

    // ── Future Timestamp Handling ─────────────────────────────────────
    if (ageMs < 0) {
      if (ageMs >= -CLOCK_SKEW_TOLERANCE_MS) {
        // Within tolerance: treat as brand-new evidence (age = 0)
        return {
          decayWeight: 1.0,
          ageMs: 0,
          freshness: 'VERY_FRESH',
          isFutureSkewRejected: false,
          algorithmVersion: PHASE_5D_ALGORITHM_VERSION,
        };
      } else {
        // Beyond tolerance: reject
        throw new FutureSkewRejectedError(ageMs, CLOCK_SKEW_TOLERANCE_MS);
      }
    }

    // ── Decay Calculation ─────────────────────────────────────────────
    // decayWeight = exp(-ln(2) * (age / halfLife))
    // This is mathematically equivalent to: 2^(-age/halfLife)
    const exponent = -LN2 * (ageMs / DECAY_HALF_LIFE_MS);
    let decayWeight = Math.exp(exponent);

    // ── Numerical Stability ───────────────────────────────────────────
    // For extremely large ages, Math.exp() may return subnormal numbers
    // or 0. Explicitly floor below threshold to prevent accumulation.
    if (decayWeight < DECAY_MIN_WEIGHT_THRESHOLD) {
      decayWeight = 0.0;
    }

    // Ensure bounds [0, 1] — should be mathematically guaranteed but
    // protect against floating-point edge cases.
    decayWeight = Math.max(0, Math.min(1, decayWeight));

    // ── Freshness Classification ──────────────────────────────────────
    const freshness = TemporalDecayEngine.classifyFreshness(decayWeight);

    return {
      decayWeight,
      ageMs,
      freshness,
      isFutureSkewRejected: false,
      algorithmVersion: PHASE_5D_ALGORITHM_VERSION,
    };
  }

  /**
   * Calculates the effective evidence weight by combining Phase 5C
   * trust score with temporal decay.
   *
   * effectiveEvidenceWeight = trustScore × decayWeight
   *
   * This is a NEW Phase 5D-derived quantity. Phase 5C does not provide it.
   *
   * @param trustScore - The Phase 5C trust score (Incident.confidenceScore).
   *   Must be ∈ [0, 1].
   * @param decayWeight - The temporal decay weight from calculateDecay().
   *   Must be ∈ [0, 1].
   * @returns Effective evidence weight ∈ [0, 1].
   */
  public static calculateEffectiveWeight(
    trustScore: number,
    decayWeight: number
  ): number {
    if (!Number.isFinite(trustScore) || trustScore < 0 || trustScore > 1) {
      throw new InvalidNumericInputError(`trustScore must be in [0, 1]. Got: ${trustScore}`);
    }
    if (!Number.isFinite(decayWeight) || decayWeight < 0 || decayWeight > 1) {
      throw new InvalidNumericInputError(`decayWeight must be in [0, 1]. Got: ${decayWeight}`);
    }

    return trustScore * decayWeight;
  }

  /**
   * Derives freshness classification from decay weight.
   * Thresholds are sourced from centralized Phase 5D configuration.
   */
  public static classifyFreshness(decayWeight: number): FreshnessClassification {
    if (decayWeight <= 0) return 'EXPIRED';
    if (decayWeight >= FRESHNESS_VERY_FRESH_THRESHOLD) return 'VERY_FRESH';
    if (decayWeight >= FRESHNESS_FRESH_THRESHOLD) return 'FRESH';
    if (decayWeight >= FRESHNESS_AGING_THRESHOLD) return 'AGING';
    return 'STALE';
  }
}
