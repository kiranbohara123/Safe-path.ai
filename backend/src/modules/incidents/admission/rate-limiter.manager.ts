import { redisClient } from '../../../config/redis';
import { logger } from '../../../core/logger';

export class RateLimiterManager {
  private static readonly RATE_LIMIT_MAX = 5;
  private static readonly RATE_LIMIT_WINDOW_SECS = 3600; // 1 hour

  /**
   * Distributed rate limit check for a reporter.
   * If Redis is down, it FAILS CLOSED (rejects).
   */
  public static async isRateLimited(reporterId: string): Promise<boolean> {
    if (!redisClient.isOpen) {
      logger.error('RateLimiterManager: Redis is unavailable. Failing closed.');
      throw new Error('SYSTEM_UNAVAILABLE');
    }

    const key = `ratelimit:obs:${reporterId}`;

    try {
      // Atomic Lua script ensures INCR and EXPIRE are processed without race conditions
      // or permanent lockout if the Node process crashes between commands.
      const script = `
        local current = redis.call("INCR", KEYS[1])
        if current == 1 then
          redis.call("EXPIRE", KEYS[1], ARGV[1])
        end
        return current
      `;

      const currentCount = await redisClient.eval(script, {
        keys: [key],
        arguments: [this.RATE_LIMIT_WINDOW_SECS.toString()]
      }) as number;

      if (currentCount > this.RATE_LIMIT_MAX) {
        return true; // Rate limited
      }

      return false; // Not rate limited
    } catch (error) {
      logger.error('RateLimiterManager error during rate limit check. Failing closed.', error);
      throw new Error('SYSTEM_UNAVAILABLE');
    }
  }
}
