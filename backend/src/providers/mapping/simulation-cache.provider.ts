import { env } from '../../config/env';

interface CacheEntry<T> {
  data: T;
  createdAt: number;
}

export class SimulationCacheProvider {
  private memoryCache: Map<string, CacheEntry<any>> = new Map();

  async get<T>(key: string): Promise<{ hit: boolean; data?: T; stale: boolean }> {
    const provider = env.SIMULATION_CACHE_PROVIDER;
    if (provider === 'redis') {
      if (env.NODE_ENV === 'production') {
        throw new Error('EXTERNAL_CONFIG_REQUIRED: Redis caching requested but not implemented');
      }
      throw new Error('Redis caching not implemented');
    }

    const entry = this.memoryCache.get(key);
    if (!entry) return { hit: false, stale: false };

    const now = Date.now();
    if (now - entry.createdAt > env.SIMULATION_CACHE_TTL_MS) {
      this.memoryCache.delete(key);
      return { hit: false, stale: false };
    }

    const stale = now - entry.createdAt > env.SIMULATION_STALE_AFTER_MS;
    return { hit: true, data: entry.data, stale };
  }

  async set<T>(key: string, data: T): Promise<void> {
    const provider = env.SIMULATION_CACHE_PROVIDER;
    if (provider === 'redis') {
       if (env.NODE_ENV === 'production') {
         throw new Error('EXTERNAL_CONFIG_REQUIRED: Redis caching requested but not implemented');
       }
       throw new Error('Redis caching not implemented');
    }

    if (this.memoryCache.size >= env.SIMULATION_CACHE_MAX_ENTRIES) {
      // LRU approximation: clear oldest if hitting max
      const oldestKey = this.memoryCache.keys().next().value;
      if (oldestKey) this.memoryCache.delete(oldestKey);
    }

    this.memoryCache.set(key, { data, createdAt: Date.now() });
  }
}
