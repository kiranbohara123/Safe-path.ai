import mongoose, { Document, Schema } from 'mongoose';

// ─── Safety States ───────────────────────────────────────────
export enum SafetyState {
  IDLE = 'IDLE',
  NAVIGATING = 'NAVIGATING',
  MINOR_DEVIATION = 'MINOR_DEVIATION',
  USER_WARNED = 'USER_WARNED',
  PERSISTENT_DEVIATION = 'PERSISTENT_DEVIATION',
  DRIVER_NOTIFIED = 'DRIVER_NOTIFIED',
  EVIDENCE_SHARING = 'EVIDENCE_SHARING',
  SOS_ACTIVE = 'SOS_ACTIVE',
  RESOLVED = 'RESOLVED',
}

export enum ConnectionState {
  ONLINE = 'ONLINE',
  DEGRADED = 'DEGRADED',
  OFFLINE = 'OFFLINE',
}

export enum SafeArrivalState {
  PENDING = 'PENDING',
  ARRIVED_SAFE = 'ARRIVED_SAFE',
  FAILURE_TRIGGERED = 'FAILURE_TRIGGERED',
}

// ─── Centralized Sub-States (Phase 1 Refactor) ───────────────

export enum RecordingState {
  INACTIVE = 'INACTIVE',
  AUDIO_ONLY = 'AUDIO_ONLY',
  VIDEO_ONLY = 'VIDEO_ONLY',
  AUDIO_VIDEO = 'AUDIO_VIDEO',
  UNAVAILABLE = 'UNAVAILABLE',
}

export enum LocationState {
  TRACKING_ACTIVE = 'TRACKING_ACTIVE',
  TRACKING_PAUSED = 'TRACKING_PAUSED',
  SHARING_WITH_TRUSTED = 'SHARING_WITH_TRUSTED',
  SHARING_WITH_EMERGENCY = 'SHARING_WITH_EMERGENCY',
  SIGNAL_LOST = 'SIGNAL_LOST',
}

export enum SOSState {
  INACTIVE = 'INACTIVE',
  COUNTDOWN = 'COUNTDOWN',
  ACTIVE_SILENT = 'ACTIVE_SILENT',
  ACTIVE_AUDIBLE = 'ACTIVE_AUDIBLE',
  ACKNOWLEDGED = 'ACKNOWLEDGED',
  RESOLVED = 'RESOLVED',
}

export interface IConsentState {
  location: boolean;
  audio: boolean;
  video: boolean;
  updatedAt: Date;
}

export interface IDeviationState {
  isDeviating: boolean;
  distance: number;
  duration: number; // seconds
  consecutiveReadings: number;
  startTime?: Date;
  userContinuedAnyway: boolean;
  lastValidPosition?: [number, number];
  lastValidTimestamp?: Date;
  confidence: string; // 'HIGH' | 'MEDIUM' | 'LOW'
}

export interface ISafetyEscalation {
  level: string; // 'WARNING', 'DRIVER_NOTIFY', 'EMERGENCY'
  triggeredAt?: Date;
  resolvedAt?: Date;
  reason?: string;
  source?: string;
  acknowledgedAt?: Date;
}

export interface ISafetyEvent {
  eventId: mongoose.Types.ObjectId;
  eventType: string;
  timestamp: Date;
  location?: { coordinates: [number, number]; accuracy?: number };
  details: any;
}

export interface ISafetyAlert {
  alertId: mongoose.Types.ObjectId;
  type: string;
  message: string;
  timestamp: Date;
  acknowledgedBy?: mongoose.Types.ObjectId;
  acknowledgedAt?: Date;
}

export interface ISafetySession extends Document {
  userId: mongoose.Types.ObjectId;
  driverId?: mongoose.Types.ObjectId;
  trustedContactIds: mongoose.Types.ObjectId[];
  startedAt: Date;
  endedAt?: Date;
  origin: {
    type: string;
    coordinates: [number, number]; // [lng, lat]
  };
  destination: {
    type: string;
    coordinates: [number, number];
  };
  plannedRoute: {
    type: string;
    coordinates: [number, number][];
  };
  currentLocation?: {
    type: string;
    coordinates: [number, number];
    accuracy?: number;
    speed?: number;
    heading?: number;
    timestamp: Date;
  };
  routeStatus: 'ON_ROUTE' | 'DEVIATING' | 'RECALCULATING' | 'ARRIVED';
  // DEPRECATED Fields (Migration Only)
  deviationDistance: number;
  deviationDuration: number; // seconds
  consecutiveDeviations: number;
  deviationStartTime?: Date;
  lastWarningTime?: Date;
  lastDriverNotifyTime?: Date;
  userContinuedAnyway: boolean;
  locationSharingActive: boolean;
  audioSharingActive: boolean;
  videoSharingActive: boolean;
  audioConsent: boolean;
  videoConsent: boolean;
  locationConsent: boolean;
  sosActive: boolean;

  // Primary State
  safetyState: SafetyState;
  
  // Centralized Sub-States
  recording: {
    state: RecordingState;
    updatedAt: Date;
  };
  location: {
    state: LocationState;
    updatedAt: Date;
  };
  sos: {
    state: SOSState;
    updatedAt: Date;
  };
  consent: IConsentState;
  deviation: IDeviationState;
  escalation: ISafetyEscalation;
  safetyScore?: number;
  driverNotifiedAt?: Date;
  driverAcknowledgedAt?: Date;
  sosEventId?: mongoose.Types.ObjectId;
  activeRouteId?: string;
  connectionState: ConnectionState;
  batteryState?: number; // 0 to 100
  timeline: ISafetyEvent[];
  alerts: ISafetyAlert[];
  evidence: mongoose.Types.ObjectId[]; // References to MediaChunk / Evidence models
  safeArrivalState: SafeArrivalState;
  lastProcessedTimestamp?: number;
  lastSequenceId?: number;
  createdAt: Date;
  updatedAt: Date;
}

const safetySessionSchema = new Schema<ISafetySession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    driverId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    trustedContactIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date },
    origin: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true },
    },
    destination: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true },
    },
    plannedRoute: {
      type: { type: String, enum: ['LineString'], default: 'LineString' },
      coordinates: { type: [[Number]], required: true },
    },
    currentLocation: {
      type: { type: String, enum: ['Point'] },
      coordinates: { type: [Number] },
      accuracy: { type: Number },
      speed: { type: Number },
      heading: { type: Number },
      timestamp: { type: Date },
    },
    routeStatus: { type: String, enum: ['ON_ROUTE', 'DEVIATING', 'RECALCULATING', 'ARRIVED'], default: 'ON_ROUTE' },
    
    // DEPRECATED Migration Fields
    deviationDistance: { type: Number, default: 0 },
    deviationDuration: { type: Number, default: 0 },
    consecutiveDeviations: { type: Number, default: 0 },
    deviationStartTime: { type: Date },
    lastWarningTime: { type: Date },
    lastDriverNotifyTime: { type: Date },
    userContinuedAnyway: { type: Boolean, default: false },
    locationSharingActive: { type: Boolean, default: false },
    audioSharingActive: { type: Boolean, default: false },
    videoSharingActive: { type: Boolean, default: false },
    audioConsent: { type: Boolean, default: false },
    videoConsent: { type: Boolean, default: false },
    locationConsent: { type: Boolean, default: true },
    sosActive: { type: Boolean, default: false },

    // Primary State
    safetyState: {
      type: String,
      enum: Object.values(SafetyState),
      default: SafetyState.NAVIGATING,
    },

    // Centralized Sub-States
    recording: {
      state: { type: String, enum: Object.values(RecordingState), default: RecordingState.INACTIVE },
      updatedAt: { type: Date, default: Date.now }
    },
    location: {
      state: { type: String, enum: Object.values(LocationState), default: LocationState.TRACKING_ACTIVE },
      updatedAt: { type: Date, default: Date.now }
    },
    sos: {
      state: { type: String, enum: Object.values(SOSState), default: SOSState.INACTIVE },
      updatedAt: { type: Date, default: Date.now }
    },
    consent: {
      location: { type: Boolean, default: true },
      audio: { type: Boolean, default: false },
      video: { type: Boolean, default: false },
      updatedAt: { type: Date, default: Date.now }
    },
    deviation: {
      isDeviating: { type: Boolean, default: false },
      distance: { type: Number, default: 0 },
      duration: { type: Number, default: 0 },
      consecutiveReadings: { type: Number, default: 0 },
      startTime: { type: Date },
      userContinuedAnyway: { type: Boolean, default: false },
      lastValidPosition: { type: [Number] },
      lastValidTimestamp: { type: Date },
      confidence: { type: String, default: 'HIGH' }
    },
    escalation: {
      level: { type: String, default: 'NONE' },
      triggeredAt: { type: Date },
      resolvedAt: { type: Date },
      reason: { type: String },
      source: { type: String },
      acknowledgedAt: { type: Date }
    },
    safetyScore: { type: Number },
    driverNotifiedAt: { type: Date },
    driverAcknowledgedAt: { type: Date },
    sosEventId: { type: Schema.Types.ObjectId, ref: 'SosEvent' },
    activeRouteId: { type: String },
    connectionState: { type: String, enum: Object.values(ConnectionState), default: ConnectionState.ONLINE },
    batteryState: { type: Number },
    timeline: [
      {
        eventId: { type: Schema.Types.ObjectId, default: () => new mongoose.Types.ObjectId() },
        eventType: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        location: {
          coordinates: { type: [Number] },
          accuracy: { type: Number },
        },
        details: { type: Schema.Types.Mixed },
      },
    ],
    alerts: [
      {
        alertId: { type: Schema.Types.ObjectId, default: () => new mongoose.Types.ObjectId() },
        type: { type: String, required: true },
        message: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        acknowledgedBy: { type: Schema.Types.ObjectId, ref: 'User' },
        acknowledgedAt: { type: Date },
      },
    ],
    evidence: [{ type: Schema.Types.ObjectId, ref: 'MediaChunk' }],
    safeArrivalState: { type: String, enum: Object.values(SafeArrivalState), default: SafeArrivalState.PENDING },
    lastProcessedTimestamp: { type: Number },
    lastSequenceId: { type: Number },
  },
  { timestamps: true }
);

safetySessionSchema.index({ userId: 1, safetyState: 1 });
safetySessionSchema.index({ driverId: 1, safetyState: 1 });

export const SafetySession = mongoose.model<ISafetySession>('SafetySession', safetySessionSchema);
