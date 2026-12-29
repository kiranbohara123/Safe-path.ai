import { GraphHopperRoutingProvider } from './graphhopper.provider';
import { OsrmRoutingProvider } from './osrm.provider';

jest.mock('../../config/env', () => ({env: {
  GRAPHHOPPER_API_KEY: 'test-key', GRAPHHOPPER_BASE_URL: 'https://example.test/api/1',
  OSRM_BASE_URL: 'https://osrm.example.test',
  ROUTING_PROVIDER_TIMEOUT_MS: 1000,
}}));

afterEach(() => jest.restoreAllMocks());

it('normalizes GraphHopper coordinates and millisecond timing for the existing route contract', async () => {
  const request = jest.spyOn(global, 'fetch').mockResolvedValue({ok: true, json: async () => ({paths: [{
    distance: 1200, time: 180000, points: {coordinates: [[77.5, 12.9], [77.6, 13]]},
    instructions: [{distance: 1200, time: 180000, street_name: 'Main Street', interval: [0, 1]}],
  }]})} as Response);
  const result = await new GraphHopperRoutingProvider().getRoute([77.5, 12.9], [77.6, 13], {profile: 'driving'});
  expect(result.providerName).toBe('graphhopper');
  expect(result.routes[0].duration).toBe(180);
  expect(result.routes[0].steps?.[0].duration).toBe(180);
  expect(result.routes[0].geometry.coordinates).toEqual([[77.5, 12.9], [77.6, 13]]);
  const body = JSON.parse(request.mock.calls[0][1]?.body as string);
  expect(body.points).toEqual([[77.5, 12.9], [77.6, 13]]);
  expect(body.profile).toBe('car');
  expect(body.algorithm).toBe('alternative_route');
});

it('rejects invalid geometry rather than publishing a misleading route', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue({ok: true, json: async () => ({paths: [{distance: 100, time: 1000, points: {coordinates: [[999, 0]]}}]})} as Response);
  await expect(new GraphHopperRoutingProvider().getRoute([77.5, 12.9], [77.6, 13])).rejects.toThrow('invalid route');
});

it('falls back only for walking on a provider outage', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue({ok: false, status: 503} as Response);
  const backup = jest.spyOn(OsrmRoutingProvider.prototype, 'getRoute').mockResolvedValue({
    providerName: 'osrm', providerVersion: 'v1', requestedAt: new Date(), routes: [{
      distance: 10, duration: 5, geometry: {type: 'LineString', coordinates: [[77.5, 12.9], [77.6, 13]]}, warnings: [],
    }],
  });
  const provider = new GraphHopperRoutingProvider();
  const walking = await provider.getRoute([77.5, 12.9], [77.6, 13], {profile: 'walking'});
  expect(walking.providerName).toBe('osrm-fallback');
  expect(walking.routes[0].warnings[0]).toMatch(/GraphHopper unavailable/);
  expect(backup).toHaveBeenCalledTimes(1);
  await expect(provider.getRoute([77.5, 12.9], [77.6, 13], {profile: 'driving'})).rejects.toThrow('503');
  expect(backup).toHaveBeenCalledTimes(1);
});

it('uses same-mode fallback on quota exhaustion, never on authorization failure or for other modes', async () => {
  const request = jest.spyOn(global, 'fetch').mockResolvedValue({ok: false, status: 429} as Response);
  const backup = jest.spyOn(OsrmRoutingProvider.prototype, 'getRoute').mockResolvedValue({
    providerName: 'osrm', providerVersion: 'v1', requestedAt: new Date(), routes: [{
      distance: 10, duration: 5, geometry: {type: 'LineString', coordinates: [[77.5, 12.9], [77.6, 13]]}, warnings: [],
    }],
  });
  const provider = new GraphHopperRoutingProvider();
  expect((await provider.getRoute([77.5, 12.9], [77.6, 13], {profile: 'walking'})).providerName).toBe('osrm-fallback');
  await expect(provider.getRoute([77.5, 12.9], [77.6, 13], {profile: 'driving'})).rejects.toThrow('429');
  await expect(provider.getRoute([77.5, 12.9], [77.6, 13], {profile: 'cycling'})).rejects.toThrow('429');
  request.mockResolvedValue({ok:false,status:403} as Response);
  await expect(provider.getRoute([77.5, 12.9], [77.6, 13], {profile: 'walking'})).rejects.toThrow('403');
  expect(backup).toHaveBeenCalledTimes(1);
});
