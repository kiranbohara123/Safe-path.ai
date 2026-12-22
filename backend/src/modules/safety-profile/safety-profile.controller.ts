/**
 * SafetyProfile Controller — Phase 3A
 *
 * Ownership is ALWAYS derived from req.user (set by the `protect` middleware).
 * Client-supplied userId is NEVER trusted for ownership resolution.
 *
 * GET  /api/v1/safety-profile   → returns the authenticated user's profile (upsert on first access)
 * PATCH /api/v1/safety-profile  → updates the authenticated user's profile (partial update)
 */

import { Request, Response, NextFunction } from 'express';
import { SafetyProfile, SAFETY_PROFILE_DEFAULTS } from './safety-profile.model';
import { AuditLogService } from '../audit-logs/audit-log.service';
import { logger } from '../../core/logger';

// ──────────────────────────────────────────────
// Allowed update fields (whitelist — mass-assignment protection)
// The Zod schema already rejects unknown fields, but this provides
// a defence-in-depth layer at the controller.
// ──────────────────────────────────────────────
const ALLOWED_UPDATE_FIELDS = [
  'routeSafetyLevel',
  'nightRouting',
  'safeHavenPreference',
  'lightingPreference',
  'activityPreference',
  'avoidIsolatedRoads',
  'accessibility',
  'driverRelationships',
  'evidenceRecordingConsent',
  'liveLocationSharingConsent',
  'checkInDefaultIntervalMinutes',
  'privacySettings',
] as const;

/**
 * GET /api/v1/safety-profile
 * Returns the current user's SafetyProfile.
 * Auto-creates with defaults if not found (first access).
 */
export const getMyProfile = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user?.id;

    let profile = await SafetyProfile.findOne({ userId });

    // Auto-create with safe defaults on first access
    if (!profile) {
      profile = await SafetyProfile.create({
        userId,
        ...SAFETY_PROFILE_DEFAULTS,
      });
      logger.info(`Created default SafetyProfile for user ${userId}`);
    }

    res.status(200).json({
      status: 'success',
      data: { profile },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/v1/safety-profile
 * Partially updates the current user's SafetyProfile.
 * Unknown fields are rejected by Zod validation before reaching here.
 * This controller adds a second layer: only whitelisted keys are applied.
 */
export const updateMyProfile = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user?.id;

    // Defence-in-depth: strip any keys not in the whitelist
    const safeUpdates: Record<string, unknown> = {};
    for (const key of ALLOWED_UPDATE_FIELDS) {
      if (key in req.body) {
        safeUpdates[key] = req.body[key];
      }
    }

    // Detect which preference CATEGORIES changed for audit (not the exact values)
    const changedCategories = Object.keys(safeUpdates);

    const profile = await SafetyProfile.findOneAndUpdate(
      { userId },
      { $set: safeUpdates },
      {
        new: true,
        runValidators: true,
        upsert: true,
        setDefaultsOnInsert: true,
      }
    );

    // Audit: log which categories changed (not individual values to minimise log exposure)
    if (changedCategories.length > 0) {
      AuditLogService.logAction({
        userId: userId as string,
        action: 'SAFETY_PROFILE_UPDATED',
        resource: 'SafetyProfile',
        details: {
          changedCategories,
          // Deliberately do NOT log the actual preference values
        },
        ipAddress: req.ip || req.socket?.remoteAddress,
        userAgent: req.headers['user-agent'],
      }).catch((err) =>
        logger.error('Audit log failed for safety profile update', err)
      );
    }

    res.status(200).json({
      status: 'success',
      data: { profile },
    });
  } catch (error) {
    next(error);
  }
};
