/**
 * ═══════════════════════════════════════════════════════════════════════
 * Phase 5D — Confidence Engine Tests
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Deterministic test suite verifying:
 * - Zero evidence → INSUFFICIENT_DATA
 * - Single source baseline confidence
 * - Multi-source saturation behavior
 * - Source deduplication (same-source inflation prevention)
 * - Stale evidence → lower confidence than fresh evidence
 * - Consistency / conflict behavior
 * - Temporal relevance integration (Phase 4 context)
 * - Output bounds [0, 1)
 * - Numerical stability
 * - Anti-mock scan
 * - Phase leakage scan
 * ═══════════════════════════════════════════════════════════════════════
 */

import { ConfidenceEngine } from '../confidence.engine';
import type { WeightedEvidence } from '../contracts/confidence.contract';
import {
  CONFIDENCE_HALF_SATURATION_H,
  TEMPORAL_RELEVANCE_MATRIX,
  PHASE_5D_ALGORITHM_VERSION,
} from '../phase5d.config';
import { InvalidNumericInputError, InvalidTemporalContextError } from '../confidence.engine';

describe('ConfidenceEngine', () => {
  // ═══════════════════════════════════════════════════════════════════
  // 1. ZERO EVIDENCE → INSUFFICIENT_DATA
  // ═══════════════════════════════════════════════════════════════════

  describe('Zero Evidence', () => {
    it('empty array yields confidence = 0.0, INSUFFICIENT_DATA', () => {
      const result = ConfidenceEngine.calculateConfidence([], 'DAY');
      expect(result.confidence).toBe(0);
      expect(result.classification).toBe('INSUFFICIENT_DATA');
      expect(result.totalEvidenceVolume).toBe(0);
      expect(result.uniqueSourceCount).toBe(0);
      expect(result.algorithmVersion).toBe(PHASE_5D_ALGORITHM_VERSION);
    });

    it('null-like evidence (no items) yields INSUFFICIENT_DATA for valid temporal contexts, and throws for UNKNOWN', () => {
      for (const ctx of ['DAY', 'TRANSITION', 'NIGHT', 'UNKNOWN'] as const) {
        if (ctx === 'UNKNOWN') {
          expect(() => ConfidenceEngine.calculateConfidence([], ctx)).toThrow(InvalidTemporalContextError);
        } else {
          const result = ConfidenceEngine.calculateConfidence([], ctx);
          expect(result.confidence).toBe(0);
          expect(result.classification).toBe('INSUFFICIENT_DATA');
          expect(result.evaluationTemporalContext).toBe(ctx);
        }
      }
    });

    it('all zero-weight evidence yields INSUFFICIENT_DATA', () => {
      const evidence: WeightedEvidence[] = [
        { effectiveWeight: 0, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
        { effectiveWeight: 0, sourceId: 'src2', evidenceTemporalContext: 'DAY' },
      ];
      const result = ConfidenceEngine.calculateConfidence(evidence, 'DAY');
      expect(result.confidence).toBe(0);
      expect(result.classification).toBe('INSUFFICIENT_DATA');
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 2. SINGLE SOURCE BASELINE
  // ═══════════════════════════════════════════════════════════════════

  describe('Single Source Baseline', () => {
    it('one source with weight=1.0 in matching context yields expected baseline', () => {
      // E_total = 1.0
      // base = 1.0 / (1.0 + H)
      // consistency = 1.0 (all danger-indicating)
      // temporal relevance = 1.0 (DAY evidence, DAY evaluation)
      // confidence = base * 1.0 * 1.0
      const expected = 1.0 / (1.0 + CONFIDENCE_HALF_SATURATION_H);

      const evidence: WeightedEvidence[] = [
        { effectiveWeight: 1.0, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
      ];
      const result = ConfidenceEngine.calculateConfidence(evidence, 'DAY');
      expect(result.confidence).toBeCloseTo(expected, 10);
      expect(result.uniqueSourceCount).toBe(1);
      expect(result.totalEvidenceVolume).toBe(1.0);
    });

    it('one source with weight=0.5 yields proportionally lower confidence', () => {
      // E_total = 0.5
      // base = 0.5 / (0.5 + H) = 0.5 / 2.5 = 0.2
      // consistency = E_net / max(E_total, 1) = 0.5 / 1 = 0.5
      //   (denominator is max(0.5, 1) = 1 per the spec formula)
      // temporal relevance = 1.0 (DAY→DAY)
      // confidence = 0.2 * 0.5 * 1.0 = 0.1
      const baseSaturation = 0.5 / (0.5 + CONFIDENCE_HALF_SATURATION_H);
      const consistency = 0.5 / Math.max(0.5, 1); // 0.5
      const expected = baseSaturation * consistency * 1.0;

      const evidence: WeightedEvidence[] = [
        { effectiveWeight: 0.5, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
      ];
      const result = ConfidenceEngine.calculateConfidence(evidence, 'DAY');
      expect(result.confidence).toBeCloseTo(expected, 10);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 3. MULTI-SOURCE SATURATION
  // ═══════════════════════════════════════════════════════════════════

  describe('Multi-Source Saturation', () => {
    it('multiple independent sources increase confidence', () => {
      const evidence1: WeightedEvidence[] = [
        { effectiveWeight: 0.5, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
      ];
      const evidence2: WeightedEvidence[] = [
        { effectiveWeight: 0.5, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
        { effectiveWeight: 0.5, sourceId: 'src2', evidenceTemporalContext: 'DAY' },
      ];

      const r1 = ConfidenceEngine.calculateConfidence(evidence1, 'DAY');
      const r2 = ConfidenceEngine.calculateConfidence(evidence2, 'DAY');

      expect(r2.confidence).toBeGreaterThan(r1.confidence);
      expect(r2.uniqueSourceCount).toBe(2);
    });

    it('confidence saturates toward 1.0 with many sources', () => {
      const evidence: WeightedEvidence[] = Array.from({ length: 50 }, (_, i) => ({
        effectiveWeight: 1.0,
        sourceId: `src${i}`,
        evidenceTemporalContext: 'DAY' as const,
      }));

      const result = ConfidenceEngine.calculateConfidence(evidence, 'DAY');
      
      // E_total = 50, base = 50/(50+H) ≈ 0.962 (H=2)
      expect(result.confidence).toBeGreaterThan(0.9);
      expect(result.confidence).toBeLessThan(1.0);
    });

    it('confidence never reaches exactly 1.0', () => {
      const evidence: WeightedEvidence[] = Array.from({ length: 1000 }, (_, i) => ({
        effectiveWeight: 1.0,
        sourceId: `src${i}`,
        evidenceTemporalContext: 'DAY' as const,
      }));

      const result = ConfidenceEngine.calculateConfidence(evidence, 'DAY');
      expect(result.confidence).toBeLessThan(1.0);
    });

    it('at E_total = H, base confidence = 0.5', () => {
      // Need E_total exactly = H
      // With H = 2.0, we need total weight = 2.0
      const evidence: WeightedEvidence[] = [
        { effectiveWeight: 1.0, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
        { effectiveWeight: 1.0, sourceId: 'src2', evidenceTemporalContext: 'DAY' },
      ];

      const result = ConfidenceEngine.calculateConfidence(evidence, 'DAY');
      // base = 2/(2+2) = 0.5, consistency = 1.0, relevance = 1.0
      expect(result.confidence).toBeCloseTo(0.5, 10);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 4. SOURCE DEDUPLICATION
  // ═══════════════════════════════════════════════════════════════════

  describe('Source Deduplication', () => {
    it('repeated same-source evidence does NOT inflate E_total', () => {
      const singleSource: WeightedEvidence[] = [
        { effectiveWeight: 0.8, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
      ];
      const repeatedSource: WeightedEvidence[] = [
        { effectiveWeight: 0.8, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
        { effectiveWeight: 0.7, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
        { effectiveWeight: 0.6, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
      ];

      const r1 = ConfidenceEngine.calculateConfidence(singleSource, 'DAY');
      const r2 = ConfidenceEngine.calculateConfidence(repeatedSource, 'DAY');

      // Both should use max weight (0.8) from same source
      expect(r2.confidence).toBe(r1.confidence);
      expect(r2.uniqueSourceCount).toBe(1);
    });

    it('deduplicates tied weights conservatively independent of input order', () => {
      const evidence: WeightedEvidence[] = [
        { effectiveWeight: 0.8, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
        { effectiveWeight: 0.8, sourceId: 'src1', evidenceTemporalContext: 'NIGHT' },
        { effectiveWeight: 0.2, sourceId: 'src2', evidenceTemporalContext: 'DAY' },
      ];
      const first = ConfidenceEngine.calculateConfidence(evidence, 'DAY');
      const reversed = ConfidenceEngine.calculateConfidence([...evidence].reverse(), 'DAY');
      expect(first).toEqual(reversed);
      expect(first.uniqueSourceCount).toBe(2);
      expect(first.totalEvidenceVolume).toBe(1);
      expect(first.temporalRelevance).toBeCloseTo(0.52, 10);
    });

    it('deduplication takes max weight per source', () => {
      const evidence: WeightedEvidence[] = [
        { effectiveWeight: 0.3, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
        { effectiveWeight: 0.8, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
        { effectiveWeight: 0.5, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
      ];

      const result = ConfidenceEngine.calculateConfidence(evidence, 'DAY');
      // Should use 0.8 as the weight for src1
      expect(result.totalEvidenceVolume).toBe(0.8);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 5. STALE vs FRESH EVIDENCE
  // ═══════════════════════════════════════════════════════════════════

  describe('Stale vs Fresh Evidence', () => {
    it('stale evidence (low effectiveWeight) yields lower confidence than fresh', () => {
      const fresh: WeightedEvidence[] = [
        { effectiveWeight: 0.9, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
      ];
      const stale: WeightedEvidence[] = [
        { effectiveWeight: 0.1, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
      ];

      const rFresh = ConfidenceEngine.calculateConfidence(fresh, 'DAY');
      const rStale = ConfidenceEngine.calculateConfidence(stale, 'DAY');

      expect(rFresh.confidence).toBeGreaterThan(rStale.confidence);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 6. CONSISTENCY / CONFLICT (Current Model Limitation)
  // ═══════════════════════════════════════════════════════════════════

  describe('Consistency', () => {
    it('consistency is 1.0 when evidence exists (current model: all danger-indicating)', () => {
      const evidence: WeightedEvidence[] = [
        { effectiveWeight: 0.5, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
        { effectiveWeight: 0.5, sourceId: 'src2', evidenceTemporalContext: 'DAY' },
      ];

      const result = ConfidenceEngine.calculateConfidence(evidence, 'DAY');
      expect(result.consistency).toBe(1.0);
    });

    it('consistency is 0 when no evidence (INSUFFICIENT_DATA)', () => {
      const result = ConfidenceEngine.calculateConfidence([], 'DAY');
      expect(result.consistency).toBe(0);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 7. TEMPORAL RELEVANCE
  // ═══════════════════════════════════════════════════════════════════

  describe('Temporal Relevance', () => {
    it('matching temporal context yields full relevance', () => {
      const relevance = ConfidenceEngine.getTemporalRelevance('DAY', 'DAY');
      expect(relevance).toBe(1.0);
    });

    it('NIGHT evidence evaluated during DAY yields reduced relevance', () => {
      const relevance = ConfidenceEngine.getTemporalRelevance('NIGHT', 'DAY');
      expect(relevance).toBe(TEMPORAL_RELEVANCE_MATRIX['NIGHT']['DAY']);
      expect(relevance).toBeLessThan(1.0);
      expect(relevance).toBeGreaterThan(0);
    });

    it('DAY evidence evaluated during NIGHT yields reduced relevance', () => {
      const relevance = ConfidenceEngine.getTemporalRelevance('DAY', 'NIGHT');
      expect(relevance).toBe(TEMPORAL_RELEVANCE_MATRIX['DAY']['NIGHT']);
      expect(relevance).toBeLessThan(1.0);
      expect(relevance).toBeGreaterThan(0);
    });

    it('TRANSITION has partial relevance to both DAY and NIGHT', () => {
      const tDay = ConfidenceEngine.getTemporalRelevance('TRANSITION', 'DAY');
      const tNight = ConfidenceEngine.getTemporalRelevance('TRANSITION', 'NIGHT');
      const tSelf = ConfidenceEngine.getTemporalRelevance('TRANSITION', 'TRANSITION');

      expect(tSelf).toBe(1.0);
      expect(tDay).toBeGreaterThan(0);
      expect(tDay).toBeLessThan(1.0);
      expect(tNight).toBeGreaterThan(0);
      expect(tNight).toBeLessThan(1.0);
    });

    it('temporal relevance penalty reduces confidence', () => {
      const matchedEvidence: WeightedEvidence[] = [
        { effectiveWeight: 0.8, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
      ];
      const mismatchedEvidence: WeightedEvidence[] = [
        { effectiveWeight: 0.8, sourceId: 'src1', evidenceTemporalContext: 'NIGHT' },
      ];

      const rMatched = ConfidenceEngine.calculateConfidence(matchedEvidence, 'DAY');
      const rMismatched = ConfidenceEngine.calculateConfidence(mismatchedEvidence, 'DAY');

      expect(rMatched.confidence).toBeGreaterThan(rMismatched.confidence);
    });

    it('mixed temporal context evidence uses weighted average relevance', () => {
      const evidence: WeightedEvidence[] = [
        { effectiveWeight: 0.8, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
        { effectiveWeight: 0.8, sourceId: 'src2', evidenceTemporalContext: 'NIGHT' },
      ];

      const result = ConfidenceEngine.calculateConfidence(evidence, 'DAY');
      
      // Weighted average: (1.0 * 0.8 + 0.4 * 0.8) / (0.8 + 0.8) = 0.7
      const expectedRelevance = (
        TEMPORAL_RELEVANCE_MATRIX['DAY']['DAY'] * 0.8 +
        TEMPORAL_RELEVANCE_MATRIX['NIGHT']['DAY'] * 0.8
      ) / (0.8 + 0.8);

      expect(result.temporalRelevance).toBeCloseTo(expectedRelevance, 10);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 8. OUTPUT BOUNDS [0, 1)
  // ═══════════════════════════════════════════════════════════════════

  describe('Output Bounds', () => {
    it('confidence is always >= 0', () => {
      const evidence: WeightedEvidence[] = [
        { effectiveWeight: 0.001, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
      ];
      const result = ConfidenceEngine.calculateConfidence(evidence, 'DAY');
      expect(result.confidence).toBeGreaterThanOrEqual(0);
    });

    it('confidence is always < 1.0', () => {
      const evidence: WeightedEvidence[] = Array.from({ length: 10000 }, (_, i) => ({
        effectiveWeight: 1.0,
        sourceId: `src${i}`,
        evidenceTemporalContext: 'DAY' as const,
      }));
      const result = ConfidenceEngine.calculateConfidence(evidence, 'DAY');
      expect(result.confidence).toBeLessThan(1.0);
    });

    it('valid inputs never yield NaN or Infinity', () => {
      const testCases: WeightedEvidence[][] = [
        [{ effectiveWeight: 0.5, sourceId: 's1', evidenceTemporalContext: 'DAY' }],
        [{ effectiveWeight: 1.0, sourceId: 's1', evidenceTemporalContext: 'NIGHT' }],
        [{ effectiveWeight: 0.001, sourceId: 's1', evidenceTemporalContext: 'DAY' }],
      ];

      for (const tc of testCases) {
        for (const ctx of ['DAY', 'TRANSITION', 'NIGHT'] as const) {
          const result = ConfidenceEngine.calculateConfidence(tc, ctx);
          expect(Number.isFinite(result.confidence)).toBe(true);
          expect(result.confidence).not.toBeNaN();
        }
      }
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 9. INPUT VALIDATION
  // ═══════════════════════════════════════════════════════════════════

  describe('Input Validation', () => {
    it('throws InvalidNumericInputError for negative effectiveWeight', () => {
      const evidence: WeightedEvidence[] = [
        { effectiveWeight: -0.1, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
      ];
      expect(() => ConfidenceEngine.calculateConfidence(evidence, 'DAY')).toThrow(InvalidNumericInputError);
    });

    it('throws InvalidNumericInputError for effectiveWeight > 1', () => {
      const evidence: WeightedEvidence[] = [
        { effectiveWeight: 1.5, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
      ];
      expect(() => ConfidenceEngine.calculateConfidence(evidence, 'DAY')).toThrow(InvalidNumericInputError);
    });

    it('throws InvalidNumericInputError for NaN effectiveWeight', () => {
      const evidence: WeightedEvidence[] = [
        { effectiveWeight: NaN, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
      ];
      expect(() => ConfidenceEngine.calculateConfidence(evidence, 'DAY')).toThrow(InvalidNumericInputError);
    });

    it('throws InvalidNumericInputError for Infinity effectiveWeight', () => {
      const evidence: WeightedEvidence[] = [
        { effectiveWeight: Infinity, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
      ];
      expect(() => ConfidenceEngine.calculateConfidence(evidence, 'DAY')).toThrow(InvalidNumericInputError);
    });
    
    it('rejects invalid runtime evaluation context even when evidence is empty', () => {
      expect(() => ConfidenceEngine.calculateConfidence([], 'INVALID' as never))
        .toThrow(InvalidTemporalContextError);
    });

    it('rejects invalid temporal context even on discarded duplicate evidence', () => {
      const evidence: WeightedEvidence[] = [
        { effectiveWeight: 1, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
        { effectiveWeight: 0, sourceId: 'src1', evidenceTemporalContext: 'UNKNOWN' },
      ];
      expect(() => ConfidenceEngine.calculateConfidence(evidence, 'DAY'))
        .toThrow(InvalidTemporalContextError);
    });

    it('rejects empty source identifiers', () => {
      expect(() => ConfidenceEngine.calculateConfidence([
        { effectiveWeight: 1, sourceId: ' ', evidenceTemporalContext: 'DAY' },
      ], 'DAY')).toThrow(InvalidNumericInputError);
    });

    it('keeps the validated temporal relevance coefficients immutable', () => {
      expect(Object.isFrozen(TEMPORAL_RELEVANCE_MATRIX)).toBe(true);
      expect(Object.values(TEMPORAL_RELEVANCE_MATRIX).every(Object.isFrozen)).toBe(true);
    });

    it('throws InvalidTemporalContextError for UNKNOWN evaluation context', () => {
      const evidence: WeightedEvidence[] = [
        { effectiveWeight: 0.5, sourceId: 'src1', evidenceTemporalContext: 'DAY' },
      ];
      expect(() => ConfidenceEngine.calculateConfidence(evidence, 'UNKNOWN')).toThrow(InvalidTemporalContextError);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 10. CONFIDENCE CLASSIFICATION
  // ═══════════════════════════════════════════════════════════════════

  describe('Confidence Classification', () => {
    it('classifies HIGH correctly', () => {
      expect(ConfidenceEngine.classifyConfidence(0.7)).toBe('HIGH');
      expect(ConfidenceEngine.classifyConfidence(0.9)).toBe('HIGH');
    });

    it('classifies MODERATE correctly', () => {
      expect(ConfidenceEngine.classifyConfidence(0.4)).toBe('MODERATE');
      expect(ConfidenceEngine.classifyConfidence(0.69)).toBe('MODERATE');
    });

    it('classifies LOW correctly', () => {
      expect(ConfidenceEngine.classifyConfidence(0.01)).toBe('LOW');
      expect(ConfidenceEngine.classifyConfidence(0.39)).toBe('LOW');
    });

    it('classifies INSUFFICIENT_DATA correctly', () => {
      expect(ConfidenceEngine.classifyConfidence(0)).toBe('INSUFFICIENT_DATA');
      expect(ConfidenceEngine.classifyConfidence(-0)).toBe('INSUFFICIENT_DATA');
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 11. ANTI-MOCK SCAN
  // ═══════════════════════════════════════════════════════════════════

  describe('Anti-Mock Scan', () => {
    it('no Math.random calls in source', () => {
      const fs = require('fs');
      const path = require('path');
      const engineSource = fs.readFileSync(
        path.resolve(__dirname, '../confidence.engine.ts'),
        'utf-8'
      );
      expect(engineSource).not.toContain('Math.random');
    });

    it('no hardcoded mock values in source', () => {
      const fs = require('fs');
      const path = require('path');
      const engineSource = fs.readFileSync(
        path.resolve(__dirname, '../confidence.engine.ts'),
        'utf-8'
      );
      expect(engineSource).not.toContain('mockConfidence');
      expect(engineSource).not.toContain('fakeConfidence');
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 12. PHASE LEAKAGE SCAN
  // ═══════════════════════════════════════════════════════════════════

  describe('Phase Leakage Scan', () => {
    it('does not import Phase 5C TrustEngine', () => {
      const fs = require('fs');
      const path = require('path');
      const engineSource = fs.readFileSync(
        path.resolve(__dirname, '../confidence.engine.ts'),
        'utf-8'
      );
      expect(engineSource).not.toContain('trust.engine');
      expect(engineSource).not.toContain('TrustEngine');
    });

    it('does not import Phase 4 NightSafetyService', () => {
      const fs = require('fs');
      const path = require('path');
      const engineSource = fs.readFileSync(
        path.resolve(__dirname, '../confidence.engine.ts'),
        'utf-8'
      );
      expect(engineSource).not.toContain('night-safety');
      expect(engineSource).not.toContain('NightSafetyService');
    });

    it('does not directly import getSolarElevation or perform solar math', () => {
      const fs = require('fs');
      const path = require('path');
      const engineSource = fs.readFileSync(
        path.resolve(__dirname, '../confidence.engine.ts'),
        'utf-8'
      );
      expect(engineSource).not.toContain('getSolarElevation');
      expect(engineSource).not.toContain('findTemporalBoundary');
    });

    it('does not import or modify SafetyCell model', () => {
      const fs = require('fs');
      const path = require('path');
      const engineSource = fs.readFileSync(
        path.resolve(__dirname, '../confidence.engine.ts'),
        'utf-8'
      );
      expect(engineSource).not.toContain('safety-cell.model');
      expect(engineSource).not.toContain("SafetyCell");
    });

    it('does not import Incident model directly', () => {
      const fs = require('fs');
      const path = require('path');
      const engineSource = fs.readFileSync(
        path.resolve(__dirname, '../confidence.engine.ts'),
        'utf-8'
      );
      expect(engineSource).not.toContain('incident.model');
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 13. PHASE 5C IMMUTABILITY VERIFICATION
  // ═══════════════════════════════════════════════════════════════════

  describe('Phase 5C Immutability', () => {
    it('TrustEngine source has not been modified by Phase 5D', () => {
      const fs = require('fs');
      const path = require('path');
      const trustSource = fs.readFileSync(
        path.resolve(__dirname, '../../incidents/trust.engine.ts'),
        'utf-8'
      );
      // Verify the locked interface shape
      expect(trustSource).toContain('interface TrustEvaluationResult');
      expect(trustSource).toContain('isAccepted: boolean');
      expect(trustSource).toContain('trustScore: number');
      expect(trustSource).toContain('reliabilityFlags: string[]');
      // Should NOT contain Phase 5D concepts
      expect(trustSource).not.toContain('decayWeight');
      expect(trustSource).not.toContain('effectiveWeight');
      expect(trustSource).not.toContain('TemporalDecay');
      expect(trustSource).not.toContain('Confidence');
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // 14. PHASE 4 IMMUTABILITY VERIFICATION
  // ═══════════════════════════════════════════════════════════════════

  describe('Phase 4 Immutability', () => {
    it('NightSafetyService source has not been modified by Phase 5D', () => {
      const fs = require('fs');
      const path = require('path');
      const nightSource = fs.readFileSync(
        path.resolve(__dirname, '../../safety/night-safety.service.ts'),
        'utf-8'
      );
      // Should NOT contain Phase 5D concepts
      expect(nightSource).not.toContain('decayWeight');
      expect(nightSource).not.toContain('effectiveWeight');
      expect(nightSource).not.toContain('TemporalDecayEngine');
      expect(nightSource).not.toContain('ConfidenceEngine');
    });

    it('solar.utils source has not been modified by Phase 5D', () => {
      const fs = require('fs');
      const path = require('path');
      const solarSource = fs.readFileSync(
        path.resolve(__dirname, '../../safety/solar.utils.ts'),
        'utf-8'
      );
      expect(solarSource).not.toContain('decayWeight');
      expect(solarSource).not.toContain('effectiveWeight');
      expect(solarSource).not.toContain('TemporalDecayEngine');
      expect(solarSource).not.toContain('ConfidenceEngine');
    });
  });
});
