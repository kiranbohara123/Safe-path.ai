import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { User } from '../users/user.model';
import { Trip } from './trip.model';
import { logger } from '../../core/logger';

export const setupTripSockets = (io: Server) => {
  // We can use the same io instance that already has the authentication middleware from sos.socket,
  // but just in case this is called independently or namespaces are used:
  // If the same io instance is used, the middleware from sos.socket will run if set globally on `io`.

  io.on('connection', (socket: Socket) => {
    // Expected that socket.data.user is populated by global middleware

    socket.on('trip:join_room', (data) => {
      const { tripId } = data;
      // User can join their own trip room, or a guardian can join to track
      socket.join(`trip:${tripId}`);
      logger.info(`User ${socket.data?.user?.id} joined trip room: ${tripId}`);
    });

    socket.on('trip:update_location', async (data) => {
      try {
        const { tripId, latitude, longitude } = data;
        
        // Broadcast location to anyone tracking the trip (e.g. guardians)
        socket.to(`trip:${tripId}`).emit('trip:location_update', {
          tripId,
          latitude,
          longitude,
          timestamp: new Date(),
        });

        // Optionally, save location points to the DB periodically
        // Note: Doing this on every socket emit might be too heavy; typically you'd batch or throttle it.
        await Trip.findByIdAndUpdate(tripId, {
          $push: { routeCoordinates: [longitude, latitude] }
        });
      } catch (error) {
        logger.error('Error updating trip location', error);
      }
    });

    socket.on('trip:status_change', async (data) => {
      try {
        const { tripId, status } = data; // 'completed', 'cancelled'
        
        socket.to(`trip:${tripId}`).emit('trip:status_updated', {
          tripId,
          status,
          timestamp: new Date(),
        });
      } catch (error) {
        logger.error('Error updating trip status', error);
      }
    });
  });
};
