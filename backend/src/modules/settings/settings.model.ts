import mongoose, { Document, Schema } from 'mongoose';

export interface IUserSettings extends Document {
  user: mongoose.Types.ObjectId;
  darkMode: boolean;
  notifications: {
    push: boolean;
    email: boolean;
    sosAlerts: boolean;
    communityAlerts: boolean;
  };
  privacy: {
    shareLocation: boolean;
    anonymousReporting: boolean;
    showProfilePublicly: boolean;
  };
  defaultTransport: 'walk' | 'car' | 'scooter' | 'transit';
  language: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSettingsSchema = new Schema<IUserSettings>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    darkMode: { type: Boolean, default: false },
    notifications: {
      push: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      sosAlerts: { type: Boolean, default: true },
      communityAlerts: { type: Boolean, default: true },
    },
    privacy: {
      shareLocation: { type: Boolean, default: true },
      anonymousReporting: { type: Boolean, default: false },
      showProfilePublicly: { type: Boolean, default: true },
    },
    defaultTransport: {
      type: String,
      enum: ['walk', 'car', 'scooter', 'transit'],
      default: 'walk',
    },
    language: { type: String, default: 'en' },
  },
  { timestamps: true }
);

export const UserSettings = mongoose.model<IUserSettings>('UserSettings', userSettingsSchema);
