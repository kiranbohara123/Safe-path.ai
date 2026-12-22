/**
 * ═══════════════════════════════════════════════════════════════════════
 * Phase 5D — Temporal Decay Engine Tests
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Deterministic test suite verifying:
 * - Exact mathematical invariants (half-life points)
 * - Monotonicity across the decay curve
 * - Output bounds [0, 1]
 * - Numerical stability (extreme ages, edge cases)
 * - Future timestamp protection
 * - Invalid input rejection
 * - Freshness classification boundaries
 * - Effective weight calculation
 * - Configuration startup validation
 * - Anti-mock scan (no Math.random)
 * - Phase leakage scan (no Phase 5C/4 mutation)
 * ═══════════════════════════════════════════════════════════════════════
 */

import {
  TemporalDecayEngine,
  FutureSkewRejectedError,
  InvalidTimestampError,
  InvalidNumericInputError,
} from '../temporal-decay.engine';

import {
  DECAY_HALF_LIFE_MS,
  DECAY_MIN_WEIGHT_THRESHOLD,
  CLOCK_SKEW_TOLERANCE_MS,
  FRESHNESS_VERY_FRESH_THRESHOLD,
  FRESHNESS_FRESH_THRESHOLD,
  FRESHNESS_AGING_THRESHOLD,
  PHASE_5D_ALGORITHM_VERSION,
} from '../phase5d.config';

// ─────────────────────────────────────────────────────────────────────
// Reference Vectors — Pre-computed from the formula
// ─────────────────────────────────────────────────────────────────────
// decayWeight = exp(-ln(2) * (age / halfLife))
// With halfLife = 900000 ms (15 minutes):
//   age = 0         → exp(0) = 1.0
//   age = 900000    → exp(-ln(2)) = 0.5
//   age = 1800000   → exp(-2*ln(2)) = 0.25
//   age = 2700000   → exp(-3*ln(2)) = 0.125
//   age = 3600000   → exp(-4*ln(2)) = 0.0625

const BASE_TIME = 1_000_000_000_000; // Fixed evaluation time for deterministic tests

describe('TemporalDecayEngine', () => {
  // ═══════════════════════════════════════════════════════════════════
  // 1. EXACT MATHEMATICAL INVARIANTS
  // ═══════════════════════════════════════════════════════════════════

  describe('Mathematical Invariants — Reference Vectors', () => {
    it('decay(age = 0) == 1.0', () => {
      const result = TemporalDecayEngine.calculateDecay(BASE_TIME, BASE_TIME);
      expect(result.decayWeight).toBe(1.0);
    });

    it('decay(age = halfLife) == 0.5', () => {
      const evidenceTime = BASE_TIME - DECAY_HALF_LIFE_MS;
      const result = TemporalDecayEngine.calculateDecay(evidenceTime, BASE_TIME);
      expect(result.decayWeight).toBeCloseTo(0.5, 10);
    });

    it('decay(age = 2 * halfLife) == 0.25', () => {
      const evidenceTime = BASE_TIME - 2 * DECAY_HALF_LIFE_MS;
      const result = TemporalDecayEngine.calculateDecay(evidenceTime, BASE_TIME);
      expect(result.decayWeight).toBeCloseTo(0.25, 10);
    });

    it('decay(age = 3 * halfLife) == 0.125', () => {
      const evidenceTime = BASE_TIME - 3 * DECAY_HALF_LIFE_MS;
      const result = TemporalDecayEngine.calculateDecay(evidenceTime, BASE_TIME);
      expect(result.decayWeight).toBeCloseTo(0.125, 10);
    });

    it('decay(age = 4 * halfLife) == 0.0625', () => {
      const evidenceTime = BASE_TIME - 4 * DECAY_HALF_LIFE_MS;
      const result = TemporalDecayEngine.calculateDecay(evidenceTime, BASE_TIME);
      expect(result.decayWeight).toBeCloseTo(0.0625, 10);
    });

    it('ageMs is correctly calculated as evaluation - persistence', () => {
      const ageOffset = 600_000; // 10 minutes
      const evidenceTime = BASE_TIME - ageOffset;
      const result = TemporalDecayEngine.calculateDecay(evidenceTime, BASE_TIME);
      expect(result.ageMs).toBe(ageOffset);
    });

    it('algorithm version is set correctly', () => {
      const result = TemporalDecayEngine.calculateDecay(BASE_TIME, BASE_TIME);
      expect(result.algorithmVersion).toBe(PHASE_5D_ALGORITHM_VERSION);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 2. MONOTONICITY
  // ═══════════════════════════════════════════════════════════════════

  describe('Monotonicity', () => {
    it('decay(t1) >= decay(t2) for all t1 < t2 (property test)', () => {
      // Test 100 sequential age points
      const ages = Array.from({ length: 100 }, (_, i) => i * (DECAY_HALF_LIFE_MS / 10));
      let previousWeight = Infinity;

      for (const age of ages) {
        const evidenceTime = BASE_TIME - age;
        const result = TemporalDecayEngine.calculateDecay(evidenceTime, BASE_TIME);
        expect(result.decayWeight).toBeLessThanOrEqual(previousWeight);
        previousWeight = result.decayWeight;
      }
    });

    it('strictly decreasing for non-zero weights', () => {
      const ages = [0, 1000, 10_000, 100_000, 500_000, 900_000];
      let previousWeight = Infinity;

      for (const age of ages) {
        const evidenceTime = BASE_TIME - age;
        const result = TemporalDecayEngine.calculateDecay(evidenceTime, BASE_TIME);
        if (result.decayWeight > 0) {
          expect(result.decayWeight).toBeLessThan(previousWeight);
        }
        previousWeight = result.decayWeight;
      }
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 3. OUTPUT BOUNDS
  // ═══════════════════════════════════════════════════════════════════

  describe('Output Bounds [0, 1]', () => {
    it('never exceeds 1.0', () => {
      const result = TemporalDecayEngine.calculateDecay(BASE_TIME, BASE_TIME);
      expect(result.decayWeight).toBeLessThanOrEqual(1.0);
    });

    it('never goes below 0.0', () => {
      // Very old evidence
      const evidenceTime = BASE_TIME - 100 * DECAY_HALF_LIFE_MS;
      const result = TemporalDecayEngine.calculateDecay(evidenceTime, BASE_TIME);
      expect(result.decayWeight).toBeGreaterThanOrEqual(0.0);
    });

    it('bounds hold across 1000 random ages', () => {
      // Deterministic "random" via linear congruential generator
      let seed = 42;
      for (let i = 0; i < 1000; i++) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        const age = (seed % (50 * DECAY_HALF_LIFE_MS)); // 0 to 50 half-lives
        const evidenceTime = BASE_TIME - age;
        const result = TemporalDecayEngine.calculateDecay(evidenceTime, BASE_TIME);
        expect(result.decayWeight).toBeGreaterThanOrEqual(0.0);
        expect(result.decayWeight).toBeLessThanOrEqual(1.0);
        expect(Number.isFinite(result.decayWeight)).toBe(true);
      }
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 4. NUMERICAL STABILITY — EXTREME VALUES
  // ═══════════════════════════════════════════════════════════════════

  describe('Numerical Stability', () => {
    it('extremely large age evaluates to 0.0 (no Infinity/NaN)', () => {
      // 1 year old evidence
      const evidenceTime = BASE_TIME - 365 * 24 * 60 * 60 * 1000;
      const result = TemporalDecayEngine.calculateDecay(evidenceTime, BASE_TIME);
      expect(result.decayWeight).toBe(0.0);
      expect(Number.isFinite(result.decayWeight)).toBe(true);
      expect(result.freshness).toBe('EXPIRED');
    });

    it('age exactly at MIN_WEIGHT_THRESHOLD boundary', () => {
      // Find age where decayWeight = MIN_WEIGHT_THRESHOLD
      // exp(-ln(2) * age/halfLife) = threshold
      // age = -halfLife * ln(threshold) / ln(2)
      const thresholdAge = -DECAY_HALF_LIFE_MS * Math.log(DECAY_MIN_WEIGHT_THRESHOLD) / Math.LN2;
      
      // Just below threshold
      const evidenceJustOlder = BASE_TIME - (thresholdAge + 1);
      const resultOlder = TemporalDecayEngine.calculateDecay(evidenceJustOlder, BASE_TIME);
      expect(resultOlder.decayWeight).toBe(0.0);

      // Just above threshold
      const evidenceJustNewer = BASE_TIME - (thresholdAge - 1000);
      const resultNewer = TemporalDecayEngine.calculateDecay(evidenceJustNewer, BASE_TIME);
      expect(resultNewer.decayWeight).toBeGreaterThan(0.0);
    });

    it('handles Number.MAX_SAFE_INTEGER age without error', () => {
      const evidenceTime = BASE_TIME - Number.MAX_SAFE_INTEGER;
      // This should NOT throw — just return 0.0
      const result = TemporalDecayEngine.calculateDecay(evidenceTime, BASE_TIME);
      expect(result.decayWeight).toBe(0.0);
      expect(Number.isFinite(result.decayWeight)).toBe(true);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 5. FUTURE TIMESTAMP PROTECTION
  // ═══════════════════════════════════════════════════════════════════

  describe('Future Timestamp Protection', () => {
    it('negative age within skew tolerance evaluates to decayWeight = 1.0, ageMs = 0', () => {
      // Evidence 1 second in the "future"
      const evidenceTime = BASE_TIME + 1000;
      const result = TemporalDecayEngine.calculateDecay(evidenceTime, BASE_TIME);
      expect(result.decayWeight).toBe(1.0);
      expect(result.ageMs).toBe(0);
      expect(result.isFutureSkewRejected).toBe(false);
      expect(result.freshness).toBe('VERY_FRESH');
    });

    it('negative age exactly at skew tolerance boundary evaluates to 1.0', () => {
      const evidenceTime = BASE_TIME + CLOCK_SKEW_TOLERANCE_MS;
      const result = TemporalDecayEngine.calculateDecay(evidenceTime, BASE_TIME);
      expect(result.decayWeight).toBe(1.0);
      expect(result.ageMs).toBe(0);
      expect(result.isFutureSkewRejected).toBe(false);
    });

    it('negative age beyond skew tolerance throws FutureSkewRejectedError', () => {
      const evidenceTime = BASE_TIME + CLOCK_SKEW_TOLERANCE_MS + 1;
      expect(() => {
        TemporalDecayEngine.calculateDecay(evidenceTime, BASE_TIME);
      }).toThrow(FutureSkewRejectedError);
    });

    it('FutureSkewRejectedError contains correct details', () => {
      const evidenceTime = BASE_TIME + 10_000;
      try {
        TemporalDecayEngine.calculateDecay(evidenceTime, BASE_TIME);
        fail('Should have thrown');
      } catch (e) {
        expect(e).toBeInstanceOf(FutureSkewRejectedError);
        expect((e as FutureSkewRejectedError).ageMs).toBe(-10_000);
        expect((e as FutureSkewRejectedError).toleranceMs).toBe(CLOCK_SKEW_TOLERANCE_MS);
      }
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 6. INVALID INPUT REJECTION
  // ═══════════════════════════════════════════════════════════════════

  describe('Invalid Input Rejection', () => {
    it('throws InvalidTimestampError for NaN evidence timestamp', () => {
      expect(() => {
        TemporalDecayEngine.calculateDecay(NaN, BASE_TIME);
      }).toThrow(InvalidTimestampError);
    });

    it('throws InvalidTimestampError for Infinity evidence timestamp', () => {
      expect(() => {
        TemporalDecayEngine.calculateDecay(Infinity, BASE_TIME);
      }).toThrow(InvalidTimestampError);
    });

    it('throws InvalidTimestampError for -Infinity evidence timestamp', () => {
      expect(() => {
        TemporalDecayEngine.calculateDecay(-Infinity, BASE_TIME);
      }).toThrow(InvalidTimestampError);
    });

    it('throws InvalidTimestampError for NaN evaluation timestamp', () => {
      expect(() => {
        TemporalDecayEngine.calculateDecay(BASE_TIME, NaN);
      }).toThrow(InvalidTimestampError);
    });

    it('throws InvalidTimestampError for Infinity evaluation timestamp', () => {
      expect(() => {
        TemporalDecayEngine.calculateDecay(BASE_TIME, Infinity);
      }).toThrow(InvalidTimestampError);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 7. FRESHNESS CLASSIFICATION
  // ═══════════════════════════════════════════════════════════════════

  describe('Freshness Classification', () => {
    it('classifies VERY_FRESH correctly (decayWeight >= 0.8)', () => {
      expect(TemporalDecayEngine.classifyFreshness(1.0)).toBe('VERY_FRESH');
      expect(TemporalDecayEngine.classifyFreshness(0.9)).toBe('VERY_FRESH');
      expect(TemporalDecayEngine.classifyFreshness(0.8)).toBe('VERY_FRESH');
    });

    it('classifies FRESH correctly (0.5 <= decayWeight < 0.8)', () => {
      expect(TemporalDecayEngine.classifyFreshness(0.79)).toBe('FRESH');
      expect(TemporalDecayEngine.classifyFreshness(0.6)).toBe('FRESH');
      expect(TemporalDecayEngine.classifyFreshness(0.5)).toBe('FRESH');
    });

    it('classifies AGING correctly (0.2 <= decayWeight < 0.5)', () => {
      expect(TemporalDecayEngine.classifyFreshness(0.49)).toBe('AGING');
      expect(TemporalDecayEngine.classifyFreshness(0.3)).toBe('AGING');
      expect(TemporalDecayEngine.classifyFreshness(0.2)).toBe('AGING');
    });

    it('classifies STALE correctly (0 < decayWeight < 0.2)', () => {
      expect(TemporalDecayEngine.classifyFreshness(0.19)).toBe('STALE');
      expect(TemporalDecayEngine.classifyFreshness(0.1)).toBe('STALE');
      expect(TemporalDecayEngine.classifyFreshness(0.01)).toBe('STALE');
    });

    it('classifies EXPIRED correctly (decayWeight == 0)', () => {
      expect(TemporalDecayEngine.classifyFreshness(0)).toBe('EXPIRED');
    });

    it('freshness from calculateDecay matches classifyFreshness', () => {
      // At age = 0 → decayWeight = 1.0 → VERY_FRESH
      const r1 = TemporalDecayEngine.calculateDecay(BASE_TIME, BASE_TIME);
      expect(r1.freshness).toBe('VERY_FRESH');

      // At age = halfLife → decayWeight = 0.5 → FRESH
      const r2 = TemporalDecayEngine.calculateDecay(BASE_TIME - DECAY_HALF_LIFE_MS, BASE_TIME);
      expect(r2.freshness).toBe('FRESH');

      // At age = 2 * halfLife → decayWeight = 0.25 → AGING
      const r3 = TemporalDecayEngine.calculateDecay(BASE_TIME - 2 * DECAY_HALF_LIFE_MS, BASE_TIME);
      expect(r3.freshness).toBe('AGING');
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 8. EFFECTIVE WEIGHT CALCULATION
  // ═══════════════════════════════════════════════════════════════════

  describe('calculateEffectiveWeight', () => {
    it('trustScore * decayWeight = effective weight', () => {
      expect(TemporalDecayEngine.calculateEffectiveWeight(0.5, 1.0)).toBe(0.5);
      expect(TemporalDecayEngine.calculateEffectiveWeight(1.0, 0.5)).toBe(0.5);
      expect(TemporalDecayEngine.calculateEffectiveWeight(0.7, 0.25)).toBeCloseTo(0.175, 10);
      expect(TemporalDecayEngine.calculateEffectiveWeight(0.0, 1.0)).toBe(0.0);
      expect(TemporalDecayEngine.calculateEffectiveWeight(1.0, 0.0)).toBe(0.0);
    });

    it('output is always in [0, 1]', () => {
      expect(TemporalDecayEngine.calculateEffectiveWeight(1.0, 1.0)).toBe(1.0);
      expect(TemporalDecayEngine.calculateEffectiveWeight(0.0, 0.0)).toBe(0.0);
    });

    it('throws for trustScore out of bounds', () => {
      expect(() => TemporalDecayEngine.calculateEffectiveWeight(-0.1, 0.5)).toThrow(InvalidNumericInputError);
      expect(() => TemporalDecayEngine.calculateEffectiveWeight(1.1, 0.5)).toThrow(InvalidNumericInputError);
      expect(() => TemporalDecayEngine.calculateEffectiveWeight(NaN, 0.5)).toThrow(InvalidNumericInputError);
      expect(() => TemporalDecayEngine.calculateEffectiveWeight(Infinity, 0.5)).toThrow(InvalidNumericInputError);
      expect(() => TemporalDecayEngine.calculateEffectiveWeight(-Infinity, 0.5)).toThrow(InvalidNumericInputError);
    });

    it('throws for decayWeight out of bounds', () => {
      expect(() => TemporalDecayEngine.calculateEffectiveWeight(0.5, -0.1)).toThrow(InvalidNumericInputError);
      expect(() => TemporalDecayEngine.calculateEffectiveWeight(0.5, 1.1)).toThrow(InvalidNumericInputError);
      expect(() => TemporalDecayEngine.calculateEffectiveWeight(0.5, NaN)).toThrow(InvalidNumericInputError);
      expect(() => TemporalDecayEngine.calculateEffectiveWeight(0.5, Infinity)).toThrow(InvalidNumericInputError);
      expect(() => TemporalDecayEngine.calculateEffectiveWeight(0.5, -Infinity)).toThrow(InvalidNumericInputError);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 9. ANTI-MOCK SCAN
  // ═══════════════════════════════════════════════════════════════════

  describe('Anti-Mock Scan', () => {
    it('no Math.random calls in source', () => {
      // The engine source should never use Math.random
      const fs = require('fs');
      const path = require('path');
      const engineSource = fs.readFileSync(
        path.resolve(__dirname, '../temporal-decay.engine.ts'),
        'utf-8'
      );
      expect(engineSource).not.toContain('Math.random');
    });

    it('no hardcoded mock values in source', () => {
      const fs = require('fs');
      const path = require('path');
      const engineSource = fs.readFileSync(
        path.resolve(__dirname, '../temporal-decay.engine.ts'),
        'utf-8'
      );
      // Should not contain fake/mock patterns
      expect(engineSource).not.toContain('= 0.42');
      expect(engineSource).not.toContain('mockDecay');
      expect(engineSource).not.toContain('fakeDecay');
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 10. PHASE LEAKAGE SCAN
  // ═══════════════════════════════════════════════════════════════════

  describe('Phase Leakage Scan', () => {
    it('does not import or reference Phase 5C TrustEngine', () => {
      const fs = require('fs');
      const path = require('path');
      const engineSource = fs.readFileSync(
        path.resolve(__dirname, '../temporal-decay.engine.ts'),
        'utf-8'
      );
      expect(engineSource).not.toContain('trust.engine');
      expect(engineSource).not.toContain('TrustEngine');
    });

    it('does not import or reference Phase 4 NightSafetyService', () => {
      const fs = require('fs');
      const path = require('path');
      const engineSource = fs.readFileSync(
        path.resolve(__dirname, '../temporal-decay.engine.ts'),
        'utf-8'
      );
      expect(engineSource).not.toContain('night-safety');
      expect(engineSource).not.toContain('NightSafetyService');
      expect(engineSource).not.toContain('getSolarElevation');
    });

    it('does not import or reference SafetyCell model', () => {
      const fs = require('fs');
      const path = require('path');
      const engineSource = fs.readFileSync(
        path.resolve(__dirname, '../temporal-decay.engine.ts'),
        'utf-8'
      );
      expect(engineSource).not.toContain('safety-cell.model');
      expect(engineSource).not.toContain('SafetyCell');
    });
  });
});
