import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

// Standalone development and test processes can use ephemeral keys.
// Compose supplies stable keys through the local, untracked .env file.
const developmentSecret = () => process.env.NODE_ENV === 'production'
  ? ''
  : randomBytes(32).toString('hex');

const production = process.env.NODE_ENV === 'production';
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().default('5000'),
  MONGODB_URI: z.string().min(1).default(production ? '' : 'mongodb://localhost:27017/safepathai'),
  REDIS_URL: z.string().min(1).default(production ? '' : 'redis://localhost:6379'),
  JWT_SECRET: z.string().min(1).default(developmentSecret),
  JWT_REFRESH_SECRET: z.string().min(1).default(developmentSecret),
  OBSERVATION_FINGERPRINT_SECRET: z.string().min(1).default(developmentSecret),
  FRONTEND_URL: z.string().url().default(process.env.RENDER_EXTERNAL_URL || (production ? '' : 'http://localhost:5173')).transform(value => new URL(value).origin),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  GOOGLE_MAPS_API_KEY: z.string().optional(),
  AI_MICROSERVICE_URL: z.string().url().default(production ? '' : 'http://localhost:8000/api/v1'),
  AI_SERVICE_TIMEOUT: z.string().regex(/^\d+$/).transform(Number).default('3000'),
  ROUTING_PROVIDER: z.enum(['osrm', 'graphhopper']).default('osrm'),
  OSRM_BASE_URL: z.string().url().optional(),
  GRAPHHOPPER_BASE_URL: z.string().url().default('https://graphhopper.com/api/1'),
  GRAPHHOPPER_API_KEY: z.string().optional(),
  MAPBOX_PUBLIC_TOKEN: z.string().optional(),
  MAPBOX_SATELLITE_ENABLED: z.enum(['true', 'false']).default('false').transform(value => value === 'true'),
  ROUTING_PROVIDER_TIMEOUT_MS: z.string().regex(/^\d+$/).transform(Number).default('10000'),
  ROUTING_PROVIDER_RETRY_LIMIT: z.string().regex(/^\d+$/).transform(Number).default('2'),
  PROVIDER_FAILURE_THRESHOLD: z.string().regex(/^\d+$/).transform(Number).default('5'),
  SIMULATION_RATE_LIMIT_MAX: z.string().regex(/^\d+$/).transform(Number).default('10'),
  SIMULATION_RATE_LIMIT_WINDOW_MS: z.string().regex(/^\d+$/).transform(Number).default('60000'),
  SIMULATION_CACHE_TTL_MS: z.string().regex(/^\d+$/).transform(Number).default('300000'),
  SIMULATION_CACHE_MAX_ENTRIES: z.string().regex(/^\d+$/).transform(Number).default('1000'),
  SIMULATION_STALE_AFTER_MS: z.string().regex(/^\d+$/).transform(Number).default('300000'),
  SIMULATION_RATE_LIMIT_PROVIDER: z.enum(['memory', 'redis']).default('memory'),
  SIMULATION_CACHE_PROVIDER: z.enum(['memory', 'redis']).default('memory'),

  // ── Phase 5B: Provider Configuration ──────────────────────────────────
  // These control which intelligence providers are active.
  // In production, 'mock' is rejected by superRefine below.
  ENVIRONMENTAL_PROVIDER: z.enum(['production', 'mock']).default('mock'),
  SAFE_HAVEN_PROVIDER: z.enum(['database', 'mock']).default('database'),

  // ── Phase 5B: Intelligence Configuration ──────────────────────────────
  HEATMAP_MAX_VIEWPORT_CELLS: z.string().regex(/^\d+$/).transform(Number).default('500'),
  HEATMAP_MAX_BBOX_DEGREES: z.string().regex(/^[\d.]+$/).transform(Number).default('0.5'),
  HEATMAP_RATE_LIMIT_MAX: z.string().regex(/^\d+$/).transform(Number).default('30'),
  HEATMAP_RATE_LIMIT_WINDOW_MS: z.string().regex(/^\d+$/).transform(Number).default('60000'),
  CELL_CACHE_TTL_MS: z.string().regex(/^\d+$/).transform(Number).default('900000'),
  CELL_STALENESS_HOURS: z.string().regex(/^\d+$/).transform(Number).default('1'),
}).superRefine((data, ctx) => {
  if (data.NODE_ENV === 'production') {
    const secrets = [data.JWT_SECRET, data.JWT_REFRESH_SECRET, data.OBSERVATION_FINGERPRINT_SECRET];
    if (secrets.some(value => value.length < 32) || new Set(secrets).size !== secrets.length) {
      ctx.addIssue({code: 'custom', message: 'Three independent secrets of at least 32 characters are required.'});
    }
    if (!data.FRONTEND_URL.startsWith('https://') ||
      (data.ROUTING_PROVIDER === 'osrm' && !data.OSRM_BASE_URL?.startsWith('https://')) ||
      (data.ROUTING_PROVIDER === 'graphhopper' && (!data.GRAPHHOPPER_BASE_URL.startsWith('https://') || !data.GRAPHHOPPER_API_KEY))) {
      ctx.addIssue({code: 'custom', message: 'Public origin and routing provider must use HTTPS.'});
    }
    if (!/^rediss?:\/\//.test(data.REDIS_URL)) {
      ctx.addIssue({code: 'custom', message: 'Set a Redis connection URL.'});
    }
    if (process.env.RENDER === 'true' && !/^mongodb\+srv:\/\//.test(data.MONGODB_URI)) {
      ctx.addIssue({code: 'custom', message: 'Render requires the Atlas SRV connection string.'});
    }
    // ── Prevent mock providers in production ──────────────────────────
    if (data.ENVIRONMENTAL_PROVIDER === 'mock') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'FATAL: MockEnvironmentalProvider cannot be used in production. Set ENVIRONMENTAL_PROVIDER=production.',
        path: ['ENVIRONMENTAL_PROVIDER'],
      });
    }
    if (data.SAFE_HAVEN_PROVIDER === 'mock') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'FATAL: Mock Safe Haven provider cannot be used in production. Set SAFE_HAVEN_PROVIDER=database.',
        path: ['SAFE_HAVEN_PROVIDER'],
      });
    }

    // ── Prevent default JWT secrets in production ─────────────────────
    if (data.JWT_SECRET.endsWith('_change_in_production')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'FATAL: Default JWT_SECRET must not be used in production.',
        path: ['JWT_SECRET'],
      });
    }
    if (data.JWT_REFRESH_SECRET.endsWith('_change_in_production')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'FATAL: Default JWT_REFRESH_SECRET must not be used in production.',
        path: ['JWT_REFRESH_SECRET'],
      });
    }

    if (data.OBSERVATION_FINGERPRINT_SECRET.endsWith('_change_in_production')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'FATAL: Default OBSERVATION_FINGERPRINT_SECRET must not be used in production.',
        path: ['OBSERVATION_FINGERPRINT_SECRET'],
      });
    }

    if (data.SIMULATION_CACHE_PROVIDER === 'redis') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Configuration mismatch: Redis caching implementation is missing for production',
        path: ['SIMULATION_CACHE_PROVIDER'],
      });
    }
    if (data.SIMULATION_RATE_LIMIT_PROVIDER === 'redis') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Configuration mismatch: Redis rate limit implementation is missing for production',
        path: ['SIMULATION_RATE_LIMIT_PROVIDER'],
      });
    }
  }
});

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error('❌ Invalid environment variables:', _env.error.format());
  process.exit(1);
}

export const env = _env.data;
