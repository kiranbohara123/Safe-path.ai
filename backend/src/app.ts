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
import incidentRoutes from './modules/incidents/incident.routes';
import navigationRoutes from './modules/navigation/navigation.routes';
import guardianRoutes from './modules/guardians/guardian.routes';
import safePlaceRoutes from './modules/safe-places/safe-place.routes';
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
app.use(helmet());
app.use(cors({ origin: env.FRONTEND_URL, credentials: true }));
app.use(compression());
app.use(express.json({ limit: '500kb' }));
app.use(express.urlencoded({ extended: true }));

// Apply rate limiting to all requests
app.use('/api', globalRateLimiter);

// Request Logging
app.use(
  morgan('combined', {
    stream: { write: (message) => logger.info(message.trim()) },
  })
);

// ──────────────────────────────────────────────
// Health Check
// ──────────────────────────────────────────────
app.get('/health', (_req: Request, res: Response) => {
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
setupSwagger(app);

// ──────────────────────────────────────────────
// API v1 Routes
// ──────────────────────────────────────────────
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/sos', sosRoutes);
app.use('/api/v1/incidents', incidentRoutes);
app.use('/api/v1/navigation', navigationRoutes);
app.use('/api/v1/guardians', guardianRoutes);
app.use('/api/v1/safe-places', safePlaceRoutes);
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

// ──────────────────────────────────────────────
// 404 Handler
// ──────────────────────────────────────────────
app.use('*', (req: Request, _res: Response) => {
  throw new NotFoundError(`Route ${req.originalUrl} not found on this server`);
});

// ──────────────────────────────────────────────
// Global Error Handler
// ──────────────────────────────────────────────
app.use(globalErrorHandler);
