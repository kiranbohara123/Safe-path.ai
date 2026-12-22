import mongoose, { Document, Schema } from 'mongoose';

export enum SafePlaceType {
  POLICE = 'police',
  HOSPITAL = 'hospital',
  PHARMACY = 'pharmacy',
  SAFE_SHELTER = 'safe_shelter',
  TRANSIT_BOOTH = 'transit_booth',
}

export interface ISafePlace extends Document {
  name: string;
  type: SafePlaceType;
  address: string;
  location: {
    type: string;
    coordinates: number[];
  };
  phone: string;
  isOpen24Hours: boolean;
  rating: number;
  features: string[];
  addedBy?: mongoose.Types.ObjectId;
  isVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const safePlaceSchema = new Schema<ISafePlace>(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: Object.values(SafePlaceType), required: true },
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
    phone: { type: String, default: '' },
    isOpen24Hours: { type: Boolean, default: false },
    rating: { type: Number, default: 4.0, min: 0, max: 5 },
    features: [{ type: String }],
    addedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    isVerified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

safePlaceSchema.index({ location: '2dsphere' });
safePlaceSchema.index({ type: 1 });

export interface ISafePlaceModel extends mongoose.Model<ISafePlace> {
  findVerified(filter: any): mongoose.Query<ISafePlace[], ISafePlace>;
  countVerified(filter: any): mongoose.Query<number, ISafePlace>;
}

safePlaceSchema.statics.findVerified = function(filter: any) {
  return this.find({ ...filter, isVerified: true });
};

safePlaceSchema.statics.countVerified = function(filter: any) {
  return this.countDocuments({ ...filter, isVerified: true });
};

export const SafePlace = mongoose.model<ISafePlace, ISafePlaceModel>('SafePlace', safePlaceSchema);
