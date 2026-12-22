import { createClient } from 'redis';
import { env } from './env';
import { logger } from '../core/logger';

export const redisClient = createClient({
  url: env.REDIS_URL,
  ...(env.NODE_ENV === 'production' && { socket: {
    connectTimeout: 5000,
    reconnectStrategy: (attempt: number) => attempt >= 6 ? false : Math.min(250 * 2 ** attempt, 3000)
  }}),
});

redisClient.on('error', (err) => {
  logger.error('Redis Client Error', err);
});

redisClient.on('connect', () => {
  logger.info('Connected to Redis');
});

export const connectRedis = async () => {
  try {
    if (!redisClient.isOpen) {
      await redisClient.connect();
    }
  } catch (err) {
    if (env.NODE_ENV === 'production') throw new Error('Redis connection failed. Check the internal service URL.');
    logger.error('Failed to connect to Redis', err);
    // DO NOT EXIT PROCESS. We allow it to run, but subsystems relying on Redis must fail closed.
  }
};
