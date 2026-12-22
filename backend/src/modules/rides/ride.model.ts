import mongoose, { Document, Schema } from 'mongoose';

export enum RideStatus {
  REQUESTED = 'requested',
  ACCEPTED = 'accepted',
  ARRIVED = 'arrived',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export interface IRide extends Document {
  riderId: mongoose.Types.ObjectId;
  driverId?: mongoose.Types.ObjectId;
  status: RideStatus;
  pickupLocation: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };
  destinationLocation: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };
  aiSafeRouteGeometry: any; // Storing the GeoJSON LineString of the verified route
  driverLiveLocation?: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };
  pickupCode?: string;
  pinAttempts: number;
  simulated: boolean;
  examPairKey?: string;
  riderName?: string;
  pickupName?: string;
  destinationName?: string;
  routeDistanceMeters?: number;
  routeDurationMinutes?: number;
  driverSummary?: Record<string, string>;
  vehicleClass: 'standard' | 'comfort' | 'xl';
  estimate: number;
  rating?: number;
  createdAt: Date;
  updatedAt: Date;
}

const rideSchema = new Schema<IRide>(
  {
    pickupCode: { type: String, select: false },
    pinAttempts: { type: Number, default: 0 },
    simulated: { type: Boolean, default: false },
    examPairKey: { type: String, index: true },
    riderName: { type: String, maxlength: 50 },
    pickupName: { type: String, maxlength: 160 },
    destinationName: { type: String, maxlength: 160 },
    routeDistanceMeters: { type: Number, min: 0 },
    routeDurationMinutes: { type: Number, min: 0 },
    driverSummary: { type: Schema.Types.Mixed },
    vehicleClass: { type: String, enum: ['standard', 'comfort', 'xl'], default: 'standard' },
    estimate: { type: Number, min: 0 },
    rating: { type: Number, min: 1, max: 5 },
    riderId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    driverId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    status: { type: String, enum: Object.values(RideStatus), default: RideStatus.REQUESTED },
    pickupLocation: {
      type: { type: String, enum: ['Point'], required: true },
      coordinates: { type: [Number], required: true },
    },
    destinationLocation: {
      type: { type: String, enum: ['Point'], required: true },
      coordinates: { type: [Number], required: true },
    },
    aiSafeRouteGeometry: { type: Schema.Types.Mixed, required: true },
    driverLiveLocation: {
      type: { type: String, enum: ['Point'] },
      coordinates: { type: [Number] },
    },
  },
  {
    timestamps: true,
  }
);

// MongoDB 6+ enforces a single open booking even across simultaneous tabs.
rideSchema.index({ riderId: 1 }, { name: 'one_open_booking', unique: true,
  partialFilterExpression: { status: { $in: ['requested', 'accepted', 'arrived', 'in_progress'] } } });
rideSchema.index({ driverId: 1 }, { name: 'one_driver_assignment', unique: true,
  partialFilterExpression: { driverId: { $type: 'objectId' }, status: { $in: ['accepted', 'arrived', 'in_progress'] } } });
// Add geospatial indexes
rideSchema.index({ pickupLocation: '2dsphere' });
rideSchema.index({ driverLiveLocation: '2dsphere' });

export const Ride = mongoose.model<IRide>('Ride', rideSchema);
