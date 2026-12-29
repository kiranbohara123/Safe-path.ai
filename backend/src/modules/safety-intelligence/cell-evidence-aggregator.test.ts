import { aggregateCellEvidence, type CellEvidence } from './cell-evidence-aggregator';
import { IncidentType } from '../incidents/incident.model';

const now = Date.parse('2026-12-29T12:00:00Z');
const report = (reporter: string, time = now - 60_000, type = IncidentType.POOR_LIGHTING): CellEvidence => ({
  reporter: reporter as unknown as CellEvidence['reporter'], type, createdAt: new Date(time),
  location: {type: 'Point', coordinates: [77.5946, 12.9716]}, status: 'active',
  moderationState: 'approved', confidenceScore: 0.8,
});

it('uses independent reporters and 5D confidence without exposing identities', () => {
  const result = aggregateCellEvidence([report('a'), report('b'), report('c')], 12.9716, 77.5946, now);
  expect(result.dataStatus).toBe('SUFFICIENT');
  expect(result.sampleSize).toBe(3);
  expect(result.distinctContributors).toBe(3);
  expect(result.confidence).toBeGreaterThan(0);
  expect(JSON.stringify(result)).not.toMatch(/reporter|"a"|"b"|"c"/);
});

it('deduplicates same-reporter reports within an hour and restricts publication', () => {
  const result = aggregateCellEvidence([report('a'), report('a', now - 120_000), report('a', now - 180_000)], 12.9716, 77.5946, now);
  expect(result.sampleSize).toBe(1);
  expect(result.distinctContributors).toBe(1);
  expect(result.dataStatus).toBe('PRIVACY_RESTRICTED');
});

it('suppresses sensitive evidence concentrated in one hour', () => {
  const observations = ['a', 'b', 'c', 'd', 'e'].map(id => report(id, now - 60_000, IncidentType.HARASSMENT));
  expect(aggregateCellEvidence(observations, 12.9716, 77.5946, now).dataStatus).toBe('PRIVACY_RESTRICTED');
});

it('excludes unapproved and old observations', () => {
  const pending = {...report('a'), moderationState: 'pending' as const};
  const old = report('b', now - 31 * 86_400_000);
  const result = aggregateCellEvidence([pending, old], 12.9716, 77.5946, now);
  expect(result.sampleSize).toBe(0);
  expect(result.dataStatus).toBe('PRIVACY_RESTRICTED');
});
