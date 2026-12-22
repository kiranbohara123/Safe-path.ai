import mongoose, { Document, Schema } from 'mongoose';

export interface IMediaChunk extends Document {
  sessionId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  type: 'video' | 'audio';
  sequenceNumber: number;
  timestamp: Date;
  storageReference: string; // local file path or cloud URL
  mimeType: string;
  sizeBytes: number;
  location?: {
    type: string;
    coordinates: [number, number]; // [lng, lat]
  };
  createdAt: Date;
}

const mediaChunkSchema = new Schema<IMediaChunk>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: 'SafetySession', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['video', 'audio'], required: true },
    sequenceNumber: { type: Number, required: true },
    timestamp: { type: Date, default: Date.now },
    storageReference: { type: String, required: true },
    mimeType: { type: String, default: 'video/webm' },
    sizeBytes: { type: Number, default: 0 },
    location: {
      type: { type: String, enum: ['Point'] },
      coordinates: { type: [Number] },
    },
  },
  { timestamps: true }
);

mediaChunkSchema.index({ sessionId: 1, sequenceNumber: 1 });

export const MediaChunk = mongoose.model<IMediaChunk>('MediaChunk', mediaChunkSchema);
