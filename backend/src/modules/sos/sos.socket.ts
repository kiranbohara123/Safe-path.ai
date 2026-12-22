import { isObjectIdOrHexString } from 'mongoose';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { User, IUser } from '../users/user.model';
import { SosEvent, ISosEvent } from './sos.model';
import { Guardian } from '../guardians/guardian.model';
import { logger } from '../../core/logger';

export const setupSosSockets = (io: Server) => {
  // Middleware to authenticate socket connections
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) {
        return next(new Error('Authentication error: Token missing'));
      }
      
      const decoded = jwt.verify(token, env.JWT_SECRET) as { id: string };
      const user = await User.findById(decoded.id);
      
      if (!user) {
        return next(new Error('Authentication error: User not found'));
      }
      
      socket.data.user = user;
      next();
    } catch (_error) {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user as IUser;
    logger.info(`User connected to SOS socket: ${user.id}`);

    // Join personal room for private alerts
    socket.join(`user:${user.id}`);

    const isGuardian = async (ward: unknown) => Boolean(user.isVerified && isObjectIdOrHexString(ward) &&
      await Guardian.exists({user: ward, email: user.email, isTracking: true}));
    socket.on('sos:join_guardian_room', async (data) => {
      try {
        if (await isGuardian(data?.wardUserId)) await socket.join('guardian_room:' + data.wardUserId);
      } catch { logger.error('Could not verify guardian membership'); }
    });

    socket.on('sos:trigger', async (data) => {
      try {
        const { latitude, longitude, batteryLevel } = data;
        
        const sos = await SosEvent.create({
          user: user.id,
          location: {
            type: 'Point',
            coordinates: [longitude, latitude],
          },
          batteryLevel,
          status: 'active',
          timeline: [
            {
              event: 'SOS Triggered',
              timestamp: new Date(),
              location: { type: 'Point', coordinates: [longitude, latitude] },
              description: 'User manually triggered SOS via WebSocket.',
            }
          ]
        });

        logger.warn('Emergency event recorded');

        // Emit to all guardians watching this user
        const guardianRoom = `guardian_room:${user.id}`;
        io.to(guardianRoom).emit('sos:alert', {
          id: sos._id,
          user: {
            id: user.id,
            name: `${user.firstName} ${user.lastName}`,
            phone: user.phoneNumber,
          },
          location: { latitude, longitude },
          timestamp: sos.createdAt,
        });

        socket.emit('sos:confirmed', { id: sos._id });
      } catch (error) {
        logger.error('Error handling SOS trigger', error);
        socket.emit('error', { message: 'Failed to process SOS trigger' });
      }
    });

    socket.on('sos:update_location', async (data) => {
      try {
        const { sosId, latitude, longitude } = data;
        
        if (!isObjectIdOrHexString(sosId)) return;
        const updated = await SosEvent.findOneAndUpdate({ _id: sosId, user: user.id }, {
          location: {
            type: 'Point',
            coordinates: [longitude, latitude],
          }
        });

        if (!updated) return;
        // Push location event to timeline if significant change? 
        // We'll skip pushing every single coordinate to the timeline to avoid massive array growth,
        // and just broadcast it to the guardians.

        io.to(`guardian_room:${user.id}`).emit(`sos:location_update`, { 
          sosId,
          latitude, 
          longitude 
        });
      } catch (error) {
        logger.error('Error updating SOS location', error);
      }
    });

    socket.on('sos:acknowledge', async (data) => {
      try {
        const { sosId } = data;
        // The guardian is acknowledging the SOS
        if (!isObjectIdOrHexString(sosId)) return;
        const sos = await SosEvent.findById(sosId);
        if (sos) {
          const wardId = typeof sos.user === 'object' && '_id' in sos.user ? sos.user._id : sos.user;
          
          if (!await isGuardian(wardId)) return;
          // Send reassurance back to the user who triggered it
          io.to(`user:${wardId}`).emit('sos:acknowledged_by_guardian', {
            guardianName: `${user.firstName} ${user.lastName}`,
            guardianId: user.id,
          });

          // Add to timeline
          sos.timeline.push({
            event: 'Guardian Acknowledged',
            timestamp: new Date(),
            description: `${user.firstName} ${user.lastName} has acknowledged the emergency.`,
          });
          await sos.save();
        }
      } catch (error) {
        logger.error('Error acknowledging SOS', error);
      }
    });

    socket.on('sos:duress', async (data) => {
      try {
        const { latitude, longitude } = data;
        logger.warn('Emergency event recorded');
        
        // Broadcast SILENT emergency to guardians and police
        io.to(`guardian_room:${user.id}`).emit('sos:duress_alert', {
          userId: user.id,
          message: 'DURESS PIN ENTERED. Victim is in immediate danger but pretending to be safe.',
          location: { latitude, longitude }
        });
      } catch (e) {
        logger.error('Error handling duress pin', e);
      }
    });

    socket.on('sos:dashcam_stream', (chunk) => {
      // In a full production system, we would pipe this to AWS S3 or a media server
      // For real-time evidence broadcast, we stream directly to the guardians
      const guardianRoom = `guardian_room:${user.id}`;
      io.to(guardianRoom).emit('sos:dashcam_broadcast', {
        userId: user.id,
        chunk: chunk
      });
      // We could also broadcast to the nearest safe place or police dashboard here
    });

    socket.on('disconnect', () => {
      logger.info(`User disconnected from SOS socket: ${user.id}`);
    });
  });
};
