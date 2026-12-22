/**
 * ═══════════════════════════════════════════════════════════════════════
 * Privacy Publication Policy — Phase 5B
 * ═══════════════════════════════════════════════════════════════════════
 *
 * This module defines the real privacy publication policy for safety
 * intelligence data. It governs when a cell may be published and when
 * it must be suppressed to prevent individual presence/movement inference.
 *
 * DEFINITIONS:
 *
 * Observation:
 *   A single safety-relevant event (incident report, SOS, etc.) that
 *   contributes to a cell's intelligence. Multiple events from the same
 *   contributor within the same time window count as ONE observation
 *   for privacy purposes (repeat-observation deduplication).
 *
 * Contributor:
 *   A unique user who has generated at least one observation within a
 *   cell's aggregation window. Identified internally by userId, but
 *   NEVER exposed externally.
 *
 * K-Anonymity Threshold:
 *   The minimum number of distinct contributors required before a cell's
 *   intelligence may be published. If a cell has fewer distinct
 *   contributors, it MUST be suppressed (PRIVACY_RESTRICTED).
 *
 * RULES:
 * - Publication requires K >= MIN_CONTRIBUTORS_FOR_PUBLICATION.
 * - Sparse cells (low observation count) are suppressed even if K is met
 *   but sample size is below MIN_SAMPLE_FOR_PUBLICATION.
 * - Sensitive incident types require stricter thresholds.
 * - Temporal sparsity: cells with all observations from the same hour
 *   may reveal individual timing patterns — apply caution.
 * - Segment privacy: route-level intelligence inherits the strictest
 *   cell privacy from its constituent cells.
 */

import { IntelligenceDataStatus } from './contracts/published-cell.contract';

// ─────────────────────────────────────────────────────────────────────
// Privacy Thresholds
// ─────────────────────────────────────────────────────────────────────

/** Minimum distinct contributors for standard publication. */
export const MIN_CONTRIBUTORS_FOR_PUBLICATION = 3;

/** Minimum total observations (deduplicated) for publication. */
export const MIN_SAMPLE_FOR_PUBLICATION = 3;

/** Stricter threshold for sensitive incident types (e.g., harassment). */
export const MIN_CONTRIBUTORS_SENSITIVE = 5;

/** Maximum age in days for observations to count toward publication. */
export const PUBLICATION_WINDOW_DAYS = 30;

// ─────────────────────────────────────────────────────────────────────
// Sensitive Incident Types — require stricter aggregation
// ─────────────────────────────────────────────────────────────────────

export const SENSITIVE_INCIDENT_TYPES = new Set([
  'harassment',
  'suspicious_activity',
]);

// ─────────────────────────────────────────────────────────────────────
// Publication Decision
// ─────────────────────────────────────────────────────────────────────

export interface PrivacyPublicationInput {
  /** Number of distinct contributors in this cell/window. */
  distinctContributors: number;
  /** Total deduplicated observation count. */
  sampleSize: number;
  /** Whether any sensitive incident types are present. */
  containsSensitiveTypes: boolean;
  /** Whether all observations fall within the same hour (temporal sparsity). */
  temporallySparse: boolean;
}

export interface PrivacyPublicationResult {
  /** Whether the cell may be published. */
  mayPublish: boolean;
  /** The reason for suppression, if applicable. */
  suppressionReason: string | null;
  /** The resulting data status for publication. */
  publicationStatus: IntelligenceDataStatus;
}

/**
 * Evaluates whether a cell's intelligence may be published.
 *
 * This function makes the authoritative decision. Frontend MUST NOT
 * override or recompute this.
 */
export function evaluatePublicationPrivacy(
  input: PrivacyPublicationInput
): PrivacyPublicationResult {
  const requiredContributors = input.containsSensitiveTypes
    ? MIN_CONTRIBUTORS_SENSITIVE
    : MIN_CONTRIBUTORS_FOR_PUBLICATION;

  if (input.distinctContributors < requiredContributors) {
    return {
      mayPublish: false,
      suppressionReason: `Insufficient distinct contributors (${input.distinctContributors} < ${requiredContributors})`,
      publicationStatus: 'PRIVACY_RESTRICTED',
    };
  }

  if (input.sampleSize < MIN_SAMPLE_FOR_PUBLICATION) {
    return {
      mayPublish: false,
      suppressionReason: `Insufficient sample size (${input.sampleSize} < ${MIN_SAMPLE_FOR_PUBLICATION})`,
      publicationStatus: 'INSUFFICIENT_DATA',
    };
  }

  if (input.temporallySparse && input.containsSensitiveTypes) {
    return {
      mayPublish: false,
      suppressionReason: 'Temporally sparse sensitive data may reveal individual timing patterns',
      publicationStatus: 'PRIVACY_RESTRICTED',
    };
  }

  return {
    mayPublish: true,
    suppressionReason: null,
    publicationStatus: 'SUFFICIENT',
  };
}

// ─────────────────────────────────────────────────────────────────────
// Data Retention Policy
// ─────────────────────────────────────────────────────────────────────

/** Maximum retention for raw incident source records (days). */
export const SOURCE_RECORD_RETENTION_DAYS = 365;

/** Maximum retention for published cell records (days). */
export const PUBLISHED_CELL_RETENTION_DAYS = 90;

/** Cells older than this are considered stale (hours). */
export const CELL_STALENESS_THRESHOLD_HOURS = 1;
