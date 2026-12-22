# Phase 5D: Temporal Decay Architecture

## 1. Architecture and Responsibilities
The `TemporalDecayEngine` is a server-authoritative module responsible for calculating the remaining influence of validated evidence as it ages. It is entirely independent of final safety scoring and solely models the temporal attenuation of evidence. It consumes authoritative `Trust` output from Phase 5C and yields a `decayWeight` multiplier.

## 2. Timestamp Provenance
- **OBSERVATION_TIMESTAMP**: The time the event allegedly occurred. Used to evaluate freshness of the reported event.
- **INGESTION_TIMESTAMP**: The time the event was successfully admitted by Phase 5C. Provides protection against impossible future dates and clock manipulation.
- **EVALUATION_TIMESTAMP**: The authoritative server clock at the time of calculation.

*Rule:* The `age` is calculated as `EVALUATION_TIMESTAMP - OBSERVATION_TIMESTAMP`.

## 3. Decay Formula
**Equation:**
`decayWeight(age) = exp(-ln(2) * (age / halfLife))`

Where:
- `age`: `EVALUATION_TIMESTAMP - OBSERVATION_TIMESTAMP` in milliseconds.
- `halfLife`: The explicit configuration parameter (e.g., 900,000 ms or 15 minutes) representing the period over which evidence loses exactly 50% of its weight.

## 4. Parameter Semantics
- **Domain**: `age ∈ [0, ∞)`
- **Codomain**: `decayWeight ∈ (0, 1]`
- **Monotonicity**: Strictly monotonically decreasing with respect to age.
- **Bounds**: Bounded at maximum `1.0` (for `age = 0`) and asymptotically approaches `0.0`. If `decayWeight < MIN_WEIGHT_THRESHOLD` (e.g., 0.01), it may be floored to 0.0 to prevent floating-point underflow accumulation.
- **Half-Life Behavior**: By mathematical definition, at `age = halfLife`, `decayWeight = 0.5`. At `age = 2 * halfLife`, `decayWeight = 0.25`.

## 5. Freshness Semantics
Freshness is a direct qualitative derivation from the mathematical decay curve.
- **VERY_FRESH**: `decayWeight >= 0.8`
- **FRESH**: `0.8 > decayWeight >= 0.5`
- **AGING**: `0.5 > decayWeight >= 0.2`
- **STALE**: `0.2 > decayWeight > 0.0`
- **INSUFFICIENT_DATA / UNKNOWN**: No evidence available, or `decayWeight == 0.0`.

*Note:* Stale does not mean dangerous; it solely means diminished evidence quality.

## 6. Numerical Stability & Future Timestamp Behavior
- **Future Timestamps**: 
  - `age < 0` represents an anomaly. 
  - If `age` is negative but within a configured `CLOCK_SKEW_TOLERANCE` (e.g., -5000 ms), it is treated as `age = 0` (`decayWeight = 1.0`).
  - If `age < -CLOCK_SKEW_TOLERANCE`, the timestamp is explicitly flagged as `FUTURE_SKEW_REJECTED` and yields `decayWeight = 0.0` or throws a validation error.
- **Invalid Timestamps**: `NaN` or unparseable timestamps yield explicit validation failures.
- **Extreme Age**: Very large `age` values that underflow standard float precision correctly resolve to `0.0`.

## 7. Effective Evidence Weighting
`effectiveEvidenceWeight = trustWeight * decayWeight`
This provides the combined evidence contribution, independent of safety determination.
