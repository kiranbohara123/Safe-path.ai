# Phase 5D: Verification and Test Matrix

## 1. Temporal Decay Test Matrix
- [ ] `decay(age = 0) == 1.0`
- [ ] `decay(age = halfLife) == 0.5`
- [ ] `decay(age = 2*halfLife) == 0.25`
- [ ] `decay(age = 3*halfLife) == 0.125`
- [ ] Monotonicity: `decay(t1) >= decay(t2)` for all `t1 < t2`
- [ ] Bounds: Output is strictly `[0, 1]`
- [ ] Extremely large age evaluates safely to `0.0` (no Infinity/NaN)
- [ ] Negative age (within skew tolerance) evaluates to `1.0`
- [ ] Negative age (beyond skew tolerance) throws explicit `FUTURE_SKEW_REJECTED` error
- [ ] Null/Malformed timestamp throws validation error
- [ ] Configuration startup validation (e.g. `halfLife <= 0` throws initialization error)
- [ ] Exact freshness boundaries map to `VERY_FRESH`, `FRESH`, `AGING`, `STALE`.

## 2. Confidence Engine Test Matrix
- [ ] Zero evidence yields `Confidence = 0.0` (mapped to `INSUFFICIENT_DATA`)
- [ ] One trusted source yields expected baseline confidence (e.g., `1 / (1 + H)`)
- [ ] Multiple independent sources appropriately saturate toward `1.0`
- [ ] Repeated same-source evidence does not artificially inflate `E_total`
- [ ] Stale evidence yields proportionally lower confidence than fresh evidence
- [ ] Exact conflicting evidence (`E_safe == E_danger`) yields `Consistency = 0`, thus `Confidence = 0`
- [ ] Output strictly bounded `[0, 1)`
- [ ] Valid inputs never yield `NaN`, `Infinity`, or negative confidence
- [ ] Security: Client cannot inject, override, or manipulate confidence parameters
- [ ] Phase 4 Context: `TemporalRelevance` penalty applied accurately when temporal contexts mismatch.

## 3. Privacy, Security, and Phase Leakage
- [ ] `ConfidenceResult` dto exposed to downstream avoids PII, reporter IDs, and private trace data.
- [ ] No `Math.random` or non-deterministic behavior inside core engine.
- [ ] No duplicate temporal logic or night penalties introduced.
- [ ] Phase 5C immutability verified (Trust Engine logic untouched).
- [ ] Phase 4 immutability verified (Night Safety Service untouched).
