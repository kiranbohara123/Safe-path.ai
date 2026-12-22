import mongoose, { Document, Schema } from 'mongoose';

// ─── Safety Event Types ──────────────────────────────────────
export enum SafetyEventType {
  NAVIGATION_STARTED = 'NAVIGATION_STARTED',
  LOCATION_SHARING_STARTED = 'LOCATION_SHARING_STARTED',
  LOCATION_UPDATE = 'LOCATION_UPDATE',
  MINOR_DEVIATION = 'MINOR_DEVIATION',
  USER_WARNED = 'USER_WARNED',
  USER_CONTINUED_ANYWAY = 'USER_CONTINUED_ANYWAY',
  PERSISTENT_DEVIATION = 'PERSISTENT_DEVIATION',
  DRIVER_NOTIFIED = 'DRIVER_NOTIFIED',
  DRIVER_ACKNOWLEDGED = 'DRIVER_ACKNOWLEDGED',
  USER_RECALCULATED_ROUTE = 'USER_RECALCULATED_ROUTE',
  USER_BACK_ON_ROUTE = 'USER_BACK_ON_ROUTE',
  MEDIA_SHARING_STARTED = 'MEDIA_SHARING_STARTED',
  VIDEO_STARTED = 'VIDEO_STARTED',
  AUDIO_STARTED = 'AUDIO_STARTED',
  VIDEO_STOPPED = 'VIDEO_STOPPED',
  AUDIO_STOPPED = 'AUDIO_STOPPED',
  SOS_ACTIVE = 'SOS_ACTIVE',
  SOS_RESOLVED = 'SOS_RESOLVED',
  SESSION_ENDED = 'SESSION_ENDED',
  STATE_CHANGE = 'STATE_CHANGE',
  SMS_SENT = 'SMS_SENT',
}

export interface ISafetyEvent extends Document {
  sessionId: mongoose.Types.ObjectId;
  type: SafetyEventType;
  timestamp: Date;
  location?: {
    type: string;
    coordinates: [number, number]; // [lng, lat]
  };
  metadata?: Record<string, any>;
  createdAt: Date;
}

const safetyEventSchema = new Schema<ISafetyEvent>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: 'SafetySession', required: true, index: true },
    type: {
      type: String,
      enum: Object.values(SafetyEventType),
      required: true,
    },
    timestamp: { type: Date, default: Date.now },
    location: {
      type: { type: String, enum: ['Point'] },
      coordinates: { type: [Number] },
    },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

safetyEventSchema.index({ sessionId: 1, timestamp: 1 });

export const SafetyEvent = mongoose.model<ISafetyEvent>('SafetyEvent', safetyEventSchema);
