import crypto from 'crypto';
import { env } from '../../../config/env';

export interface RawObservation {
  reporterId: string;
  type: string;
  longitude: number;
  latitude: number;
  description?: string;
  [key: string]: any;
}

export class FingerprintGenerator {
  /**
   * Generates a stable deterministic fingerprint for an observation.
   * Discards ephemeral data (timestamps, device metadata, descriptions)
   * Focuses on core spatial, temporal (binned), and categorical data.
   */
  public static generateFingerprint(observation: RawObservation): string {
    // 1. Canonical Normalization
    const type = observation.type.toLowerCase().trim();
    
    // Spatial quantization (e.g. truncate to 4 decimal places, ~11m resolution)
    const latQuantized = parseFloat(observation.latitude.toFixed(4));
    const lngQuantized = parseFloat(observation.longitude.toFixed(4));
    
    // Temporal quantization (e.g. 5 minute bins)
    const now = Date.now();
    const timeBin = Math.floor(now / (5 * 60 * 1000));

    // Combine canonical components
    const canonicalString = `${observation.reporterId}|${type}|${lngQuantized}|${latQuantized}|${timeBin}`;

    // 2. Hash Generation (HMAC-SHA-256)
    // Using HMAC with a dedicated server-managed secret prevents offline dictionary attacks 
    // against the predictable quantization bins and user IDs, and avoids coupling with JWT signing material.
    return crypto.createHmac('sha256', env.OBSERVATION_FINGERPRINT_SECRET).update(canonicalString).digest('hex');
  }
}
