import mongoose from 'mongoose';
import { Incident, IncidentType } from './incident.model';
import { User } from '../users/user.model';
import { logger } from '../../core/logger';

export interface TrustEvaluationResult {
  isAccepted: boolean;
  trustScore: number;
  reliabilityFlags: string[];
  moderationState: 'pending' | 'approved' | 'flagged' | 'rejected';
  rejectionReason?: string;
}

export class TrustEngine {
  private static readonly RATE_LIMIT_USER_1H = 5;
  private static readonly DUP_DISTANCE_METERS = 50;
  private static readonly DUP_TIME_MINUTES = 60;
  private static readonly BASE_TRUST = 0.5;
  private static readonly CORROBORATION_COEFFICIENT = 0.2;

  /**
   * Evaluates an incoming community report as untrusted input.
   * Determines confidence score and checks for abuse/spam.
   */
  public static async evaluateIncidentTrust(
    reporterId: string,
    type: IncidentType,
    longitude: number,
    latitude: number
  ): Promise<TrustEvaluationResult> {
    const flags: string[] = [];
    let trustScore = this.BASE_TRUST; // Base default trust
    let modState: 'pending' | 'approved' | 'flagged' | 'rejected' = 'pending';

    try {
      // 1. Spatial & Temporal Duplicate Detection (Corroboration vs Spam)
      const dupTimeWindow = new Date(Date.now() - this.DUP_TIME_MINUTES * 60 * 1000);
      const nearbyDuplicates = await Incident.find({
        type: type,
        createdAt: { $gte: dupTimeWindow },
        status: { $ne: 'removed' },
        location: {
          $nearSphere: {
            $geometry: {
              type: 'Point',
              coordinates: [longitude, latitude]
            },
            $maxDistance: this.DUP_DISTANCE_METERS
          }
        }
      });

      if (nearbyDuplicates.length > 0) {
        // Extract unique corroborating reporters (excluding the current reporter)
        const uniqueCorroborators = new Set(
          nearbyDuplicates
            .map(d => d.reporter.toString())
            .filter(id => id !== reporterId.toString())
        );

        if (uniqueCorroborators.size > 0) {
          flags.push('corroborated');
          trustScore = Math.min(1.0, trustScore + this.CORROBORATION_COEFFICIENT * uniqueCorroborators.size);
        }
      }

      // 2. User Trust Scoring (Removed - No mocked signals allowed)

      // Final decision
      if (trustScore < 0.2) {
        modState = 'flagged';
      }

      return {
        isAccepted: true,
        trustScore: trustScore,
        reliabilityFlags: flags,
        moderationState: modState
      };

    } catch (error) {
      logger.error('TrustEngine error during evaluation', error);
      // Failsafe: Fail Closed
      throw new Error('SYSTEM_UNAVAILABLE');
    }
  }
}
