import { env } from '../../config/env';
import { ProviderHealthProvider } from './provider-health.provider';
import { OsrmRoutingProvider } from './osrm.provider';
import type { IRoutingProvider, ProviderCapabilities, RoutingProviderResult, RouteOptions, ProviderRoute } from './routing.provider';

type Coord = [number, number];
const validCoord = (value: unknown): value is Coord => Array.isArray(value) && value.length === 2 &&
  value.every(Number.isFinite) && Math.abs(value[0]) <= 180 && Math.abs(value[1]) <= 90;

export class GraphHopperRoutingProvider implements IRoutingProvider {
  capabilities: ProviderCapabilities = {
    walking: true, driving: true, cycling: true, transit: false,
    avoidRoadClass: false, avoidSpecificSegments: false, waypointRouting: true, stepLevelTiming: true,
  };

  async getRoute(origin: Coord, destination: Coord, options: RouteOptions = {}): Promise<RoutingProviderResult> {
    if (!env.GRAPHHOPPER_API_KEY) throw new Error('GraphHopper is not configured');
    const points = [origin, ...(options.waypoints || []), destination];
    if (points.some(point => !validCoord(point))) throw new Error('Invalid routing coordinates');
    const profile = options.profile === 'walking' ? 'foot' : options.profile === 'cycling' ? 'bike' : 'car';
    const endpoint = new URL(env.GRAPHHOPPER_BASE_URL.replace(/\/$/, '') + '/route');
    endpoint.searchParams.set('key', env.GRAPHHOPPER_API_KEY);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), env.ROUTING_PROVIDER_TIMEOUT_MS);
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: {'Content-Type': 'application/json'}, signal: controller.signal,
        body: JSON.stringify({profile, points, points_encoded: false, instructions: true,
          ...(options.alternatives === false ? {} : {algorithm: 'alternative_route', 'alternative_route.max_paths': 3})}),
      });
      if (!response.ok) {
        const failure = new Error(`GraphHopper routing failed (${response.status})`);
        if (response.status === 429 || response.status >= 500) (failure as Error & {fallbackEligible?: boolean}).fallbackEligible = true;
        throw failure;
      }
      const data = await response.json() as {paths?: unknown[]};
      if (!Array.isArray(data.paths) || !data.paths.length) throw new Error('GraphHopper returned no routes');
      const routes: ProviderRoute[] = data.paths.map((raw: unknown) => {
        const path = raw as {distance?: unknown; time?: unknown; points?: {coordinates?: unknown}; instructions?: unknown};
        const coordinates = path.points?.coordinates;
        if (!Array.isArray(coordinates) || coordinates.length < 2 || !coordinates.every(validCoord) ||
          typeof path.distance !== 'number' || !Number.isFinite(path.distance) || path.distance < 0 ||
          typeof path.time !== 'number' || !Number.isFinite(path.time) || path.time < 0) {
          throw new Error('GraphHopper returned invalid route geometry or timing');
        }
        const steps = Array.isArray(path.instructions) ? path.instructions.map((rawStep: unknown) => {
          const step = rawStep as {distance?: number; time?: number; street_name?: string; text?: string; interval?: number[]};
          const start = step.interval?.[0] ?? 0;
          const end = step.interval?.[1] ?? start;
          const slice = coordinates.slice(start, end + 1) as Coord[];
          return {distance: step.distance ?? 0, duration: (step.time ?? 0) / 1000,
            geometry: {type: 'LineString', coordinates: slice}, name: step.street_name || step.text || 'Unnamed road'};
        }) : undefined;
        return {distance: path.distance, duration: path.time / 1000,
          geometry: {type: 'LineString', coordinates: coordinates as Coord[]}, steps, warnings: []};
      });
      ProviderHealthProvider.recordSuccess('graphhopper');
      return {routes, providerName: 'graphhopper', providerVersion: 'v1', requestedAt: new Date()};
    } catch (error) {
      ProviderHealthProvider.recordFailure('graphhopper');
      // The configured OSRM service currently supports foot routing only.
      // Never substitute a walking route for a vehicle or cycling request.
      const outage = (error as Error).name === 'AbortError' || (error as Error & {fallbackEligible?: boolean}).fallbackEligible ||
        error instanceof TypeError;
      if (outage && options.profile === 'walking' && env.OSRM_BASE_URL) {
        const backup = await new OsrmRoutingProvider().getRoute(origin, destination, options);
        return {...backup, providerName: `${backup.providerName}-fallback`, routes: backup.routes.map(route => ({
          ...route, warnings: [...route.warnings, 'GraphHopper unavailable; walking route provided by OSRM.'],
        }))};
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}
