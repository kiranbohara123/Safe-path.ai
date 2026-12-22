/**
 * ═══════════════════════════════════════════════════════════════════════
 * Phase 5D — Centralized Configuration
 * ═══════════════════════════════════════════════════════════════════════
 *
 * All Phase 5D parameters are defined and validated here at startup.
 * No magic numbers exist outside this file.
 *
 * Configuration is server-authoritative and immutable after validation.
 * Clients cannot inject, override, or manipulate any parameter.
 *
 * ALGORITHM VERSION: 5D.1
 * ═══════════════════════════════════════════════════════════════════════
 */

export const PHASE_5D_ALGORITHM_VERSION = '5D.1';

// ─────────────────────────────────────────────────────────────────────
// Temporal Decay Configuration
// ─────────────────────────────────────────────────────────────────────

/**
 * Half-life in milliseconds.
 *
 * The period after which evidence retains exactly 50% of its weight.
 * 15 minutes = 900,000 ms.
 *
 * Rationale: Community safety reports are most valuable in the immediate
 * aftermath. A 15-minute half-life ensures rapid attenuation while
 * maintaining relevance for recent events.
 */
export const DECAY_HALF_LIFE_MS = 900_000; // 15 minutes

/**
 * Minimum weight threshold below which decayWeight is floored to 0.0.
 *
 * Prevents floating-point underflow accumulation in downstream summation.
 * At 0.01, evidence retains < 1% of original weight and is effectively spent.
 */
export const DECAY_MIN_WEIGHT_THRESHOLD = 0.01;

/**
 * Clock skew tolerance in milliseconds.
 *
 * If evidence appears to be from the future (negative age) but within
 * this tolerance, it is treated as age=0 (decayWeight=1.0).
 * Beyond this tolerance, evidence is rejected as FUTURE_SKEW_REJECTED.
 *
 * 5 seconds accommodates minor NTP drift and request latency.
 */
export const CLOCK_SKEW_TOLERANCE_MS = 5_000;

// ─────────────────────────────────────────────────────────────────────
// Freshness Thresholds
// ─────────────────────────────────────────────────────────────────────

/**
 * Freshness classification boundaries derived directly from the decay curve.
 *
 * VERY_FRESH:  decayWeight >= 0.8
 * FRESH:       0.8 > decayWeight >= 0.5
 * AGING:       0.5 > decayWeight >= 0.2
 * STALE:       0.2 > decayWeight > 0.0
 *
 * These are NOT safety judgments. "STALE" means diminished evidence quality,
 * not danger.
 */
export const FRESHNESS_VERY_FRESH_THRESHOLD = 0.8;
export const FRESHNESS_FRESH_THRESHOLD = 0.5;
export const FRESHNESS_AGING_THRESHOLD = 0.2;

// ─────────────────────────────────────────────────────────────────────
// Confidence Engine Configuration
// ─────────────────────────────────────────────────────────────────────

/**
 * Half-saturation constant (H) for the Michaelis-Menten confidence model.
 *
 * Represents the effective evidence volume at which base confidence
 * (before consistency and temporal relevance penalties) reaches 50%.
 *
 * With H = 2.0:
 * - 1 unit of evidence → base confidence = 1/(1+2) = 0.333
 * - 2 units of evidence → base confidence = 2/(2+2) = 0.5
 * - 4 units of evidence → base confidence = 4/(4+2) = 0.667
 * - 10 units of evidence → base confidence = 10/(10+2) = 0.833
 *
 * Rationale: Requires approximately 2 effective evidence units (e.g., two
 * independent corroborated reports at moderate freshness) to reach 50%
 * base confidence. This prevents single-source over-confidence while
 * rewarding independent corroboration.
 */
export const CONFIDENCE_HALF_SATURATION_H = 2.0;

/**
 * Temporal relevance weights by context match/mismatch.
 *
 * When evidence was collected in the same temporal context as the
 * evaluation, it receives full relevance. Cross-context evidence
 * (e.g., day-evidence evaluated at night) receives reduced relevance.
 *
 * TRANSITION is treated as partially relevant to both DAY and NIGHT.
 * UNKNOWN context yields a default partial relevance.
 *
 * Rationale: Night-time conditions differ significantly from daytime.
 * A daytime report has reduced but non-zero relevance at night because
 * the location's infrastructure (police stations, lighting) persists,
 * but situational factors (crowd density, visibility) change.
 */
export const TEMPORAL_RELEVANCE_MATRIX: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  // Evidence context → Evaluation context → relevance weight
  'DAY': {
    'DAY': 1.0,
    'TRANSITION': 0.7,
    'NIGHT': 0.4,
    'UNKNOWN': 0.6,
  },
  'TRANSITION': {
    'DAY': 0.7,
    'TRANSITION': 1.0,
    'NIGHT': 0.7,
    'UNKNOWN': 0.6,
  },
  'NIGHT': {
    'DAY': 0.4,
    'TRANSITION': 0.7,
    'NIGHT': 1.0,
    'UNKNOWN': 0.6,
  },
  'UNKNOWN': {
    'DAY': 0.6,
    'TRANSITION': 0.6,
    'NIGHT': 0.6,
    'UNKNOWN': 0.5,
  },
};

// ─────────────────────────────────────────────────────────────────────
// Startup Validation
// ─────────────────────────────────────────────────────────────────────

/**
 * Validates all Phase 5D configuration at module load time.
 * Throws immediately on invalid configuration to prevent
 * silent mathematical errors in production.
 */
function validatePhase5DConfig(): void {
  if (DECAY_HALF_LIFE_MS <= 0 || !Number.isFinite(DECAY_HALF_LIFE_MS)) {
    throw new Error(
      `PHASE_5D_CONFIG_ERROR: DECAY_HALF_LIFE_MS must be a positive finite number. Got: ${DECAY_HALF_LIFE_MS}`
    );
  }

  if (DECAY_MIN_WEIGHT_THRESHOLD < 0 || DECAY_MIN_WEIGHT_THRESHOLD >= 1 || !Number.isFinite(DECAY_MIN_WEIGHT_THRESHOLD)) {
    throw new Error(
      `PHASE_5D_CONFIG_ERROR: DECAY_MIN_WEIGHT_THRESHOLD must be in [0, 1). Got: ${DECAY_MIN_WEIGHT_THRESHOLD}`
    );
  }

  if (CLOCK_SKEW_TOLERANCE_MS < 0 || !Number.isFinite(CLOCK_SKEW_TOLERANCE_MS)) {
    throw new Error(
      `PHASE_5D_CONFIG_ERROR: CLOCK_SKEW_TOLERANCE_MS must be a non-negative finite number. Got: ${CLOCK_SKEW_TOLERANCE_MS}`
    );
  }

  if (CONFIDENCE_HALF_SATURATION_H <= 0 || !Number.isFinite(CONFIDENCE_HALF_SATURATION_H)) {
    throw new Error(
      `PHASE_5D_CONFIG_ERROR: CONFIDENCE_HALF_SATURATION_H must be a positive finite number. Got: ${CONFIDENCE_HALF_SATURATION_H}`
    );
  }

  // Validate freshness thresholds are monotonically ordered
  if (!(FRESHNESS_VERY_FRESH_THRESHOLD <= 1 &&
        FRESHNESS_VERY_FRESH_THRESHOLD > FRESHNESS_FRESH_THRESHOLD &&
        FRESHNESS_FRESH_THRESHOLD > FRESHNESS_AGING_THRESHOLD &&
        FRESHNESS_AGING_THRESHOLD > 0)) {
    throw new Error(
      `PHASE_5D_CONFIG_ERROR: Freshness thresholds must be strictly monotonically decreasing and positive. ` +
      `Got: VERY_FRESH=${FRESHNESS_VERY_FRESH_THRESHOLD}, FRESH=${FRESHNESS_FRESH_THRESHOLD}, AGING=${FRESHNESS_AGING_THRESHOLD}`
    );
  }

  // Validate temporal relevance matrix completeness and bounds
  const requiredStates = ['DAY', 'TRANSITION', 'NIGHT', 'UNKNOWN'];
  for (const evidenceCtx of requiredStates) {
    if (!TEMPORAL_RELEVANCE_MATRIX[evidenceCtx]) {
      throw new Error(`PHASE_5D_CONFIG_ERROR: Missing temporal relevance row for evidence context '${evidenceCtx}'`);
    }
    for (const evalCtx of requiredStates) {
      const val = TEMPORAL_RELEVANCE_MATRIX[evidenceCtx][evalCtx];
      if (val === undefined || val < 0 || val > 1 || !Number.isFinite(val)) {
        throw new Error(
          `PHASE_5D_CONFIG_ERROR: TEMPORAL_RELEVANCE_MATRIX[${evidenceCtx}][${evalCtx}] must be in [0, 1]. Got: ${val}`
        );
      }
    }
  }
}

// Execute validation at module load time
validatePhase5DConfig();
// Prevent mutation of both the coefficient matrix and its rows after validation.
for (const row of Object.values(TEMPORAL_RELEVANCE_MATRIX)) Object.freeze(row);
Object.freeze(TEMPORAL_RELEVANCE_MATRIX);
