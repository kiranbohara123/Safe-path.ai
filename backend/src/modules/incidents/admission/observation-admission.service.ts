import { RawObservation, FingerprintGenerator } from './fingerprint.generator';
import { IdempotencyManager } from './idempotency.manager';
import { RateLimiterManager } from './rate-limiter.manager';
import { TrustEngine, TrustEvaluationResult } from '../trust.engine';
import { IncidentType } from '../incident.model';
import { logger } from '../../../core/logger';

export interface AdmissionResult {
  isAdmitted: boolean;
  rejectionReason?: string;
  rejectionCode?: number;
  trustEvaluation?: TrustEvaluationResult;
  fingerprint?: string; // Returned to allow controller to mark completion
  isIdempotentReplay?: boolean;
}

export class ObservationAdmissionService {
  /**
   * The canonical admission boundary.
   * Enforces normalization, idempotency, rate limits, and trust evaluation.
   * If any system dependency fails, it FAILS CLOSED.
   */
  public static async evaluateAdmission(observation: RawObservation, idempotencyKey: string): Promise<AdmissionResult> {
    try {
      // 1. Canonical Fingerprinting
      const fingerprint = FingerprintGenerator.generateFingerprint(observation);
      
      // 2. Distributed Rate Limiting
      const isRateLimited = await RateLimiterManager.isRateLimited(observation.reporterId);
      if (isRateLimited) {
        logger.warn(`Admission rejected: Rate limit exceeded for ${observation.reporterId}`);
        return {
          isAdmitted: false,
          rejectionReason: 'Too many requests. Please try again later.',
          rejectionCode: 429
        };
      }

      // 3. Idempotency Check (Request Tracking)
      const idempotencyResult = await IdempotencyManager.checkIdempotency(observation.reporterId, idempotencyKey, fingerprint);
      
      if (!idempotencyResult.allow) {
        if (idempotencyResult.isReplay) {
          logger.info(`Admission replay: Idempotent replay for key ${idempotencyKey}`);
          return {
            isAdmitted: false,
            isIdempotentReplay: true,
            fingerprint
          };
        }
        
        logger.warn(`Admission rejected: Idempotency conflict for key ${idempotencyKey}`);
        return {
          isAdmitted: false,
          rejectionReason: idempotencyResult.reason || 'Idempotency conflict.',
          rejectionCode: 409 // Conflict
        };
      }

      // 4. Content Trust Evaluation (DB-backed corroboration and heuristics)
      const trustEval = await TrustEngine.evaluateIncidentTrust(
        observation.reporterId,
        observation.type as IncidentType,
        observation.longitude,
        observation.latitude
      );

      if (!trustEval.isAccepted) {
        // If rejected by trust engine, we still clear the pending idempotency state 
        // to allow them to retry or submit a different valid request, or we could mark completed. 
        // But since we aren't persisting an observation, clear it.
        await IdempotencyManager.clearPending(observation.reporterId, idempotencyKey);

        return {
          isAdmitted: false,
          rejectionReason: trustEval.rejectionReason || 'Observation rejected by Trust Engine.',
          rejectionCode: 422, // Unprocessable Entity
          trustEvaluation: trustEval
        };
      }

      // 5. Accepted (PENDING save)
      return {
        isAdmitted: true,
        trustEvaluation: trustEval,
        fingerprint
      };

    } catch (error: any) {
      // If the error is our fail-closed SYSTEM_UNAVAILABLE, propagate 503
      if (error.message === 'SYSTEM_UNAVAILABLE') {
        logger.error('ObservationAdmissionService: System unavailable, failing closed.');
        return {
          isAdmitted: false,
          rejectionReason: 'System unavailable. Please try again later.',
          rejectionCode: 503
        };
      }
      
      logger.error('ObservationAdmissionService: Unexpected error, failing closed.', error);
      return {
        isAdmitted: false,
        rejectionReason: 'An unexpected error occurred.',
        rejectionCode: 500
      };
    }
  }

  public static async finalizeAdmission(reporterId: string, idempotencyKey: string, fingerprint: string): Promise<void> {
    await IdempotencyManager.markCompleted(reporterId, idempotencyKey, fingerprint);
  }

  public static async rollbackAdmission(reporterId: string, idempotencyKey: string): Promise<void> {
    await IdempotencyManager.clearPending(reporterId, idempotencyKey);
  }
}
