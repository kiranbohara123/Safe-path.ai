# Phase 5D: Confidence Engine Architecture

## 1. Architecture and Responsibilities
The `ConfidenceEngine` quantifies the strength of substantiation for a given set of evidence. It determines *how much* we can trust the intelligence, not whether the location is safe or dangerous. It consumes the `effectiveEvidenceWeight` and temporal/spatial context, yielding a bounded `ConfidenceResult`.

## 2. Confidence Definition
Confidence represents the degree of substantiation of intelligence derived from evidence volume, freshness, source diversity, and temporal relevance. 
- High Confidence + Low Safety is a valid state.
- Low Confidence + High Safety is a valid state.
Confidence is strictly NOT a proxy for safety.

## 3. Confidence Formula
We use a saturating Michaelis-Menten (Hill equation) model to bound confidence between 0 and 1, ensuring diminishing returns for high evidence volumes and preventing runaway confidence from repeated spam.

**Equations:**
1. `E_total = sum(effectiveEvidenceWeight_i)` for all independent sources `i`.
2. `E_net = abs(sum(effectiveEvidenceWeight_safe) - sum(effectiveEvidenceWeight_danger))` (Quantifying Consistency/Conflict)
3. `Consistency = E_net / max(E_total, 1)`
4. `Confidence = (E_total / (E_total + H)) * Consistency * TemporalRelevance`

## 4. Parameter Semantics and Normalized Inputs
- **E_total**: Total effective evidence volume `[0, ∞)`.
- **H**: Half-saturation constant `(>0)`. Represents the effective evidence volume required to reach 50% base confidence (before consistency/temporal relevance penalties).
- **Consistency**: `[0, 1]`. High conflict (e.g., equal safe/danger reports) yields `Consistency ≈ 0`. Uniform reports yield `Consistency = 1`.
- **TemporalRelevance**: `[0, 1]`. Derived from Phase 4 context (e.g., evidence reported during DAY evaluated during NIGHT may have reduced relevance).

## 5. Domain and Codomain
- **Domain**: `E_total ∈ [0, ∞)`
- **Codomain**: `Confidence ∈ [0, 1)`

## 6. Monotonicity and Saturation
- **Monotonicity**: Monotonically increasing with respect to `E_total` (assuming `Consistency` remains stable). Independent corroboration strictly increases confidence.
- **Saturation**: As `E_total → ∞`, the term `E_total / (E_total + H) → 1`. Confidence cannot exceed 1.

## 7. Missing-Input and Conflict Behavior
- **Missing Data**: If `E_total = 0` (no evidence), `Confidence = 0.0`. Handled explicitly as `INSUFFICIENT_DATA`. It does not default to "average" or "neutral".
- **Conflict Behavior**: If conflicting evidence is perfectly balanced (`E_safe == E_danger`), `E_net = 0` and `Consistency = 0`, yielding `Confidence = 0.0`. This correctly communicates that we cannot substantiate a clear intelligence signal due to conflict.

## 8. Phase 4 Integration and Independence
- Phase 4 is authoritative for current solar/temporal state (`DAY`, `NIGHT`, `TRANSITION`).
- Phase 5D reads Phase 4 state to calculate `TemporalRelevance` but does not duplicate day/night boundaries or apply hardcoded safety penalties.
- `Confidence` is passed to consumers downstream (Phase 5F) and is never derived from the final safety score.
