import mongoose, { Schema } from 'mongoose';
import { SafePlaceType } from './safe-place.model';

// Enrollment is intentionally separate from map listings and emergency dispatch.
// Approval verifies the application only; it never activates an alert recipient.
export const enrollmentStatuses = ['pending', 'approved', 'rejected', 'withdrawn', 'revoked'] as const;
const schema = new Schema({
  applicant: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  facilityKey: { type: String, required: true, immutable: true, select: false },
  name: { type: String, required: true, maxlength: 120 },
  type: { type: String, enum: Object.values(SafePlaceType), required: true },
  address: { type: String, required: true, maxlength: 250 },
  latitude: { type: Number, required: true, min: -90, max: 90 },
  longitude: { type: Number, required: true, min: -180, max: 180 },
  representativeRole: { type: String, required: true, maxlength: 100 },
  contactEmail: { type: String, required: true, maxlength: 254 },
  consentAt: { type: Date, required: true, immutable: true },
  status: { type: String, enum: enrollmentStatuses, default: 'pending', required: true },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  reviewedAt: Date,
  reviewNote: { type: String, maxlength: 500 },
  withdrawnAt: Date,
}, { timestamps: true, versionKey: false });
schema.index({ applicant: 1, facilityKey: 1 }, { unique: true });
schema.index({ status: 1, createdAt: -1 });
export const SafeHavenEnrollment = mongoose.model('SafeHavenEnrollment', schema);
