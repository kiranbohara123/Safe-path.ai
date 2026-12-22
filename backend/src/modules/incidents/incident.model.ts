import mongoose, { Document, Schema } from 'mongoose';
import { IUser } from '../users/user.model';

export enum IncidentType {
  HARASSMENT = 'harassment',
  SUSPICIOUS_ACTIVITY = 'suspicious_activity',
  POOR_LIGHTING = 'poor_lighting',
  NO_CROWD = 'no_crowd',
  UNSAFE_AREA = 'unsafe_area',
  OTHER = 'other',
}

export interface IIncidentComment {
  user: mongoose.Types.ObjectId | IUser;
  text: string;
  createdAt: Date;
}

export interface IIncident extends Document {
  reporter: mongoose.Types.ObjectId | IUser;
  type: IncidentType;
  description: string;
  location: {
    type: string;
    coordinates: number[]; // [longitude, latitude]
  };
  address?: string;
  mediaUrls?: string[];
  upvotedBy: mongoose.Types.ObjectId[];
  downvotedBy: mongoose.Types.ObjectId[];
  comments: IIncidentComment[];
  isVerified: boolean;
  status: 'active' | 'under_review' | 'removed';
  confidenceScore: number;
  reliabilityFlags: string[];
  moderationState: 'pending' | 'approved' | 'flagged' | 'rejected';
  fingerprint?: string;
  createdAt: Date;
  updatedAt: Date;
}

const commentSchema = new Schema<IIncidentComment>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, required: true, trim: true },
  createdAt: { type: Date, default: Date.now },
});

const incidentSchema = new Schema<IIncident>(
  {
    reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: Object.values(IncidentType), required: true },
    description: { type: String, required: true, trim: true },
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
    address: { type: String },
    mediaUrls: [{ type: String }],
    upvotedBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    downvotedBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    comments: [commentSchema],
    isVerified: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'under_review', 'removed'], default: 'active' },
    confidenceScore: { type: Number, default: 0.5, min: 0, max: 1 },
    reliabilityFlags: [{ type: String }],
    moderationState: { type: String, enum: ['pending', 'approved', 'flagged', 'rejected'], default: 'pending' },
    fingerprint: { type: String, unique: true, sparse: true },
  },
  { timestamps: true }
);

incidentSchema.index({ location: '2dsphere' });
incidentSchema.index({ type: 1 });
incidentSchema.index({ status: 1 });
incidentSchema.index({ createdAt: -1 });

export const Incident = mongoose.model<IIncident>('Incident', incidentSchema);
