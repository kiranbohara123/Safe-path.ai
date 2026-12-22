import { redisClient } from '../../../config/redis';
import { logger } from '../../../core/logger';

export enum IdempotencyStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED'
}

export interface IdempotencyRecord {
  status: IdempotencyStatus;
  fingerprint: string;
}

export class IdempotencyManager {
  private static readonly IDEMPOTENCY_TTL_SECONDS = 3600; // 1 hour

  /**
   * Evaluates the idempotency key against the incoming observation fingerprint.
   * Enforces Ownership + Idempotency Key identity distinct from Observation identity.
   */
  public static async checkIdempotency(
    reporterId: string,
    idempotencyKey: string,
    observationFingerprint: string
  ): Promise<{ allow: boolean, reason?: string, isReplay?: boolean }> {
    if (!redisClient.isOpen) {
      logger.error('IdempotencyManager: Redis is unavailable. Failing closed.');
      throw new Error('SYSTEM_UNAVAILABLE');
    }

    const key = `idemp:req:${reporterId}:${idempotencyKey}`;
    
    try {
      const recordStr = await redisClient.get(key);
      if (recordStr) {
        const record: IdempotencyRecord = JSON.parse(recordStr);
        
        // CONFLICT: Same owner + Same key + Different canonical request
        if (record.fingerprint !== observationFingerprint) {
          return { allow: false, reason: 'Idempotency key reused for a different canonical request.' };
        }

        // COMPLETED: Same owner + Same key + Same request. Replay safe return.
        if (record.status === IdempotencyStatus.COMPLETED) {
          return { allow: false, isReplay: true }; // Should result in 200/201 without side effects
        }

        // PENDING: Request is still in progress (concurrent)
        if (record.status === IdempotencyStatus.PENDING) {
          return { allow: false, reason: 'Concurrent request in progress.' };
        }
      }

      // FIRST REQUEST
      // Set to PENDING. Use SET NX to guarantee concurrency safety.
      const initialRecord: IdempotencyRecord = {
        status: IdempotencyStatus.PENDING,
        fingerprint: observationFingerprint
      };
      
      const result = await redisClient.set(key, JSON.stringify(initialRecord), {
        EX: this.IDEMPOTENCY_TTL_SECONDS,
        NX: true
      });

      if (result === null) {
        // Another thread just set it
        return { allow: false, reason: 'Concurrent request in progress.' };
      }

      return { allow: true };
    } catch (error) {
      logger.error('IdempotencyManager error during check. Failing closed.', error);
      throw new Error('SYSTEM_UNAVAILABLE');
    }
  }

  /**
   * Marks a pending operation as completed.
   */
  public static async markCompleted(reporterId: string, idempotencyKey: string, observationFingerprint: string): Promise<void> {
    if (!redisClient.isOpen) return;

    const key = `idemp:req:${reporterId}:${idempotencyKey}`;
    const completedRecord: IdempotencyRecord = {
      status: IdempotencyStatus.COMPLETED,
      fingerprint: observationFingerprint
    };

    // KEEPTTL maintains the original 1-hour expiration
    await redisClient.set(key, JSON.stringify(completedRecord), { KEEPTTL: true });
  }

  /**
   * Clears a pending operation on failure, enabling safe retry.
   */
  public static async clearPending(reporterId: string, idempotencyKey: string): Promise<void> {
    if (!redisClient.isOpen) return;
    
    const key = `idemp:req:${reporterId}:${idempotencyKey}`;
    await redisClient.del(key);
  }
}
