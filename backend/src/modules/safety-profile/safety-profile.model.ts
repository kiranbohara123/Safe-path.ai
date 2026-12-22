/**
 * SafetyProfile — Phase 3A
 *
 * Stores user-controlled, explicit safety and routing preferences.
 * One document per user (enforced by unique index on userId).
 *
 * IMPORTANT:
 * - This schema stores ONLY actionable routing/safety preferences.
 * - Sensitive demographic attributes (gender, race, religion, etc.)
 *   are intentionally excluded.
 * - `evidenceRecordingConsent` and `liveLocationSharingConsent` are
 *   DEFAULT PREFERENCES ONLY. They do not activate any recording
 *   or sharing by themselves. Actual consent is handled by the
 *   Phase 1 SafetySession consent architecture.
 *
 * DEFAULTS are designed to be safe and non-intrusive:
 * - No automatic evidence recording
 * - No automatic live location sharing
 * - No automatic SOS
 * - Standard route safety level (not maximum_safety) to avoid
 *   materially changing routing without explicit user configuration.
 *
 * PRIVACY SETTINGS:
 * - `shareDataAnonymously` = explicit preference; does not override
 *   the application's anonymization architecture.
 * - `retainHistory` = preference; does not immediately delete records
 *   needed for active sessions, auditing, or legal requirements.
 */

import mongoose, { Document, Schema } from 'mongoose';

// ──────────────────────────────────────────────
// Enum Definitions
// ──────────────────────────────────────────────

export enum RouteSafetyLevel {
  STANDARD = 'standard',
  MAXIMUM_SAFETY = 'maximum_safety',
  BALANCED = 'balanced',
}

export enum NightRouting {
  PREFER_WELL_LIT = 'prefer_well_lit',
  PREFER_MAIN_ROADS = 'prefer_main_roads',
}

export enum SafeHavenPreference {
  AUTO_ROUTE_ON_SOS = 'auto_route_to_haven_on_sos',
  SUGGEST_ONLY = 'suggest_only',
}

export enum LightingPreference {
  REQUIRE_WELL_LIT = 'require_well_lit',
  NEUTRAL = 'neutral',
}

export enum ActivityPreference {
  WALKING = 'walking',
  DRIVING = 'driving',
  CYCLING = 'cycling',
}

export enum AccessibilityPreference {
  WHEELCHAIR_ACCESSIBLE = 'wheelchair_accessible',
  AVOID_STAIRS = 'avoid_stairs',
  NONE = 'none',
}

export enum DriverRelationship {
  FEMALE_DRIVER_ONLY = 'female_driver_only',
  SILENT_RIDE = 'silent_ride',
  NONE = 'none',
}

// ──────────────────────────────────────────────
// Defaults (documented)
// ──────────────────────────────────────────────

/**
 * Default values applied when a new SafetyProfile is created.
 * These are intentionally conservative to avoid changing navigation
 * behaviour without explicit user configuration.
 */
export const SAFETY_PROFILE_DEFAULTS = {
  routeSafetyLevel: RouteSafetyLevel.STANDARD,
  nightRouting: NightRouting.PREFER_WELL_LIT,
  safeHavenPreference: SafeHavenPreference.SUGGEST_ONLY,
  lightingPreference: LightingPreference.NEUTRAL,
  activityPreference: ActivityPreference.WALKING,
  avoidIsolatedRoads: false,
  accessibility: AccessibilityPreference.NONE,
  driverRelationships: DriverRelationship.NONE,
  evidenceRecordingConsent: false, // Must remain false; actual consent is session-level
  liveLocationSharingConsent: false, // Must remain false; actual sharing is session-level
  checkInDefaultIntervalMinutes: 0, // 0 = check-ins disabled by default
  privacySettings: {
    shareDataAnonymously: false,
    retainHistory: true,
  },
};

// ──────────────────────────────────────────────
// Check-in validation constants
// ──────────────────────────────────────────────

/** Maximum allowed check-in interval in minutes. Prevents unreasonably large values. */
export const CHECKIN_MAX_INTERVAL_MINUTES = 240; // 4 hours

// ──────────────────────────────────────────────
// TypeScript Interface
// ──────────────────────────────────────────────

export interface ISafetyProfile extends Document {
  userId: mongoose.Types.ObjectId;

  routeSafetyLevel: RouteSafetyLevel;
  nightRouting: NightRouting;
  safeHavenPreference: SafeHavenPreference;
  lightingPreference: LightingPreference;
  activityPreference: ActivityPreference;
  avoidIsolatedRoads: boolean;

  accessibility: AccessibilityPreference;

  driverRelationships: DriverRelationship;

  /**
   * Preference default for evidence recording.
   * Does NOT activate recording. Actual recording requires
   * explicit session-level consent from Phase 1 architecture.
   */
  evidenceRecordingConsent: boolean;

  /**
   * Preference default for live location sharing.
   * Does NOT activate sharing. Actual sharing respects
   * session authorization, recipient permissions, and revocation.
   */
  liveLocationSharingConsent: boolean;

  /**
   * Default check-in interval in minutes for journeys.
   * 0 = check-ins disabled by default.
   * Max: CHECKIN_MAX_INTERVAL_MINUTES
   * Actual check-in behavior is controlled by SafetySession subsystem.
   */
  checkInDefaultIntervalMinutes: number;

  privacySettings: {
    /**
     * Preference to share anonymized data to improve community safety.
     * Does NOT override application anonymization architecture.
     * Identifiable journey data is never exposed even when true.
     */
    shareDataAnonymously: boolean;

    /**
     * Preference for history retention.
     * False = user prefers not to retain history.
     * Does NOT immediately delete records needed for active sessions,
     * legal requirements, or audit purposes.
     */
    retainHistory: boolean;
  };

  createdAt: Date;
  updatedAt: Date;
}

// ──────────────────────────────────────────────
// Mongoose Schema
// ──────────────────────────────────────────────

const safetyProfileSchema = new Schema<ISafetyProfile>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true, // Enforces 1:1 relationship
      index: true,
    },

    routeSafetyLevel: {
      type: String,
      enum: Object.values(RouteSafetyLevel),
      default: SAFETY_PROFILE_DEFAULTS.routeSafetyLevel,
    },

    nightRouting: {
      type: String,
      enum: Object.values(NightRouting),
      default: SAFETY_PROFILE_DEFAULTS.nightRouting,
    },

    safeHavenPreference: {
      type: String,
      enum: Object.values(SafeHavenPreference),
      default: SAFETY_PROFILE_DEFAULTS.safeHavenPreference,
    },

    lightingPreference: {
      type: String,
      enum: Object.values(LightingPreference),
      default: SAFETY_PROFILE_DEFAULTS.lightingPreference,
    },

    activityPreference: {
      type: String,
      enum: Object.values(ActivityPreference),
      default: SAFETY_PROFILE_DEFAULTS.activityPreference,
    },

    avoidIsolatedRoads: {
      type: Boolean,
      default: SAFETY_PROFILE_DEFAULTS.avoidIsolatedRoads,
    },

    accessibility: {
      type: String,
      enum: Object.values(AccessibilityPreference),
      default: SAFETY_PROFILE_DEFAULTS.accessibility,
    },

    driverRelationships: {
      type: String,
      enum: Object.values(DriverRelationship),
      default: SAFETY_PROFILE_DEFAULTS.driverRelationships,
    },

    evidenceRecordingConsent: {
      type: Boolean,
      default: SAFETY_PROFILE_DEFAULTS.evidenceRecordingConsent,
    },

    liveLocationSharingConsent: {
      type: Boolean,
      default: SAFETY_PROFILE_DEFAULTS.liveLocationSharingConsent,
    },

    checkInDefaultIntervalMinutes: {
      type: Number,
      default: SAFETY_PROFILE_DEFAULTS.checkInDefaultIntervalMinutes,
      min: [0, 'Check-in interval must be 0 (disabled) or a positive number'],
      max: [CHECKIN_MAX_INTERVAL_MINUTES, `Check-in interval cannot exceed ${CHECKIN_MAX_INTERVAL_MINUTES} minutes`],
      validate: {
        validator: (v: number) => Number.isFinite(v) && Number.isInteger(v),
        message: 'Check-in interval must be a finite integer',
      },
    },

    privacySettings: {
      shareDataAnonymously: {
        type: Boolean,
        default: SAFETY_PROFILE_DEFAULTS.privacySettings.shareDataAnonymously,
      },
      retainHistory: {
        type: Boolean,
        default: SAFETY_PROFILE_DEFAULTS.privacySettings.retainHistory,
      },
    },
  },
  {
    timestamps: true,
    // Prevent arbitrary client-injected fields from being persisted
    strict: true,
    toJSON: {
      transform: (_, ret: any) => {
        // Remove internal Mongoose version key
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const SafetyProfile = mongoose.model<ISafetyProfile>(
  'SafetyProfile',
  safetyProfileSchema
);
