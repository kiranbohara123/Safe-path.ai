import type { IIncident } from '../incidents/incident.model';
import { getTemporalState, validateCoordinates } from '../safety/solar.utils';
import { ConfidenceEngine } from './confidence.engine';
import { TemporalDecayEngine } from './temporal-decay.engine';
import { evaluatePublicationPrivacy, PUBLICATION_WINDOW_DAYS, SENSITIVE_INCIDENT_TYPES } from './privacy-policy';
import type { WeightedEvidence } from './contracts/confidence.contract';
import type { IntelligenceDataStatus } from './contracts/published-cell.contract';

export type CellEvidence = Pick<IIncident, 'reporter' | 'type' | 'createdAt' | 'location' | 'status' | 'moderationState' | 'confidenceScore'>;

/** Internal 5E summary. It contains no reporter IDs or raw coordinates. */
export interface CellEvidenceSummary {
  evaluationTime: string;
  sampleSize: number;
  distinctContributors: number;
  containsSensitiveTypes: boolean;
  temporallySparse: boolean;
  effectiveEvidenceVolume: number;
  confidence: number;
  dataStatus: IntelligenceDataStatus;
}

export function aggregateCellEvidence(
  observations: readonly CellEvidence[], latitude: number, longitude: number, evaluationTimeMs: number,
): CellEvidenceSummary {
  if (!validateCoordinates(latitude, longitude) || !Number.isFinite(evaluationTimeMs)) {
    throw new Error('Invalid cell aggregation context');
  }
  const evaluationContext = getTemporalState(latitude, longitude, evaluationTimeMs);
  const evidence: WeightedEvidence[] = [];
  const contributorHours = new Set<string>();
  const hours = new Set<number>();
  let containsSensitiveTypes = false;
  const minimumTime = evaluationTimeMs - PUBLICATION_WINDOW_DAYS * 86_400_000;

  for (const observation of observations) {
    if (observation.status !== 'active' || observation.moderationState !== 'approved') continue;
    const when = observation.createdAt?.getTime();
    const reporter = String((observation.reporter as { _id?: unknown })?._id ?? observation.reporter ?? '');
    const point = observation.location?.coordinates;
    if (!when || when < minimumTime || when > evaluationTimeMs + 5_000 || !reporter || reporter === '[object Object]' ||
      !Array.isArray(point) || !validateCoordinates(point[1], point[0]) ||
      !Number.isFinite(observation.confidenceScore) || observation.confidenceScore < 0 || observation.confidenceScore > 1) continue;
    const evidenceContext = getTemporalState(point[1], point[0], when);
    if (evidenceContext === 'UNKNOWN') continue;
    const hour = Math.floor(when / 3_600_000);
    const dedupeKey = reporter + ':' + hour;
    if (contributorHours.has(dedupeKey)) continue;
    contributorHours.add(dedupeKey);
    hours.add(hour);
    containsSensitiveTypes ||= SENSITIVE_INCIDENT_TYPES.has(observation.type);
    const decay = TemporalDecayEngine.calculateDecay(when, evaluationTimeMs);
    if (decay.decayWeight === 0) continue;
    evidence.push({sourceId: reporter, effectiveWeight: observation.confidenceScore * decay.decayWeight,
      evidenceTemporalContext: evidenceContext});
  }

  const distinctContributors = new Set(evidence.map(item => item.sourceId)).size;
  const sampleSize = evidence.length;
  const temporallySparse = hours.size <= 1;
  const publication = evaluatePublicationPrivacy({distinctContributors, sampleSize, containsSensitiveTypes, temporallySparse});
  const confidenceResult = evaluationContext === 'UNKNOWN' ? null : ConfidenceEngine.calculateConfidence(evidence, evaluationContext);
  return {
    evaluationTime: new Date(evaluationTimeMs).toISOString(), sampleSize, distinctContributors,
    containsSensitiveTypes, temporallySparse,
    effectiveEvidenceVolume: confidenceResult?.totalEvidenceVolume ?? 0,
    confidence: confidenceResult?.confidence ?? 0,
    dataStatus: !publication.mayPublish ? publication.publicationStatus :
      confidenceResult?.confidence ? 'SUFFICIENT' : 'INSUFFICIENT_DATA',
  };
}
