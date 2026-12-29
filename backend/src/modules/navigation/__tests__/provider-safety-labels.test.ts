import { getDirections } from '../navigation.service';
import { RuleBasedSafetyPredictor } from '../../safety/safety.engine';
import { ProviderRegistry } from '../../../providers/mapping/provider-registry';

jest.mock('../../safety/safety.engine', () => ({ RuleBasedSafetyPredictor: jest.fn() }));
jest.mock('../../../providers/mapping/provider-registry', () => {
  const provider = { capabilities: { waypointRouting: false }, getRoute: jest.fn() };
  return { ProviderRegistry: { getInstance: () => ({ resolve: () => provider }) } };
});

const analyze = jest.fn();
const unavailable = {
  safetyScore: null, riskLevel: 'unknown', confidenceScore: null,
  safetyDataCoverage: 0, dataStatus: 'UNAVAILABLE', segments: [],
  explainableAnalysis: ['No evidence'], overallNightSafetyContext: undefined,
};
const provider = ProviderRegistry.getInstance().resolve('walking') as any;

beforeEach(() => {
  analyze.mockReset();
  provider.getRoute.mockReset();
  // getDirections instantiated the predictor at module load; install the method on that instance.
  (RuleBasedSafetyPredictor as jest.Mock).mock.instances[0].analyzeRoute = analyze;
  provider.getRoute.mockResolvedValue({
    providerName:'graphhopper', providerVersion:'v1', requestedAt:new Date(),
    routes: [{
      distance: 1500, duration: 900, geometry: { type:'LineString', coordinates:[ [77.59,12.97], [77.60,12.98] ] },
      warnings: []
    }]
  });
});

it('preserves provider provenance and never labels unassessed routes safest', async () => {
  analyze.mockResolvedValue(unavailable);
  const result = await getDirections(12.97,77.59,12.98,77.60);
  expect(result[0]).toMatchObject({routingProvider:'graphhopper',type:'fastest',safetyScore:null,dataStatus:'UNAVAILABLE'});
  expect(result[0].name).not.toMatch(/safe(st|ty-aware)/i);
});

it('does not mark a partial public-evidence route as safest', async () => {
  analyze.mockResolvedValue({...unavailable, safetyScore: 66, confidenceScore: 55, dataStatus: 'LIMITED_DATA'});
  const result = await getDirections(12.97,77.59,12.98,77.60);
  expect(result[0].name).toMatch(/partial/i);
  expect(result[0].type).toBe('fastest');
  expect(result[0].type).not.toBe('safest');
});

it('labels a same-mode fallback without implying a safety guarantee', async () => {
  analyze.mockResolvedValue(unavailable);
  provider.getRoute.mockResolvedValue({
    providerName:'osrm-fallback', providerVersion:'v1', requestedAt:new Date(),
    routes: [{distance: 1500,duration: 900,geometry:{type:'LineString',coordinates:[[77.59,12.97],[77.60,12.98]]},warnings:['GraphHopper unavailable; walking route provided by OSRM.']}]
  });
  const result = await getDirections(12.97,77.59,12.98,77.60);
  expect(result[0].routingProvider).toBe('osrm-fallback');
  expect(result[0].warnings).toContain('GraphHopper unavailable; walking route provided by OSRM.');
  expect(result[0].type).toBe('fastest');
});
