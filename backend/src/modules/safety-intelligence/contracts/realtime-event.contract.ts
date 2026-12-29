/**
 * ═══════════════════════════════════════════════════════════════════════
 * Realtime Intelligence Event Contract — Phase 5B
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Future-safe event contracts for real-time intelligence updates.
 *
 * Stage 5B defines the contract shape ONLY.
 * The full dynamic intelligence event engine will be implemented in
 * a later authorized stage.
 *
 * RULES:
 * - ride:auto_sos MUST NOT be used as heatmap/intelligence transport.
 * - Emergency orchestration and spatial intelligence are SEPARATE.
 * - No raw incident/event stream may be sent to ordinary map clients.
 * - Events contain aggregated, privacy-safe intelligence only.
 */

import { IntelligenceDataStatus } from './published-cell.contract';

// ─────────────────────────────────────────────────────────────────────
// Realtime Event Types
// ─────────────────────────────────────────────────────────────────────

/**
 * Enumeration of all intelligence event types.
 * These are distinct from emergency/SOS event types.
 */
export enum IntelligenceEventType {
  /** An aggregated cell's intelligence has been recomputed. */
  CELL_UPDATE = 'intelligence:cell_update',

  /** A segment's intelligence has changed. */
  SEGMENT_UPDATE = 'intelligence:segment_update',

  /** A cell or segment's intelligence has been invalidated. */
  INVALIDATION = 'intelligence:invalidation',

  /** A batch of cells within a viewport has been refreshed. */
  VIEWPORT_REFRESH = 'intelligence:viewport_refresh',

  /** Tells an authenticated viewer to refetch their own privacy-filtered viewport. */
  REFRESH_HINT = 'intelligence:refresh_hint',
}

// ─────────────────────────────────────────────────────────────────────
// Realtime Intelligence Event — base contract
// ─────────────────────────────────────────────────────────────────────

export interface IntelligenceEvent {
  /** Event type discriminator. */
  type: IntelligenceEventType;

  /** Monotonically increasing version for authoritative ordering. */
  version: number;

  /** ISO 8601 timestamp when this event was generated. */
  generatedAt: string;

  /** Contract version for compatibility. */
  contractVersion: string;
}

// ─────────────────────────────────────────────────────────────────────
// Cell Update Event
// ─────────────────────────────────────────────────────────────────────

export interface CellUpdateEvent extends IntelligenceEvent {
  type: IntelligenceEventType.CELL_UPDATE;

  /** The affected cell identifier. */
  cellId: string;

  /** Updated safety score (null if insufficient data). */
  safetyScore: number | null;

  /** Updated confidence (null if score is null). */
  confidence: number | null;

  /** Updated data status. */
  dataStatus: IntelligenceDataStatus;

  /** Updated freshness timestamp. */
  freshness: string;
}

// ─────────────────────────────────────────────────────────────────────
// Segment Update Event
// ─────────────────────────────────────────────────────────────────────

export interface SegmentUpdateEvent extends IntelligenceEvent {
  type: IntelligenceEventType.SEGMENT_UPDATE;

  /** The affected segment identifier. */
  segmentId: string;

  /** Route version for cache invalidation. */
  routeVersion: string;

  /** Updated safety score. */
  safetyScore: number | null;

  /** Updated confidence. */
  confidence: number | null;

  /** Updated data status. */
  dataStatus: IntelligenceDataStatus;
}

// ─────────────────────────────────────────────────────────────────────
// Invalidation Event
// ─────────────────────────────────────────────────────────────────────

export interface InvalidationEvent extends IntelligenceEvent {
  type: IntelligenceEventType.INVALIDATION;

  /** IDs of cells or segments that have been invalidated. */
  invalidatedIds: string[];

  /** Reason for invalidation. */
  reason: string;
}

// ─────────────────────────────────────────────────────────────────────
// Viewport Refresh Event
// ─────────────────────────────────────────────────────────────────────

export interface ViewportRefreshEvent extends IntelligenceEvent {
  type: IntelligenceEventType.VIEWPORT_REFRESH;

  /** The viewport that was refreshed. */
  viewport: {
    minLat: number;
    minLng: number;
    maxLat: number;
    maxLng: number;
  };

  /** Number of cells updated in this refresh. */
  cellCount: number;
}

export interface RefreshHintEvent extends IntelligenceEvent {
  type: IntelligenceEventType.REFRESH_HINT;
}
