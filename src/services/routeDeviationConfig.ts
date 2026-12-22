/**
 * SafePath AI — Route Deviation Configuration
 * 
 * Central, configurable thresholds for the route deviation detection system.
 * All values are designed to be easily tuned without modifying business logic.
 */

export const DEVIATION_CONFIG = {
  // ─── Distance Thresholds (meters) ─────────────────────────
  /** Distance from route that counts as "minor deviation" */
  MINOR_DEVIATION_METERS: 30,

  /** Distance from route that counts as "persistent/warning deviation" */
  WARNING_DEVIATION_METERS: 50,

  /** Distance beyond which escalation to driver is warranted */
  CRITICAL_DEVIATION_METERS: 100,

  /** Distance at which user is considered "back on route" */
  RECOVERY_METERS: 20,

  // ─── Time Thresholds (seconds) ────────────────────────────
  /** How long a minor deviation must persist before becoming a warning */
  MINOR_PERSISTENCE_SECONDS: 15,

  /** How long a warning deviation must persist before notifying driver */
  PERSISTENT_DURATION_SECONDS: 30,

  /** Cooldown between repeated user warnings (seconds) */
  WARNING_COOLDOWN_SECONDS: 60,

  /** Cooldown between repeated driver notifications (seconds) */
  DRIVER_NOTIFY_COOLDOWN_SECONDS: 120,

  // ─── GPS Quality ──────────────────────────────────────────
  /** Discard GPS readings with accuracy worse than this (meters) */
  MAX_GPS_ACCURACY_METERS: 50,

  /** Minimum number of consecutive off-route readings before acting */
  MIN_CONSECUTIVE_DEVIATIONS: 3,

  // ─── Location Update Intervals ────────────────────────────
  /** How often to send location updates to backend (ms) */
  LOCATION_UPDATE_INTERVAL_MS: 3000,

  /** How often to check route deviation (ms) */
  DEVIATION_CHECK_INTERVAL_MS: 2000,

  // ─── Media Evidence ───────────────────────────────────────
  /** MediaRecorder timeslice — chunk duration (ms) */
  MEDIA_CHUNK_DURATION_MS: 5000,

  /** Maximum media upload retries per chunk */
  MEDIA_UPLOAD_MAX_RETRIES: 3,
} as const;

export type DeviationConfig = typeof DEVIATION_CONFIG;
