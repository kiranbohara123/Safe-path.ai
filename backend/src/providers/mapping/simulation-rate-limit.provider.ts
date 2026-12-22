import { env } from '../../config/env';

export class SimulationRateLimitProvider {
  private memoryStore: Map<string, { count: number; expiresAt: number }> = new Map();

  async increment(ip: string): Promise<{ allowed: boolean; remaining: number }> {
    const provider = env.SIMULATION_RATE_LIMIT_PROVIDER;
    if (provider === 'redis') {
      if (env.NODE_ENV === 'production') {
         // Fail fast in production
         throw new Error('EXTERNAL_CONFIG_REQUIRED: Redis rate limiting requested but not implemented');
      }
      throw new Error('Redis rate limiting not implemented');
    }

    const max = env.SIMULATION_RATE_LIMIT_MAX;
    const windowMs = env.SIMULATION_RATE_LIMIT_WINDOW_MS;
    const now = Date.now();

    const record = this.memoryStore.get(ip);
    if (!record || record.expiresAt < now) {
      this.memoryStore.set(ip, { count: 1, expiresAt: now + windowMs });
      return { allowed: true, remaining: max - 1 };
    }

    if (record.count >= max) {
      return { allowed: false, remaining: 0 };
    }

    record.count += 1;
    this.memoryStore.set(ip, record);
    return { allowed: true, remaining: max - record.count };
  }
}
