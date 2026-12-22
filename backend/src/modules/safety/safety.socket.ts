import { Server, Socket } from 'socket.io';
import { SafetySession, SafetyState, RecordingState, SOSState } from './safety-session.model';
import { SafetyEvent, SafetyEventType } from './safety-event.model';
import { Guardian } from '../guardians/guardian.model';
import { SmsService } from '../sos/sms.service';
import { logger } from '../../core/logger';
import {
  processGPSReading,
  GPSReading,
  StateMachineState,
  forceSOSState,
  userContinuedAnyway,
  forceResolved
} from './engines/route-deviation.engine';

export const setupSafetySockets = (io: Server) => {
  io.on('connection', (socket: Socket) => {
    const user = socket.data?.user;
    if (!user) return; // Auth handled by the SOS socket middleware already applied to io

    socket.on('safety:join_driver_room', () => {
      socket.join(`safety_driver:${user.id}`);
      logger.info(`Driver ${user.id} joined safety driver room`);
    });

    // ─── Real-time location update (Authoritative State Machine) ───
    socket.on('safety:location_update', async (data) => {
      try {
        const { sessionId, latitude, longitude, accuracy, speed, heading, sequenceId, timestamp } = data;
        if (!sessionId) return;

        const session = await SafetySession.findById(sessionId);
        if (!session) return;

        // Authorization
        if (session.userId.toString() !== user.id && session.driverId?.toString() !== user.id) {
          logger.warn(`Unauthorized location update attempt by ${user.id} on session ${sessionId}`);
          return;
        }

        // Duplicate / Out-of-order packet protection (Monotonic timestamps & Sequences)
        const incomingTimestamp = timestamp || Date.now();
        if (session.lastProcessedTimestamp && incomingTimestamp <= session.lastProcessedTimestamp) {
          logger.warn(`Dropping stale/duplicate packet. Incoming: ${incomingTimestamp}, Last: ${session.lastProcessedTimestamp}`);
          return; // Ignore older or duplicate packets
        }
        
        // Handle sequence if provided
        if (sequenceId !== undefined) {
          if (session.lastSequenceId !== undefined && sequenceId <= session.lastSequenceId) {
             logger.warn(`Dropping duplicate/stale sequence. Incoming: ${sequenceId}, Last: ${session.lastSequenceId}`);
             return;
          }
        }

        // Skip if session already resolved
        if (session.safetyState === SafetyState.RESOLVED) return;

        const gps: GPSReading = {
          latitude,
          longitude,
          accuracy: accuracy || 10,
          speed,
          heading,
          timestamp: incomingTimestamp,
          sequenceId
        };

        const currentStateMachine: StateMachineState = {
          currentState: session.safetyState,
          deviation: {
            isDeviating: session.deviation?.isDeviating || false,
            distance: session.deviationDistance || session.deviation?.distance || 0,
            duration: session.deviationDuration || session.deviation?.duration || 0,
            consecutiveReadings: session.consecutiveDeviations || session.deviation?.consecutiveReadings || 0,
            startTime: session.deviationStartTime ? session.deviationStartTime.getTime() : (session.deviation?.startTime ? session.deviation.startTime.getTime() : null),
            userContinuedAnyway: session.userContinuedAnyway || session.deviation?.userContinuedAnyway || false,
            lastValidPosition: session.deviation?.lastValidPosition,
            lastValidTimestamp: session.deviation?.lastValidTimestamp ? session.deviation.lastValidTimestamp.getTime() : undefined,
            confidence: session.deviation?.confidence as any || 'HIGH'
          },
          lastWarningTime: session.lastWarningTime ? session.lastWarningTime.getTime() : null,
          lastDriverNotifyTime: session.lastDriverNotifyTime ? session.lastDriverNotifyTime.getTime() : null,
        };

        // Extract coordinates correctly (handling array structure from model)
        const plannedCoords = session.plannedRoute?.coordinates || [];
        
        // Ensure coords are in [lat, lng] format for the engine.
        // Wait, MongoDB stores [lng, lat]. Our model says `coordinates: [[Number]]`.
        // We must pass [lat, lng] to engine.
        const mappedCoords: [number, number][] = plannedCoords.map((coord: any) => [coord[1], coord[0]]);

        const transition = processGPSReading(gps, mappedCoords, currentStateMachine);
        const { newState, action, machineState } = transition;
        const previousState = session.safetyState;

        // Apply changes to session
        session.currentLocation = {
          type: 'Point',
          coordinates: [longitude, latitude], // Mongo is [lng, lat]
          accuracy,
          speed,
          heading,
          timestamp: new Date(),
        };

        session.safetyState = newState;
        
        // DEPRECATED: Dual writing for migration compatibility
        session.deviationDistance = machineState.deviation.distance;
        session.deviationDuration = machineState.deviation.duration;
        session.consecutiveDeviations = machineState.deviation.consecutiveReadings;
        session.deviationStartTime = machineState.deviation.startTime ? new Date(machineState.deviation.startTime) : undefined;
        session.lastWarningTime = machineState.lastWarningTime ? new Date(machineState.lastWarningTime) : undefined;
        session.lastDriverNotifyTime = machineState.lastDriverNotifyTime ? new Date(machineState.lastDriverNotifyTime) : undefined;
        session.userContinuedAnyway = machineState.deviation.userContinuedAnyway;
        
        // NEW STRUCTURE
        session.deviation.isDeviating = machineState.deviation.isDeviating;
        session.deviation.distance = machineState.deviation.distance;
        session.deviation.duration = machineState.deviation.duration;
        session.deviation.consecutiveReadings = machineState.deviation.consecutiveReadings;
        session.deviation.startTime = machineState.deviation.startTime ? new Date(machineState.deviation.startTime) : undefined;
        session.deviation.userContinuedAnyway = machineState.deviation.userContinuedAnyway;
        session.deviation.lastValidPosition = machineState.deviation.lastValidPosition;
        session.deviation.lastValidTimestamp = machineState.deviation.lastValidTimestamp ? new Date(machineState.deviation.lastValidTimestamp) : undefined;
        session.deviation.confidence = machineState.deviation.confidence;

        session.lastProcessedTimestamp = incomingTimestamp;
        if (sequenceId !== undefined) session.lastSequenceId = sequenceId;

        // Handle Side-Effects based on Action
        if (action === 'warn_user') {
          socket.emit('safety:warning_deviation', {
            deviationDistance: machineState.deviation.distance,
            deviationDuration: machineState.deviation.duration
          });
        }

        if (action === 'notify_driver' || (newState === SafetyState.DRIVER_NOTIFIED && previousState !== SafetyState.DRIVER_NOTIFIED)) {
          session.driverNotifiedAt = new Date();
          session.locationSharingActive = true;

          if (session.driverId) {
            io.to(`safety_driver:${session.driverId}`).emit('safety:driver_alert', {
              sessionId: session._id,
              userId: user.id,
              userName: `${user.firstName} ${user.lastName}`,
              userPhone: user.phoneNumber,
              deviationDistance: machineState.deviation.distance,
              deviationDuration: machineState.deviation.duration,
              safetyState: newState,
              currentLocation: session.currentLocation,
              driverNotifiedAt: session.driverNotifiedAt,
              sosActive: session.sosActive,
            });
          }

          io.to(`guardian_room:${user.id}`).emit('safety:deviation_alert', {
            sessionId: session._id,
            deviationDistance: machineState.deviation.distance,
            deviationDuration: machineState.deviation.duration,
            safetyState: newState,
            currentLocation: session.currentLocation,
          });

          // SMS to guardians
          try {
            const guardians = await Guardian.find({ user: user.id });
            const lat = session.currentLocation?.coordinates?.[1] || 0;
            const lng = session.currentLocation?.coordinates?.[0] || 0;
            for (const guardian of guardians) {
              await SmsService.sendEmergencySms(
                guardian.phone,
                `⚠️ SafePath Alert: ${user.firstName} has deviated ${Math.round(machineState.deviation.distance || 0)}m from their safe route for ${machineState.deviation.duration || 0}s. Location: https://maps.google.com/maps?q=${lat},${lng}`
              );
            }
          } catch (smsErr) {
            logger.error('SMS send failed during deviation alert', smsErr);
          }
        }

        if (action === 'back_on_route' || (newState === SafetyState.NAVIGATING && previousState !== SafetyState.NAVIGATING && previousState !== SafetyState.IDLE)) {
          if (session.driverId) {
            io.to(`safety_driver:${session.driverId}`).emit('safety:back_on_route', {
              sessionId: session._id,
            });
          }
          socket.emit('safety:state_confirmed', {
            sessionId: session._id,
            safetyState: SafetyState.NAVIGATING,
          });
        }

        await session.save();

        if (newState !== previousState) {
          await SafetyEvent.create({
            sessionId: session._id,
            type: SafetyEventType.STATE_CHANGE,
            location: { type: 'Point', coordinates: [longitude, latitude] },
            metadata: {
              from: previousState,
              to: newState,
              deviationDistance: machineState.deviation.distance,
              deviationDuration: machineState.deviation.duration,
              accuracy: gps.accuracy,
              sequenceId: gps.sequenceId,
              confidence: transition.machineState.deviation.lastValidTimestamp ? 'HIGH/MEDIUM' : 'LOW',
              reason: transition.reason || 'authoritative_gps_update'
            },
          });
          
          // Notify user of their new authoritative state
          socket.emit('safety:state_confirmed', {
            sessionId: session._id,
            safetyState: newState,
          });
        }

        // Standard broadcast to driver/guardian
        if (session.driverId) {
          io.to(`safety_driver:${session.driverId}`).emit('safety:user_location', {
            sessionId,
            latitude,
            longitude,
            accuracy,
            speed,
            heading,
            deviationDistance: machineState.deviation.distance,
            safetyState: session.safetyState,
            timestamp: new Date(),
          });
        }

        io.to(`guardian_room:${user.id}`).emit('safety:user_location', {
          sessionId,
          latitude,
          longitude,
          deviationDistance: machineState.deviation.distance,
          safetyState: session.safetyState,
        });

      } catch (error) {
        logger.error('Error in safety:location_update', error);
      }
    });

    // ─── Explicit State Override (SOS, Continue Anyway) ──────
    socket.on('safety:state_change', async (data) => {
      try {
        const { sessionId, newState } = data;
        if (!sessionId) return;

        const session = await SafetySession.findById(sessionId);
        if (!session) return;

        if (session.userId.toString() !== user.id) {
          logger.warn(`Unauthorized state change attempt by ${user.id} on session ${sessionId}`);
          return;
        }

        const previousState = session.safetyState;

        const currentStateMachine: StateMachineState = {
          currentState: session.safetyState,
          deviation: {
            isDeviating: session.deviation?.isDeviating || false,
            distance: session.deviationDistance || session.deviation?.distance || 0,
            duration: session.deviationDuration || session.deviation?.duration || 0,
            consecutiveReadings: session.consecutiveDeviations || session.deviation?.consecutiveReadings || 0,
            startTime: session.deviationStartTime ? session.deviationStartTime.getTime() : (session.deviation?.startTime ? session.deviation.startTime.getTime() : null),
            userContinuedAnyway: session.userContinuedAnyway || session.deviation?.userContinuedAnyway || false,
            lastValidPosition: session.deviation?.lastValidPosition,
            lastValidTimestamp: session.deviation?.lastValidTimestamp ? session.deviation.lastValidTimestamp.getTime() : undefined,
            confidence: session.deviation?.confidence as any || 'HIGH'
          },
          lastWarningTime: session.lastWarningTime ? session.lastWarningTime.getTime() : null,
          lastDriverNotifyTime: session.lastDriverNotifyTime ? session.lastDriverNotifyTime.getTime() : null,
        };

        let updatedMachine = currentStateMachine;

        if (newState === SafetyState.SOS_ACTIVE) {
          updatedMachine = forceSOSState(currentStateMachine, true); // Authorized explicit SOS
          session.sosActive = true;
          session.sos.state = SOSState.ACTIVE_SILENT;
          session.sos.updatedAt = new Date();
          
          if (session.driverId) {
            io.to(`safety_driver:${session.driverId}`).emit('safety:sos_active', {
              sessionId: session._id,
              userId: user.id,
              userName: `${user.firstName} ${user.lastName}`,
              currentLocation: session.currentLocation,
            });
          }
          io.to(`guardian_room:${user.id}`).emit('safety:sos_active', {
            sessionId: session._id,
            currentLocation: session.currentLocation,
          });
        } else if (newState === SafetyState.NAVIGATING && previousState === SafetyState.USER_WARNED) {
          // User selected "I am safe, continue"
          updatedMachine = userContinuedAnyway(currentStateMachine);
        } else if (newState === SafetyState.RESOLVED) {
          updatedMachine = forceResolved(currentStateMachine);
          session.endedAt = new Date();
          session.locationSharingActive = false;
          session.audioSharingActive = false;
          session.videoSharingActive = false;
          session.recording.state = RecordingState.INACTIVE;
          session.recording.updatedAt = new Date();
          session.sos.state = SOSState.RESOLVED;
          session.sos.updatedAt = new Date();
        } else {
          // Ignore arbitrary client state changes to prevent spoofing
          logger.warn(`Client attempted unauthorized state change to ${newState}`);
          return;
        }

        session.safetyState = updatedMachine.currentState;
        
        // Legacy fields
        session.userContinuedAnyway = updatedMachine.deviation.userContinuedAnyway;
        session.deviationDistance = updatedMachine.deviation.distance;
        session.deviationDuration = updatedMachine.deviation.duration;
        session.consecutiveDeviations = updatedMachine.deviation.consecutiveReadings;
        
        // Structured fields
        session.deviation.isDeviating = updatedMachine.deviation.isDeviating;
        session.deviation.distance = updatedMachine.deviation.distance;
        session.deviation.duration = updatedMachine.deviation.duration;
        session.deviation.consecutiveReadings = updatedMachine.deviation.consecutiveReadings;
        session.deviation.userContinuedAnyway = updatedMachine.deviation.userContinuedAnyway;

        await session.save();

        await SafetyEvent.create({
          sessionId: session._id,
          type: SafetyEventType.STATE_CHANGE,
          location: session.currentLocation
            ? { type: 'Point', coordinates: session.currentLocation.coordinates }
            : undefined,
          metadata: {
            from: previousState,
            to: session.safetyState,
            reason: 'explicit_user_override'
          },
        });

        socket.emit('safety:state_confirmed', {
          sessionId: session._id,
          safetyState: session.safetyState,
        });
      } catch (error) {
        logger.error('Error in safety:state_change', error);
      }
    });

    // ─── Session Recovery ─────────────────────────────────────────
    socket.on('safety:sync_state', async (data) => {
      try {
        const { sessionId } = data;
        if (!sessionId) return;

        const session = await SafetySession.findById(sessionId);
        if (!session) return;

        // Ensure authorization
        if (session.userId.toString() !== user.id && session.driverId?.toString() !== user.id) {
           return;
        }

        socket.emit('safety:state_confirmed', {
          sessionId: session._id,
          safetyState: session.safetyState,
          deviationDistance: session.deviationDistance,
          deviationDuration: session.deviationDuration,
          sosActive: session.sosActive,
          lastProcessedTimestamp: session.lastProcessedTimestamp
        });
      } catch (error) {
        logger.error('Error in safety:sync_state', error);
      }
    });

    // ─── Driver acknowledges safety alert ────────────────────
    socket.on('safety:driver_acknowledge', async (data) => {
      try {
        const { sessionId } = data;
        const session = await SafetySession.findById(sessionId);
        if (!session || session.driverId?.toString() !== user.id || !user.isDriver || !user.isVerified) return;

        session.driverAcknowledgedAt = new Date();
        await session.save();

        await SafetyEvent.create({
          sessionId: session._id,
          type: SafetyEventType.DRIVER_ACKNOWLEDGED,
          metadata: { driverId: user.id },
        });

        io.to(`user:${session.userId}`).emit('safety:driver_acknowledged', {
          sessionId: session._id,
          driverName: `${user.firstName} ${user.lastName}`,
        });
      } catch (error) {
        logger.error('Error in safety:driver_acknowledge', error);
      }
    });
  });
};
