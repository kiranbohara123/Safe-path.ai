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

const server = http.createServer(app);

// Setup Socket.IO
export const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      callback(null, true);
    },
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

setupSosSockets(io);
setupTripSockets(io);
setupRideSockets(io);
setupSafetySockets(io);

import { connectRedis } from './config/redis';

const startServer = async () => {
  // Validate safety intelligence configuration
  SafetyIntelligenceService.validateConfiguration();

  // Connect to Database
  await connectDB();
  
  // Connect to Redis
  await connectRedis();

  server.listen(env.PORT, () => {
    logger.info(`Server is running in ${env.NODE_ENV} mode on port ${env.PORT}`);
    logger.info(`API Documentation available at http://localhost:${env.PORT}/api-docs`);
  });
};

startServer();

// Handle unhandled promise rejections
process.on('unhandledRejection', (err: Error) => {
  logger.error('UNHANDLED REJECTION! 💥 Shutting down...', err);
  server.close(() => {
    process.exit(1);
  });
});

process.on('SIGTERM', () => {
  logger.info('👋 SIGTERM RECEIVED. Shutting down gracefully');
  server.close(() => {
    logger.info('💥 Process terminated!');
  });
});
