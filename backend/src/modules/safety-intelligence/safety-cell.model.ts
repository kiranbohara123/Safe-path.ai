import mongoose, { Document, Schema } from 'mongoose';

export interface ISafetyCell extends Document {
  geohash: string;
  computationVersion?: string;
  dataStatus: 'SUFFICIENT' | 'INSUFFICIENT_DATA';
  score: number | null; // Null when insufficient data
  confidence: number; // 0.0 to 1.0
  sampleSize: number;
  distinctContributors: number;
  containsSensitiveTypes: boolean;
  temporallySparse: boolean;
  lastUpdated: Date;
  context: {
    incidentDensity: number;
    trend: 'increasing' | 'decreasing' | 'stable' | 'unknown';
    environmentalFlags: string[];
  };
  sourceComposition: {
    historicalIncidents: number;
    recentReports: number;
    sosEvents: number;
  };
}

const safetyCellSchema = new Schema<ISafetyCell>({
  geohash: { type: String, required: true, unique: true, index: true },
  computationVersion: { type: String },
  dataStatus: { type: String, enum: ['SUFFICIENT', 'INSUFFICIENT_DATA'], default: 'INSUFFICIENT_DATA' },
  score: { type: Number, min: 0, max: 100, default: null },
  confidence: { type: Number, required: true, min: 0, max: 1 },
  sampleSize: { type: Number, required: true, default: 0 },
  distinctContributors: { type: Number, required: true, default: 0 },
  containsSensitiveTypes: { type: Boolean, required: true, default: false },
  temporallySparse: { type: Boolean, required: true, default: true },
  lastUpdated: { type: Date, default: Date.now, index: true },
  context: {
    incidentDensity: { type: Number, default: 0 },
    trend: { type: String, enum: ['increasing', 'decreasing', 'stable', 'unknown'], default: 'unknown' },
    environmentalFlags: [{ type: String }],
  },
  sourceComposition: {
    historicalIncidents: { type: Number, default: 0 },
    recentReports: { type: Number, default: 0 },
    sosEvents: { type: Number, default: 0 },
  },
}, { timestamps: true });

export const SafetyCell = mongoose.model<ISafetyCell>('SafetyCell', safetyCellSchema);
