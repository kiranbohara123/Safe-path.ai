import mongoose, { Document, Schema } from 'mongoose';

export enum SavedLocationType {
  HOME = 'home',
  WORK = 'work',
  CUSTOM = 'custom',
}

export interface ISavedLocation extends Document {
  user: mongoose.Types.ObjectId;
  name: string;
  type: SavedLocationType;
  address: string;
  location: {
    type: string;
    coordinates: number[]; // [longitude, latitude]
  };
  createdAt: Date;
  updatedAt: Date;
}

const savedLocationSchema = new Schema<ISavedLocation>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: Object.values(SavedLocationType), default: SavedLocationType.CUSTOM },
    address: { type: String, required: true, trim: true },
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
  },
  { timestamps: true }
);



export const SavedLocation = mongoose.model<ISavedLocation>('SavedLocation', savedLocationSchema);
