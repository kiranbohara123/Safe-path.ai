import mongoose, { Document, Schema } from 'mongoose';

export interface IAchievement extends Document {
  name: string;
  description: string;
  iconUrl?: string;
  points: number;
  criteria: {
    type: string; // e.g., 'SAFE_TRIPS', 'COMMUNITY_ALERTS', 'SOS_USED'
    threshold: number; // e.g., 5 trips
  };
  createdAt: Date;
  updatedAt: Date;
}

const achievementSchema = new Schema<IAchievement>(
  {
    name: { type: String, required: true, unique: true },
    description: { type: String, required: true },
    iconUrl: { type: String },
    points: { type: Number, default: 0 },
    criteria: {
      type: { type: String, required: true },
      threshold: { type: Number, required: true },
    },
  },
  { timestamps: true }
);

export const Achievement = mongoose.model<IAchievement>('Achievement', achievementSchema);
