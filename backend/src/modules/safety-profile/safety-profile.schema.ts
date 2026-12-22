/**
 * SafetyProfile Zod Validation Schema — Phase 3A
 *
 * Validates all incoming updates to a SafetyProfile.
 * Uses .strict() to reject unknown/extra fields (prevents mass-assignment).
 * All fields are optional for PATCH semantics (partial updates).
 */

import { z } from 'zod';
import {
  RouteSafetyLevel,
  NightRouting,
  SafeHavenPreference,
  LightingPreference,
  ActivityPreference,
  AccessibilityPreference,
  DriverRelationship,
  CHECKIN_MAX_INTERVAL_MINUTES,
} from './safety-profile.model';

// ──────────────────────────────────────────────
// Privacy Settings Sub-Schema
// ──────────────────────────────────────────────

const privacySettingsSchema = z
  .object({
    shareDataAnonymously: z.boolean({
      invalid_type_error: 'shareDataAnonymously must be a boolean',
    }),
    retainHistory: z.boolean({
      invalid_type_error: 'retainHistory must be a boolean',
    }),
  })
  .strict() // Reject unknown fields inside privacySettings
  .partial();

// ──────────────────────────────────────────────
// Check-in Interval Validator
// ──────────────────────────────────────────────

const checkInIntervalSchema = z
  .number({
    required_error: 'checkInDefaultIntervalMinutes is required when provided',
    invalid_type_error: 'checkInDefaultIntervalMinutes must be a number',
  })
  .int('checkInDefaultIntervalMinutes must be an integer')
  .finite('checkInDefaultIntervalMinutes must be a finite number')
  .min(0, 'checkInDefaultIntervalMinutes must be 0 (disabled) or positive')
  .max(
    CHECKIN_MAX_INTERVAL_MINUTES,
    `checkInDefaultIntervalMinutes cannot exceed ${CHECKIN_MAX_INTERVAL_MINUTES}`
  );

// ──────────────────────────────────────────────
// Main Update Schema (all fields optional for PATCH)
// ──────────────────────────────────────────────

const updateSafetyProfileBody = z
  .object({
    routeSafetyLevel: z.nativeEnum(RouteSafetyLevel, {
      errorMap: () => ({
        message: `routeSafetyLevel must be one of: ${Object.values(RouteSafetyLevel).join(', ')}`,
      }),
    }),

    nightRouting: z.nativeEnum(NightRouting, {
      errorMap: () => ({
        message: `nightRouting must be one of: ${Object.values(NightRouting).join(', ')}`,
      }),
    }),

    safeHavenPreference: z.nativeEnum(SafeHavenPreference, {
      errorMap: () => ({
        message: `safeHavenPreference must be one of: ${Object.values(SafeHavenPreference).join(', ')}`,
      }),
    }),

    lightingPreference: z.nativeEnum(LightingPreference, {
      errorMap: () => ({
        message: `lightingPreference must be one of: ${Object.values(LightingPreference).join(', ')}`,
      }),
    }),

    activityPreference: z.nativeEnum(ActivityPreference, {
      errorMap: () => ({
        message: `activityPreference must be one of: ${Object.values(ActivityPreference).join(', ')}`,
      }),
    }),

    avoidIsolatedRoads: z.boolean({
      invalid_type_error: 'avoidIsolatedRoads must be a boolean',
    }),

    accessibility: z.nativeEnum(AccessibilityPreference, {
      errorMap: () => ({
        message: `accessibility must be one of: ${Object.values(AccessibilityPreference).join(', ')}`,
      }),
    }),

    driverRelationships: z.nativeEnum(DriverRelationship, {
      errorMap: () => ({
        message: `driverRelationships must be one of: ${Object.values(DriverRelationship).join(', ')}`,
      }),
    }),

    evidenceRecordingConsent: z.boolean({
      invalid_type_error: 'evidenceRecordingConsent must be a boolean',
    }),

    liveLocationSharingConsent: z.boolean({
      invalid_type_error: 'liveLocationSharingConsent must be a boolean',
    }),

    checkInDefaultIntervalMinutes: checkInIntervalSchema,

    privacySettings: privacySettingsSchema,
  })
  .strict() // Reject unknown top-level fields — prevents mass-assignment
  .partial(); // All fields optional for PATCH semantics

// ──────────────────────────────────────────────
// Exported schemas for validate middleware
// ──────────────────────────────────────────────

export const updateSafetyProfileSchema = z.object({
  body: updateSafetyProfileBody,
});
