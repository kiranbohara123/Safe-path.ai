import mongoose, { Document, Schema } from 'mongoose';

export type TransportMode = 'walk' | 'car' | 'scooter' | 'transit';
export type TripStatus = 'completed' | 'ongoing' | 'cancelled';

export interface ITrip extends Document {
  user: mongoose.Types.ObjectId;
  origin: {
    address: string;
    coordinates: number[];
  };
  destination: {
    address: string;
    coordinates: number[];
  };
  distance: string;
  duration: string;
  safetyScore: number;
  transportMode: TransportMode;
  status: TripStatus;
  guardianNotified: boolean;
  routeCoordinates: number[][];
  startedAt: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const tripSchema = new Schema<ITrip>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    origin: {
      address: { type: String, required: true },
      coordinates: { type: [Number], required: true },
    },
    destination: {
      address: { type: String, required: true },
      coordinates: { type: [Number], required: true },
    },
    distance: { type: String, required: true },
    duration: { type: String, required: true },
    safetyScore: { type: Number, required: true, min: 0, max: 100 },
    transportMode: {
      type: String,
      enum: ['walk', 'car', 'scooter', 'transit'],
      default: 'walk',
    },
    status: {
      type: String,
      enum: ['completed', 'ongoing', 'cancelled'],
      default: 'ongoing',
    },
    guardianNotified: { type: Boolean, default: false },
    routeCoordinates: [[Number]],
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

tripSchema.index({ user: 1, createdAt: -1 });

export const Trip = mongoose.model<ITrip>('Trip', tripSchema);
