import mongoose, { Document, Schema } from 'mongoose';

export interface IGuardian extends Document {
  user: mongoose.Types.ObjectId;
  name: string;
  relationship: string;
  phone: string;
  email?: string;
  isOnline: boolean;
  lastActive: Date;
  avatar: string;
  isTracking: boolean;
  shareToken: string;
  createdAt: Date;
  updatedAt: Date;
}

const guardianSchema = new Schema<IGuardian>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    relationship: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true },
    isOnline: { type: Boolean, default: false },
    lastActive: { type: Date, default: Date.now },
    avatar: { type: String, default: '' },
    isTracking: { type: Boolean, default: false },
    shareToken: { type: String, unique: true, sparse: true },
  },
  { timestamps: true }
);

guardianSchema.index({ user: 1, phone: 1 }, { unique: true });

export const Guardian = mongoose.model<IGuardian>('Guardian', guardianSchema);
