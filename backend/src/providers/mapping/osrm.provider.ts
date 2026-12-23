import snapshot from './preset-osrm-routes.json';
import { env } from '../../config/env';
import { ProviderHealthProvider } from './provider-health.provider';
import { IRoutingProvider, ProviderCapabilities, RoutingProviderResult, RouteOptions, ProviderRouteStep } from './routing.provider';

export class OsrmRoutingProvider implements IRoutingProvider {
  public capabilities: ProviderCapabilities = {
    walking: true,
    driving: false,
    cycling: false,
    transit: false,
    avoidRoadClass: false,
    avoidSpecificSegments: false,
    waypointRouting: true,
    stepLevelTiming: true
  };

  async getRoute(origin: [number, number], destination: [number, number], options?: RouteOptions & { waypoints?: [number, number][] }): Promise<RoutingProviderResult> {
    const baseUrl = env.OSRM_BASE_URL || 'https://router.project-osrm.org';
    const profile = options?.profile === 'walking' ? 'foot' : 'foot'; // We only support walking currently
    
    // Construct waypoints
    let coords = `${origin[0]},${origin[1]}`;
    if (options?.waypoints && options.waypoints.length > 0) {
      const wps = options.waypoints.map(w => `${w[0]},${w[1]}`).join(';');
      coords += `;${wps}`;
    }
    coords += `;${destination[0]},${destination[1]}`;

    // alternatives=3, geometries=geojson, overview=full, steps=true, annotations=duration
    const url = `${baseUrl}/route/v1/${profile}/${coords}?geometries=geojson&overview=full&alternatives=${options?.alternatives === false ? "false" : "3"}&steps=true&annotations=duration`;
    
    let attempts = 0;
    const maxRetries = env.ROUTING_PROVIDER_RETRY_LIMIT;
    const timeout = env.ROUTING_PROVIDER_TIMEOUT_MS;

    while (attempts <= maxRetries) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => { controller.abort(); }, timeout);
        
        const response = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);

        if (!response.ok) {
          if (response.status >= 500 && attempts < maxRetries) {
            attempts++;
            continue;
          }
          ProviderHealthProvider.recordFailure('osrm');
          throw new Error(`OSRM Error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        ProviderHealthProvider.recordSuccess('osrm');

        const routes = (data.routes || []).map((r: any) => {
          const steps: ProviderRouteStep[] = [];
          if (r.legs) {
            for (const leg of r.legs) {
              if (leg.steps) {
                for (const step of leg.steps) {
                  steps.push({
                    distance: step.distance,
                    duration: step.duration,
                    name: step.name || 'Unnamed road',
                    geometry: step.geometry
                  });
                }
              }
            }
          }

          return {
            distance: r.distance,
            duration: r.duration,
            geometry: r.geometry,
            steps: steps.length > 0 ? steps : undefined,
            warnings: []
          };
        });

        // OSRM default returns up to N alternatives, we may want to augment with a forced detour
        // to match previous `getOSRMRouteAlternatives` behaviour, but the alternatives=3 parameter
        // in OSRM natively handles this on standard routes. We'll rely on OSRM's native alternatives.
        
        return {
          routes,
          providerName: 'osrm',
          providerVersion: 'v1',
          requestedAt: new Date()
        };
      } catch (error: any) {
        // Exact preset requests only; never invent geometry or silently substitute a different destination.
        const near=(a:number[],b:number[])=>Math.abs(a[0]-b[0])<0.00001&&Math.abs(a[1]-b[1])<0.00001;
        const wp=options?.waypoints??[];
        const record=snapshot.records.find(r=>near(r.origin,origin)&&near(r.destination,destination)&&r.alternatives===(options?.alternatives!==false)&&r.waypoints.length===wp.length&&r.waypoints.every((x,i)=>near(x,wp[i])));
        if(record){
          ProviderHealthProvider.recordFailure('osrm');
          const warning='Cached OSRM route from '+snapshot.fetchedAt.slice(0,10)+' UTC; live routing unavailable. Travel time is a prior estimate, not current traffic.';
          return {routes:record.routes.map(r=>({...r,geometry:{type:r.geometry.type,coordinates:r.geometry.coordinates as [number,number][]},steps:r.steps.map(step=>({...step,geometry:{type:step.geometry.type,coordinates:step.geometry.coordinates as [number,number][]}})),warnings:[warning]})),providerName:'osrm-cached-preset',providerVersion:'v1',requestedAt:new Date(snapshot.fetchedAt)};
        }
        if (error.name === 'AbortError' && attempts < maxRetries) {
          attempts++;
          continue;
        }
        ProviderHealthProvider.recordFailure('osrm');
        throw error;
      }
    }
    
    throw new Error('OSRM Provider failed after retries');
  }
}
