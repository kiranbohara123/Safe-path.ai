import http from 'http';
import { app } from './app';
import { env } from './config/env';
import { logger } from './core/logger';
import { connectDB } from './database/connection';
import { Server } from 'socket.io';
import { setupSosSockets } from './modules/sos/sos.socket';
import { setupTripSockets } from './modules/trips/trip.socket';
import { setupRideSockets } from './modules/rides/ride.socket';
import { setupSafetySockets } from './modules/safety/safety.socket';
import { SafetyIntelligenceService } from './modules/safety-intelligence/intelligence.service';
import { setupIntelligenceSockets } from './modules/safety-intelligence/intelligence.socket';

const server = http.createServer(app);

// Setup Socket.IO
export const io = new Server(server, {
  cors: {
    origin: env.NODE_ENV === 'production' ? env.FRONTEND_URL : true,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  allowRequest: (req, callback) => {
    const origin = req.headers.origin;
    callback(null, env.NODE_ENV !== 'production' || !origin || origin === env.FRONTEND_URL);
  },
});

setupSosSockets(io);
setupTripSockets(io);
setupRideSockets(io);
setupSafetySockets(io);
setupIntelligenceSockets(io);

import { connectRedis } from './config/redis';

const startServer = async () => {
  // Validate safety intelligence configuration
  SafetyIntelligenceService.validateConfiguration();

  // Connect to Database
  await connectDB();
  
  // Connect to Redis
  await connectRedis();

  server.listen(Number(env.PORT), '0.0.0.0', () => {
    logger.info(`Server is running in ${env.NODE_ENV} mode on port ${env.PORT}`);
  });
};

startServer().catch(error => {
  logger.error(error.message);
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err: Error) => {
  logger.error('UNHANDLED REJECTION! 💥 Shutting down...', err);
  server.close(() => {
    process.exit(1);
  });
});

process.on('SIGTERM', () => {
  io.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 9000).unref();
});
