import { env } from '../../config/env';
import { OsrmRoutingProvider } from './osrm.provider';
import { GraphHopperRoutingProvider } from './graphhopper.provider';
import { IRoutingProvider } from './routing.provider';

export class ProviderRegistry {
  private static instance: ProviderRegistry;
  private currentProvider: IRoutingProvider | 'EXTERNAL_CONFIG_REQUIRED' | null = null;

  private constructor() {
    this.initialize();
  }

  static getInstance(): ProviderRegistry {
    if (!ProviderRegistry.instance) {
      ProviderRegistry.instance = new ProviderRegistry();
    }
    return ProviderRegistry.instance;
  }

  private initialize() {
    const providerName = env.ROUTING_PROVIDER;
    if (providerName === 'osrm') {
      if (env.NODE_ENV === 'production' && !env.OSRM_BASE_URL) {
        this.currentProvider = 'EXTERNAL_CONFIG_REQUIRED';
      } else {
        this.currentProvider = new OsrmRoutingProvider();
      }
    } else if (providerName === 'graphhopper' && env.GRAPHHOPPER_API_KEY) {
      this.currentProvider = new GraphHopperRoutingProvider();
    } else {
      this.currentProvider = 'EXTERNAL_CONFIG_REQUIRED';
    }
  }

  getProvider(): IRoutingProvider | 'EXTERNAL_CONFIG_REQUIRED' {
    return this.currentProvider || 'EXTERNAL_CONFIG_REQUIRED';
  }

  resolve(travelMode: string): IRoutingProvider | 'EXTERNAL_CONFIG_REQUIRED' | 'UNSUPPORTED_TRAVEL_MODE' {
    const provider = this.getProvider();
    if (provider === 'EXTERNAL_CONFIG_REQUIRED') {
      return 'EXTERNAL_CONFIG_REQUIRED';
    }
    
    if (travelMode === 'driving' && !provider.capabilities.driving) return 'UNSUPPORTED_TRAVEL_MODE';
    if (travelMode === 'cycling' && !provider.capabilities.cycling) return 'UNSUPPORTED_TRAVEL_MODE';
    if (travelMode === 'transit' && !provider.capabilities.transit) return 'UNSUPPORTED_TRAVEL_MODE';
    if (travelMode === 'walking' && !provider.capabilities.walking) return 'UNSUPPORTED_TRAVEL_MODE';

    return provider;
  }
}
