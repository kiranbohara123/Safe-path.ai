import path from 'node:path';
import mongoose from 'mongoose';
import { redisClient } from './config/redis';
import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import { env } from './config/env';
import { globalErrorHandler } from './core/errors/errorHandler';
import { NotFoundError } from './core/errors/AppError';
import { setupSwagger } from './docs/swagger';
import { logger } from './core/logger';
import { globalRateLimiter } from './middlewares/rateLimiter';


// Module route imports
import authRoutes from './modules/auth/auth.routes';
import userRoutes from './modules/users/user.routes';
import sosRoutes from './modules/sos/sos.routes';
import voiceAlertRoutes from './modules/sos/voice-alert.routes';
import incidentRoutes from './modules/incidents/incident.routes';
import navigationRoutes from './modules/navigation/navigation.routes';
import guardianRoutes from './modules/guardians/guardian.routes';
import safePlaceRoutes from './modules/safe-places/safe-place.routes';
import safeHavenEnrollmentRoutes from './modules/safe-places/safe-haven-enrollment.routes';
import tripRoutes from './modules/trips/trip.routes';
import notificationRoutes from './modules/notifications/notification.routes';
import analyticsRoutes from './modules/analytics/analytics.routes';
import contactRoutes from './modules/contact/contact.routes';
import heatmapRoutes from './modules/heatmap/heatmap.routes';
import settingsRoutes from './modules/settings/settings.routes';
import uploadsRoutes from './modules/uploads/uploads.routes';
import auditLogsRoutes from './modules/audit-logs/audit-log.routes';
import achievementRoutes from './modules/achievements/achievement.routes';
import savedLocationRoutes from './modules/saved-locations/saved-location.routes';
import safetyRoutes from './modules/safety/safety.routes';
import safetyIntelligenceRoutes from './modules/safety-intelligence/safety-intelligence.routes';
import safetyProfileRoutes from './modules/safety-profile/safety-profile.routes';


export const app: Application = express();

// ──────────────────────────────────────────────
// Global Middlewares
// ──────────────────────────────────────────────
const hosted = env.NODE_ENV === 'production';
if (hosted) app.set('trust proxy', 1);
app.use(helmet({
  // OSM needs an identifying Referer; strict-origin sends only the HTTPS origin, never route paths.
  referrerPolicy: { policy: 'strict-origin' },
  contentSecurityPolicy: hosted ? {
    directives: {
      connectSrc: ["'self'", env.FRONTEND_URL.replace('https:', 'wss:'), 'https://nominatim.openstreetmap.org', 'https://api.mapbox.com', 'https://events.mapbox.com'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https://tile.openstreetmap.org', 'https://images.unsplash.com', 'https://res.cloudinary.com', 'https://api.mapbox.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com', 'https://api.mapbox.com'],
      workerSrc: ["'self'", 'blob:'],
      mediaSrc: ["'self'", 'blob:'],
      frameAncestors: ["'none'"],
    }
  } : undefined
}));
if (hosted) app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.headers.origin && req.headers.origin !== env.FRONTEND_URL) {
    res.status(403).json({ status: 'error', message: 'Origin denied' });
    return;
  }
  next();
});
app.use(cors({ origin: env.FRONTEND_URL, credentials: true }));
app.use(compression());
app.use(express.json({ limit: '500kb' }));
app.use(express.urlencoded({ extended: true }));

// Apply rate limiting to all requests
app.use('/api', globalRateLimiter);

// Mapbox public tokens are scoped in the provider console; private routing keys stay server-side.
app.get('/api/v1/map-config', (_req: Request, res: Response) => {
  const token = env.MAPBOX_PUBLIC_TOKEN;
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    mapboxPublicToken: token?.startsWith('pk.') ? token : null,
    mapboxSatelliteEnabled: !!token?.startsWith('pk.') && env.MAPBOX_SATELLITE_ENABLED,
  });
});

// Request Logging
app.use(
  morgan(hosted ? ':method :status :response-time ms' : 'combined', {
    stream: { write: (message) => logger.info(message.trim()) },
  })
);

// ──────────────────────────────────────────────
// Health Check
// ──────────────────────────────────────────────
app.get('/health', async (_req: Request, res: Response) => {
  if (hosted) {
    let aiReady = false;
    try {
      const response = await fetch(new URL('/', env.AI_MICROSERVICE_URL), { signal: AbortSignal.timeout(1500) });
      aiReady = response.ok && (await response.json() as {status?: string}).status === 'ok';
    } catch { /* Keep connection details private. */ }
    const ready = mongoose.connection.readyState === 1 && redisClient.isReady && aiReady;
    res.setHeader('Cache-Control', 'no-store');
    res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'unavailable' });
    return;
  }
  res.status(200).json({
    status: 'ok',
    message: 'SafePath AI Backend is running',
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
  });
});

// ──────────────────────────────────────────────
// Swagger API Documentation
// ──────────────────────────────────────────────
if (!hosted) setupSwagger(app);

// ──────────────────────────────────────────────
// API v1 Routes
// ──────────────────────────────────────────────
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/sos', sosRoutes);
app.use('/api/v1/voice-alerts', voiceAlertRoutes);
app.use('/api/v1/incidents', incidentRoutes);
app.use('/api/v1/navigation', navigationRoutes);
app.use('/api/v1/guardians', guardianRoutes);
app.use('/api/v1/safe-places', safePlaceRoutes);
app.use('/api/v1/safe-haven-enrollments', safeHavenEnrollmentRoutes);
app.use('/api/v1/trips', tripRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/contact', contactRoutes);
app.use('/api/v1/heatmap', heatmapRoutes);
app.use('/api/v1/settings', settingsRoutes);
app.use('/api/v1/uploads', uploadsRoutes);
app.use('/api/v1/audit-logs', auditLogsRoutes);
app.use('/api/v1/achievements', achievementRoutes);
app.use('/api/v1/saved-locations', savedLocationRoutes);
app.use('/api/v1/safety', safetyRoutes);
app.use('/api/v1/safety-intelligence', safetyIntelligenceRoutes);
app.use('/api/v1/safety-profile', safetyProfileRoutes);

if (hosted) {
  const web = path.resolve(__dirname, '../public');
  app.use('/assets', express.static(path.join(web, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(web, { index: false }));
  app.get(/^(?!\/(?:api|api-docs|socket\.io|assets)(?:\/|$)).*/, (req, res, next) => {
    if (!req.accepts('html') || path.extname(req.path)) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(web, 'index.html'));
  });
}

// 404 Handler
// ──────────────────────────────────────────────
app.use('*', (req: Request, _res: Response) => {
  throw new NotFoundError(`Route ${req.originalUrl} not found on this server`);
});

// ──────────────────────────────────────────────
// Global Error Handler
// ──────────────────────────────────────────────
app.use(globalErrorHandler);
