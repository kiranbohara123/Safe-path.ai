# Phase 5D: Corrected Architecture Discovery
## Repository-Verified — No Assumptions

---

## 1. TIMESTAMP PROVENANCE — FORENSICALLY VERIFIED

### A. OBSERVATION_TIMESTAMP

**The Incident model has NO explicit client-supplied observation/event timestamp.**

The `reportIncidentSchema` ([incident.schema.ts](../src/modules/incidents/incident.schema.ts)) accepts:
- `type`, `description`, `longitude`, `latitude`, `address`, `mediaUrls`

There is NO field for: `eventTime`, `observedAt`, `occurredAt`, `reportedAt`, or any client-supplied timestamp.

**Conclusion:** The current data model does **not** distinguish when an event was observed from when it was recorded. There is no separate OBSERVATION_TIMESTAMP in the repository.

### B. INGESTION_TIMESTAMP / PERSISTENCE_TIMESTAMP

| Field | File | Type | Assigned By | Client-Controlled? | Server-Controlled? | Semantic Meaning |
|---|---|---|---|---|---|---|
| `createdAt` | [incident.model.ts:38](../src/modules/incidents/incident.model.ts#L38) | `Date` | Mongoose `{ timestamps: true }` option (line 76) + explicit schema default `Date.now` (line 45) | **NO** | **YES** — set by Mongoose at document insertion time | **Document persistence timestamp** — the moment the Incident document is saved to MongoDB |
| `updatedAt` | [incident.model.ts:39](../src/modules/incidents/incident.model.ts#L39) | `Date` | Mongoose `{ timestamps: true }` option (line 76) | **NO** | **YES** — auto-updated by Mongoose on every `.save()` | **Last modification timestamp** |

**Critical finding:** `createdAt` is the **MongoDB document-creation time**, set by Mongoose's `{ timestamps: true }` plugin and the explicit `default: Date.now`. It is NOT a client-controlled observation time. It is NOT explicitly labeled as "ingestion time." It is the **persistence timestamp** — the moment `Incident.create()` completes successfully.

There is no separate ingestion timestamp distinct from persistence. The admission flow ([observation-admission.service.ts](../src/modules/incidents/admission/observation-admission.service.ts)) evaluates trust and returns an `AdmissionResult`, but the actual timestamp is only assigned when `Incident.create()` is called in the controller ([incident.controller.ts:47](../src/modules/incidents/incident.controller.ts#L47)).

### C. PERSISTENCE_TIMESTAMP

Same as `createdAt`. No separate persistence timestamp exists.

### D. EVALUATION_TIMESTAMP

Does not currently exist in any model. This is a **NEW Phase 5D concept** — the server clock time at which temporal decay / confidence is being calculated.

### Authoritative Timestamp Decision for Phase 5D

| Purpose | Authoritative Timestamp | Rationale |
|---|---|---|
| **Decay age** | `Incident.createdAt` (persistence time) | This is the only server-controlled timestamp available. It represents when the evidence entered the system. Since no separate observation time exists, this is the best available proxy. |
| **Freshness** | Derived from decay age (`evaluationTime - createdAt`) | Direct consequence of decay calculation. |
| **Temporal relevance** | Phase 4 `getTemporalState(lat, lng, timestampMs)` evaluated at the evidence's `createdAt` to determine what temporal context the evidence was collected under | Used to determine if day-evidence is relevant to a night query. |
| **Evaluation time** | `Date.now()` on the server at computation time — injectable for testing | Server-authoritative; never client-supplied. |

**Limitation explicitly documented:** Since no client-reported event time exists, `createdAt` is used. If a future phase adds explicit observation timestamps, the decay engine's timestamp provenance logic should be revisited.

---

## 2. PHASE 5C OUTPUT — FORENSICALLY VERIFIED

### TrustEngine Output

| Property | Type | File | Method | Semantic Meaning |
|---|---|---|---|---|
| `isAccepted` | `boolean` | [trust.engine.ts:7](../src/modules/incidents/trust.engine.ts#L7) | `evaluateIncidentTrust()` | Whether the evidence passed trust evaluation |
| `trustScore` | `number` | [trust.engine.ts:8](../src/modules/incidents/trust.engine.ts#L8) | `evaluateIncidentTrust()` | Trust score [0, 1]. Base = 0.5, boosted by corroboration (+0.2 per unique corroborator, capped at 1.0). |
| `reliabilityFlags` | `string[]` | [trust.engine.ts:9](../src/modules/incidents/trust.engine.ts#L9) | `evaluateIncidentTrust()` | Array of reliability indicators (e.g., `'corroborated'`) |
| `moderationState` | `enum` | [trust.engine.ts:10](../src/modules/incidents/trust.engine.ts#L10) | `evaluateIncidentTrust()` | Moderation queue classification |

**Interface:** `TrustEvaluationResult` at [trust.engine.ts:6-12](../src/modules/incidents/trust.engine.ts#L6-L12).

### What Phase 5C does NOT provide

- **No `effectiveEvidenceWeight` field.** This does not exist anywhere in Phase 5C.
- **No temporal decay integration.** TrustEngine does not consider evidence age.
- **No decay weight.** TrustEngine has no decay concept.

### Phase 5D Derivation

`effectiveEvidenceWeight` is a **NEW Phase 5D-derived quantity**:

```
effectiveEvidenceWeight = trustScore * decayWeight
```

This is NOT supplied by Phase 5C. Phase 5D derives it by consuming `trustScore` from the persisted `Incident.confidenceScore` field and multiplying by the decay weight calculated by the new `TemporalDecayEngine`.

### Incident Model — Trust Score Persistence

The `trustScore` is persisted as `confidenceScore` on the Incident document:
- [incident.controller.ts:57](../src/modules/incidents/incident.controller.ts#L57): `confidenceScore: trustEval.trustScore`
- [incident.model.ts:71](../src/modules/incidents/incident.model.ts#L71): `confidenceScore: { type: Number, default: 0.5, min: 0, max: 1 }`

**Note:** The field is named `confidenceScore` on the model but stores Phase 5C `trustScore`. Phase 5D's `ConfidenceResult` is a completely different concept.

---

## 3. SAFETYCELL ROLE — CORRECTED

Phase 5D does **NOT**:
- aggregate SafetyCells
- perform spatial smoothing
- calculate final cell safety scores
- modify Phase 5E aggregation semantics
- replace the SafetyIntelligence aggregation engine

The data flow is:

```
PHASE 5C admitted evidence (Incident documents with trustScore)
      |
PHASE 5D temporal decay (age-based weight attenuation)
      |
PHASE 5D effective evidence weighting (trustScore * decayWeight)
      |
PHASE 5D independent confidence (evidence substantiation quality)
      |
PHASE 5E spatial / safety intelligence aggregation (FUTURE)
```

Phase 5D MAY read `SafetyCell.geohash` or similar spatial identifiers to scope evidence queries. Phase 5D does NOT compute, update, or publish SafetyCell records.

---

## 4. INTERNAL CONTRACTS VS PUBLIC API

### TemporalDecayResult — INTERNAL ONLY

- **Not persisted.** Computed at evaluation time from `createdAt` and server clock.
- **Not a public API response.** No endpoint returns this directly.
- **No Zod schema required.** Internal TypeScript interface.

### ConfidenceResult — INTERNAL ONLY

- **Not persisted** (computed on demand).
- **No public endpoint.** No new REST API is created for Phase 5D.
- **No Zod schema required.** Internal TypeScript interface.

### Future External Exposure

The `PublishedSafetyCellResult` contract ([published-cell.contract.ts](../src/modules/safety-intelligence/contracts/published-cell.contract.ts)) already contains:
- `confidence: number | null` (line 63)
- `freshness: string` (line 72)
- `evidenceQuality: 'HIGH' | 'MODERATE' | 'LOW' | 'NONE'` (line 84)
- `temporalContext: 'DAY' | 'TRANSITION' | 'NIGHT' | 'UNKNOWN'` (line 78)

Phase 5E will populate these fields using Phase 5D's output. Phase 5D does not create a new public API.

---

## 5. EXISTING — Exact File Paths and Responsibilities

| Component | File | Responsibility | Phase |
|---|---|---|---|
| `TrustEngine` | [trust.engine.ts](../src/modules/incidents/trust.engine.ts) | Evidence trust evaluation. Returns `TrustEvaluationResult` with `trustScore` in [0,1]. | 5C |
| `ObservationAdmissionService` | [observation-admission.service.ts](../src/modules/incidents/admission/observation-admission.service.ts) | Canonical admission boundary. | 5C |
| `FingerprintGenerator` | [fingerprint.generator.ts](../src/modules/incidents/admission/fingerprint.generator.ts) | HMAC-SHA256 deterministic fingerprinting. | 5C |
| `Incident` model | [incident.model.ts](../src/modules/incidents/incident.model.ts) | Core evidence document with `createdAt` (Mongoose persistence time), `confidenceScore` (stores trustScore). | 2/5C |
| `NightSafetyService` | [night-safety.service.ts](../src/modules/safety/night-safety.service.ts) | Authoritative night-safety context. | 4 |
| `getTemporalState()` | [solar.utils.ts:80](../src/modules/safety/solar.utils.ts#L80) | Authoritative DAY/TRANSITION/NIGHT from solar elevation. | 4 |
| `getSolarElevation()` | [solar.utils.ts:18](../src/modules/safety/solar.utils.ts#L18) | NOAA solar elevation calculation. | 4 |
| `RuleBasedSafetyPredictor` | [safety.engine.ts](../src/modules/safety/safety.engine.ts) | Location/route safety scoring with temporal bisection. | 4 |
| `SafetyCell` model | [safety-cell.model.ts](../src/modules/safety-intelligence/safety-cell.model.ts) | Geohash-indexed spatial intelligence cell. | 5B |
| `PublishedSafetyCellResult` | [published-cell.contract.ts](../src/modules/safety-intelligence/contracts/published-cell.contract.ts) | Privacy-safe public API contract. | 5B.2 |
| `SafetyIntelligenceService` | [intelligence.service.ts](../src/modules/safety-intelligence/intelligence.service.ts) | Cell aggregation, publication, viewport queries. | 5B |

## 6. EXTEND — Exact Components to Extend

None. Phase 5D creates new standalone services. It consumes existing interfaces (`TrustEvaluationResult`, `TemporalState`, `IIncident`) but does not extend existing classes.

## 7. NEW — Exact Components to Create

| Component | Proposed File | Responsibility |
|---|---|---|
| `TemporalDecayEngine` | `backend/src/modules/safety-intelligence/temporal-decay.engine.ts` | Deterministic exponential half-life decay. Consumes `createdAt` + server eval time. Returns `TemporalDecayResult`. |
| `ConfidenceEngine` | `backend/src/modules/safety-intelligence/confidence.engine.ts` | Independent evidence substantiation. Consumes effective weights, diversity, temporal coverage. Returns `ConfidenceResult`. |
| `TemporalDecayResult` | `backend/src/modules/safety-intelligence/contracts/temporal-decay.contract.ts` | Internal TypeScript contract. |
| `ConfidenceResult` | `backend/src/modules/safety-intelligence/contracts/confidence.contract.ts` | Internal TypeScript contract. |
| `Phase5DConfig` | `backend/src/modules/safety-intelligence/phase5d.config.ts` | Centralized validated config (half-life, thresholds, clock-skew tolerance). |
| Decay tests | `backend/src/modules/safety-intelligence/__tests__/temporal-decay.engine.test.ts` | Deterministic test suite. |
| Confidence tests | `backend/src/modules/safety-intelligence/__tests__/confidence.engine.test.ts` | Deterministic test suite. |

## 8. UNCHANGED — Locked Components

| Component | Constraint |
|---|---|
| `TrustEngine` | Phase 5C locked. No modifications. |
| `ObservationAdmissionService` | Phase 5C locked. No modifications. |
| `FingerprintGenerator` | Phase 5C locked. No modifications. |
| `IdempotencyManager` | Phase 5C locked. No modifications. |
| `RateLimiterManager` | Phase 5C locked. No modifications. |
| `Incident` model schema | Phase 2/5C locked. No new fields by 5D. |
| `NightSafetyService` | Phase 4 locked. No modifications. |
| `getTemporalState()` | Phase 4 locked. No duplication. |
| `getSolarElevation()` | Phase 4 locked. No duplication. |
| `RuleBasedSafetyPredictor` | Phase 4 locked. No modifications. No reuse for 5D scoring. |
| `PublishedSafetyCellResult` | Phase 5B.2 locked. No modifications by 5D. |
| `SafetyCell` model | Phase 5B locked. Not mutated by 5D. |

## 9. DEPRECATED / REPLACED

**None.** No existing mechanism is superseded. Temporal decay and evidence-based confidence are entirely new.

---

## 10. PHASE 5C CONTRACT — Exact TrustEngine Output Consumed

Phase 5D reads the persisted `trustScore` from `Incident.confidenceScore` field on admitted evidence documents. It does NOT re-invoke TrustEngine at evaluation time.

- **Field consumed:** `Incident.confidenceScore` (which stores `TrustEvaluationResult.trustScore`)
- **Type:** `number` in [0, 1]
- **Semantics:** Phase 5C trust-weighted evidence validity
- **Persistence:** [incident.model.ts:71](../src/modules/incidents/incident.model.ts#L71)

## 11. PHASE 4 CONTRACT — Exact Temporal Output Consumed

| Function | File | Signature | Output | 5D Usage |
|---|---|---|---|---|
| `getTemporalState` | [solar.utils.ts:80](../src/modules/safety/solar.utils.ts#L80) | `(lat, lng, timestampMs) => TemporalState` | `'DAY' \| 'TRANSITION' \| 'NIGHT' \| 'UNKNOWN'` | Classify evidence temporal context for temporal relevance/coverage |

Phase 5D does NOT call `NightSafetyService`, `RuleBasedSafetyPredictor`, or `getSolarElevation()` directly.

---

## 12. OWNERSHIP MATRIX

### Phase 5D OWNS
- Temporal decay calculation
- Decay weight in [0, 1]
- Freshness classification (VERY_FRESH / FRESH / AGING / STALE)
- Effective evidence weighting (trustScore * decayWeight) — NEW derived quantity
- Independent confidence calculation
- Confidence classification (HIGH / MEDIUM / LOW / INSUFFICIENT_DATA)
- Temporal relevance/coverage (evidence temporal alignment with current context)
- Algorithm versioning for decay and confidence
- Centralized Phase 5D configuration and startup validation
- Clock-skew / future-timestamp handling
- Observability for decay/confidence anomalies

### Phase 5D DOES NOT OWN
- Spatial aggregation (Phase 5E)
- Final cell safety score (Phase 5E)
- Final route safety score (Phase 5F / existing RuleBasedSafetyPredictor)
- Route ranking
- Heatmap rendering (Phase 5I)
- Caching / viewport APIs (Phase 5G)
- Frontend intelligence state (Phase 5H)
- Realtime intelligence (Phase 5K)
- Trust evaluation (Phase 5C)
- Temporal state classification DAY/NIGHT/TRANSITION (Phase 4)
- Solar elevation calculation (Phase 4)
- Temporal boundary bisection (Phase 4)
- Privacy publication boundary (Phase 5B.2)
