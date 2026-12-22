import { Request, Response, NextFunction } from 'express';
import { SafetySession, SafetyState, RecordingState, SOSState, LocationState } from './safety-session.model';
import { SafetyEvent, SafetyEventType } from './safety-event.model';
import { MediaChunk } from './media-chunk.model';
import { Guardian } from '../guardians/guardian.model';
import { SmsService } from '../sos/sms.service';
import { logger } from '../../core/logger';
import path from 'path';
import fs from 'fs';
import { LocalDiskStorageProvider } from '../../providers/storage/local-disk-storage.provider';

// For now, instantiate the local disk provider. This can be injected via DI in a larger refactor.
const storageProvider = new LocalDiskStorageProvider();

// ─── Start Safety Session ────────────────────────────────────
export const startSession = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const {
      origin,
      destination,
      plannedRoute,
      activeRouteId,
      audioConsent,
      videoConsent,
      locationConsent,
      driverId,
    } = req.body;

    // End any existing active sessions for this user
    await SafetySession.updateMany(
      { userId, safetyState: { $nin: [SafetyState.RESOLVED, SafetyState.IDLE] } },
      { $set: { safetyState: SafetyState.RESOLVED, endedAt: new Date() } }
    );

    const session = await SafetySession.create({
      userId,
      driverId: driverId || undefined,
      origin: { type: 'Point', coordinates: origin },
      destination: { type: 'Point', coordinates: destination },
      plannedRoute: { type: 'LineString', coordinates: plannedRoute },
      activeRouteId,
      audioConsent: audioConsent || false,
      videoConsent: videoConsent || false,
      locationConsent: locationConsent !== false, // default true
      safetyState: SafetyState.NAVIGATING,
      
      // Centralized Sub-States
      recording: { state: RecordingState.INACTIVE, updatedAt: new Date() },
      location: { state: LocationState.TRACKING_ACTIVE, updatedAt: new Date() },
      sos: { state: SOSState.INACTIVE, updatedAt: new Date() },
      consent: {
        audio: audioConsent || false,
        video: videoConsent || false,
        location: locationConsent !== false,
        updatedAt: new Date()
      },
      deviation: {
        isDeviating: false,
        distance: 0,
        duration: 0,
        consecutiveReadings: 0,
        userContinuedAnyway: false,
        confidence: 'HIGH'
      },
      escalation: {
        level: 'NONE',
      }
    });

    // Record start event
    await SafetyEvent.create({
      sessionId: session._id,
      type: SafetyEventType.NAVIGATION_STARTED,
      location: { type: 'Point', coordinates: origin },
    });

    res.status(201).json({
      status: 'success',
      data: { session },
    });
  } catch (error) {
    next(error);
  }
};

// ─── Update Safety State (Manual Override) ─────────────────────
export const updateState = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    const {
      safetyState,
      currentLocation,
    } = req.body;

    const session = await SafetySession.findOne({ _id: id, userId });
    if (!session) {
      return res.status(404).json({ status: 'error', message: 'Session not found' });
    }

    const previousState = session.safetyState;

    if (currentLocation) {
      session.currentLocation = {
        type: 'Point',
        coordinates: currentLocation.coordinates,
        accuracy: currentLocation.accuracy,
        speed: currentLocation.speed,
        heading: currentLocation.heading,
        timestamp: new Date(),
      };
    }

    // Only allow explicit manual overrides via REST API. 
    // Automatic transitions are handled by the socket's authoritative engine.
    if (safetyState) {
      if (safetyState === SafetyState.SOS_ACTIVE) {
        session.safetyState = SafetyState.SOS_ACTIVE;
        session.sosActive = true;
        session.sos.state = SOSState.ACTIVE_SILENT; // Or appropriate default
        session.sos.updatedAt = new Date();
      } else if (safetyState === SafetyState.RESOLVED) {
        session.safetyState = SafetyState.RESOLVED;
        session.endedAt = new Date();
        session.locationSharingActive = false;
        session.audioSharingActive = false;
        session.videoSharingActive = false;
        session.recording.state = RecordingState.INACTIVE;
        session.recording.updatedAt = new Date();
        session.sos.state = SOSState.RESOLVED;
        session.sos.updatedAt = new Date();
      } else if (safetyState === SafetyState.NAVIGATING && previousState === SafetyState.USER_WARNED) {
        session.safetyState = SafetyState.NAVIGATING;
        session.userContinuedAnyway = true;
        session.deviation.userContinuedAnyway = true;
      } else {
        return res.status(403).json({ 
          status: 'error', 
          message: 'Arbitrary state transitions via REST are forbidden. Use socket location updates.' 
        });
      }
    }

    await session.save();

    // Record state change event
    if (safetyState && safetyState !== previousState) {
      await SafetyEvent.create({
        sessionId: session._id,
        type: SafetyEventType.STATE_CHANGE,
        location: currentLocation
          ? { type: 'Point', coordinates: currentLocation.coordinates }
          : undefined,
        metadata: {
          from: previousState,
          to: safetyState,
          reason: 'manual_rest_override'
        },
      });
    }

    res.status(200).json({
      status: 'success',
      data: { session },
    });
  } catch (error) {
    next(error);
  }
};

// ─── Update Planned Route (Recalculation) ────────────────────
export const updateRoute = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    const { plannedRoute, activeRouteId } = req.body;

    const session = await SafetySession.findOne({ _id: id, userId });
    if (!session) {
      return res.status(404).json({ status: 'error', message: 'Session not found' });
    }

    session.plannedRoute = { type: 'LineString', coordinates: plannedRoute };
    if (activeRouteId) session.activeRouteId = activeRouteId;
    session.deviationDistance = 0;
    session.deviationDuration = 0;
    session.safetyState = SafetyState.NAVIGATING;
    session.deviation.distance = 0;
    session.deviation.duration = 0;
    session.deviation.isDeviating = false;
    session.deviation.consecutiveReadings = 0;
    session.deviation.startTime = undefined;
    await session.save();

    await SafetyEvent.create({
      sessionId: session._id,
      type: SafetyEventType.USER_RECALCULATED_ROUTE,
      metadata: { activeRouteId },
    });

    res.status(200).json({
      status: 'success',
      data: { session },
    });
  } catch (error) {
    next(error);
  }
};

// ─── End Safety Session ──────────────────────────────────────
export const endSession = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    const session = await SafetySession.findOne({ _id: id, userId });
    if (!session) {
      return res.status(404).json({ status: 'error', message: 'Session not found' });
    }

    session.safetyState = SafetyState.RESOLVED;
    session.endedAt = new Date();
    session.locationSharingActive = false;
    session.audioSharingActive = false;
    session.videoSharingActive = false;
    session.recording.state = RecordingState.INACTIVE;
    session.recording.updatedAt = new Date();
    session.sos.state = SOSState.RESOLVED;
    session.sos.updatedAt = new Date();
    await session.save();

    await SafetyEvent.create({
      sessionId: session._id,
      type: SafetyEventType.SESSION_ENDED,
    });

    res.status(200).json({
      status: 'success',
      data: { session },
    });
  } catch (error) {
    next(error);
  }
};

// ─── Driver Acknowledge ──────────────────────────────────────
export const driverAcknowledge = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const driverId = req.user!.id;

    const session = await SafetySession.findById(id);
    if (!session) {
      return res.status(404).json({ status: 'error', message: 'Session not found' });
    }

    if (session.driverId?.toString() !== driverId || !req.user?.isVerified || !req.user?.isDriver) {
      return res.status(403).json({ status: 'error', message: 'Assigned verified driver required' });
    }
    session.driverAcknowledgedAt = new Date();
    await session.save();

    await SafetyEvent.create({
      sessionId: session._id,
      type: SafetyEventType.DRIVER_ACKNOWLEDGED,
      metadata: { driverId },
    });

    res.status(200).json({
      status: 'success',
      data: { session },
    });
  } catch (error) {
    next(error);
  }
};

// ─── Get Session Timeline ────────────────────────────────────
export const getTimeline = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const events = await SafetyEvent.find({ sessionId: id }).sort({ timestamp: 1 });

    res.status(200).json({
      status: 'success',
      data: { events },
    });
  } catch (error) {
    next(error);
  }
};

// ─── Get Active Session ──────────────────────────────────────
export const getActiveSession = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;

    const session = await SafetySession.findOne({
      userId,
      safetyState: { $nin: [SafetyState.RESOLVED, SafetyState.IDLE] },
    }).sort({ createdAt: -1 });

    res.status(200).json({
      status: 'success',
      data: { session },
    });
  } catch (error) {
    next(error);
  }
};

// ─── Upload Media Chunk ──────────────────────────────────────
export const uploadMediaChunk = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    const { sequenceNumber, mediaType, latitude, longitude } = req.body;

    const session = await SafetySession.findOne({ _id: id, userId });
    if (!session) {
      return res.status(404).json({ status: 'error', message: 'Session not found' });
    }

    if (!req.file) {
      return res.status(400).json({ status: 'error', message: 'No media file provided' });
    }

    // Use the Storage Provider to handle the file
    // Note: multer saves to disk temporarily, so we read it, upload it via provider, then delete temp file.
    const fileBuffer = await fs.promises.readFile(req.file.path);
    const storageMetadata = await storageProvider.uploadEvidence({
      sessionId: session._id.toString(),
      userId: userId.toString(),
      sequenceNumber: parseInt(sequenceNumber) || 0,
      mediaType: mediaType || 'video',
      fileBuffer,
      mimeType: req.file.mimetype,
      originalName: req.file.originalname,
    });

    // Clean up multer's temporary file
    await fs.promises.unlink(req.file.path);

    // Create the media chunk record with provider's reference
    const chunk = await MediaChunk.create({
      sessionId: session._id,
      userId,
      type: mediaType || 'video',
      sequenceNumber: parseInt(sequenceNumber) || 0,
      storageReference: storageMetadata.storageReference,
      mimeType: storageMetadata.mimeType,
      sizeBytes: storageMetadata.sizeBytes,
      location: latitude && longitude
        ? { type: 'Point', coordinates: [parseFloat(longitude), parseFloat(latitude)] }
        : undefined,
    });

    // Update session media status
    if (mediaType === 'audio') {
      session.audioSharingActive = true;
      session.recording.state = session.recording.state === RecordingState.VIDEO_ONLY ? RecordingState.AUDIO_VIDEO : RecordingState.AUDIO_ONLY;
      session.recording.updatedAt = new Date();
    } else {
      session.videoSharingActive = true;
      session.recording.state = session.recording.state === RecordingState.AUDIO_ONLY ? RecordingState.AUDIO_VIDEO : RecordingState.VIDEO_ONLY;
      session.recording.updatedAt = new Date();
    }
    await session.save();

    res.status(201).json({
      status: 'success',
      data: { chunk: { id: chunk._id, sequenceNumber: chunk.sequenceNumber } },
    });
  } catch (error) {
    next(error);
  }
};

// ─── Get Driver Safety Alerts ────────────────────────────────
export const getDriverAlerts = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const driverId = req.user!.id;

    const sessions = await SafetySession.find({
      driverId,
      safetyState: {
        $in: [
          SafetyState.DRIVER_NOTIFIED,
          SafetyState.EVIDENCE_SHARING,
          SafetyState.SOS_ACTIVE,
          SafetyState.PERSISTENT_DEVIATION,
        ],
      },
    })
      .populate('userId', 'firstName lastName phoneNumber')
      .sort({ updatedAt: -1 });

    res.status(200).json({
      status: 'success',
      data: { sessions },
    });
  } catch (error) {
    next(error);
  }
};
