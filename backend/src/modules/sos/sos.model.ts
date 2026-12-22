import mongoose, { Document, Schema } from 'mongoose';
import { IUser } from '../users/user.model';

export interface ITimelineEvent {
  event: string;
  timestamp: Date;
  location?: {
    type: string;
    coordinates: number[];
  };
  description?: string;
}

export interface ISosEvent extends Document {
  user: mongoose.Types.ObjectId | IUser;
  location: {
    type: string;
    coordinates: number[]; // [longitude, latitude]
  };
  status: 'active' | 'resolved';
  resolvedAt?: Date;
  batteryLevel?: number;
  audioRecordingUrl?: string;
  timeline: ITimelineEvent[];
  createdAt: Date;
  updatedAt: Date;
}

const sosEventSchema = new Schema<ISosEvent>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        required: true,
      },
      coordinates: {
        type: [Number],
        required: true,
      },
    },
    status: { type: String, enum: ['active', 'resolved'], default: 'active' },
    resolvedAt: { type: Date },
    batteryLevel: { type: Number },
    audioRecordingUrl: { type: String },
    timeline: [
      {
        event: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        location: {
          type: {
            type: String,
            enum: ['Point'],
          },
          coordinates: {
            type: [Number],
          },
        },
        description: { type: String },
      },
    ],
  },
  { timestamps: true }
);

sosEventSchema.index({ location: '2dsphere' });
sosEventSchema.index({ status: 1 });

export const SosEvent = mongoose.model<ISosEvent>('SosEvent', sosEventSchema);
