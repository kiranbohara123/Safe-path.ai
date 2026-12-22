import { Server, Socket } from 'socket.io';
import { isObjectIdOrHexString } from 'mongoose';
import { Guardian } from '../guardians/guardian.model';
import { Trip } from './trip.model';
import { logger } from '../../core/logger';

export const setupTripSockets = (io: Server) => {
  // We can use the same io instance that already has the authentication middleware from sos.socket,
  // but just in case this is called independently or namespaces are used:
  // If the same io instance is used, the middleware from sos.socket will run if set globally on `io`.

  io.on('connection', (socket: Socket) => {
    // Expected that socket.data.user is populated by global middleware

    const user = socket.data.user;
    socket.on('trip:join_room', async (data) => {
      if (!isObjectIdOrHexString(data?.tripId)) return;
      try {
        const trip = await Trip.findById(data.tripId).select('user');
        if (!trip) return;
        if (String(trip.user) !== user.id &&
            !(user.isVerified && await Guardian.exists({user: trip.user, email: user.email, isTracking: true}))) return;
        await socket.join('trip:' + trip.id);
      } catch { logger.error('Could not verify trip membership'); }
    });

    socket.on('trip:update_location', async (data) => {
      try {
        const { tripId, latitude, longitude } = data;
        if (!isObjectIdOrHexString(tripId) || !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
            Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return;
        const updated = await Trip.updateOne({ _id: tripId, user: user.id, status: 'ongoing' },
          { $push: { routeCoordinates: [longitude, latitude] } });
        if (!updated.matchedCount) return;
        
        // Broadcast location to anyone tracking the trip (e.g. guardians)
        socket.to(`trip:${tripId}`).emit('trip:location_update', {
          tripId,
          latitude,
          longitude,
          timestamp: new Date(),
        });

      } catch (error) {
        logger.error('Error updating trip location', error);
      }
    });

    socket.on('trip:status_change', async (data) => {
      try {
        const { tripId, status } = data;
        if (!isObjectIdOrHexString(tripId) || !['completed', 'cancelled'].includes(status) ||
            !await Trip.exists({ _id: tripId, user: user.id })) return;
        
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
