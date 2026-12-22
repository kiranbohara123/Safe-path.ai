export interface RouteOptions {
  profile?: 'driving' | 'walking' | 'cycling';
  alternatives?: boolean;
  waypoints?: [number, number][];
}

export interface RouteGeometry {
  type: string;
  coordinates: [number, number][]; // [longitude, latitude]
}

export interface ProviderCapabilities {
  walking: boolean;
  driving: boolean;
  cycling: boolean;
  transit: boolean;
  avoidRoadClass: boolean;        // OSRM exclude=class
  avoidSpecificSegments: boolean; // Always false for current providers
  waypointRouting: boolean;
  stepLevelTiming: boolean;       // OSRM with steps=true
}

export interface ProviderRouteStep {
  distance: number;
  duration: number;               // Authoritative from provider
  geometry: RouteGeometry;
  name: string;
}

export interface ProviderRoute {
  distance: number;               // metres
  duration: number;               // seconds, authoritative from provider
  geometry: RouteGeometry;
  steps?: ProviderRouteStep[];    // Present when stepLevelTiming=true
  warnings: string[];
}

export interface RoutingProviderResult {
  routes: ProviderRoute[];
  providerName: string;
  providerVersion: string;        // Used in cache key + staleness
  requestedAt: Date;
}

export interface IRoutingProvider {
  /**
   * Calculate a route between two coordinates
   * @param origin [longitude, latitude]
   * @param destination [longitude, latitude]
   * @param options Routing options like profile
   */
  getRoute(origin: [number, number], destination: [number, number], options?: RouteOptions): Promise<RoutingProviderResult>;
  capabilities: ProviderCapabilities;
}
