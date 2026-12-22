import mongoose, { Document, Schema } from 'mongoose';

export interface IOtp extends Document {
  email: string;
  otp: string;
  createdAt: Date;
}

const otpSchema = new Schema<IOtp>({
  email: { type: String, required: true },
  otp: { type: String, required: true },
  createdAt: { type: Date, default: Date.now, expires: 300 }, // Document expires after 5 minutes (300 seconds)
});

// We can add a method to verify OTP if we hashed it. 
// For this standard implementation, we can just compare plain OTP or hash it.
// If hashing, we would do it in a pre('save') hook like passwords.
// For simplicity and speed in 5 min TTL, we'll store plain text. In prod, hashing is recommended if SMS/Email is compromised.

export const Otp = mongoose.model<IOtp>('Otp', otpSchema);
