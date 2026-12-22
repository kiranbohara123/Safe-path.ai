/**
 * ═══════════════════════════════════════════════════════════════════════
 * Environmental Context Provider — Production Interface & Factory
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Phase 5B: Factor Provenance Architecture
 *
 * Every environmental factor has an explicit interface, source,
 * availability state, and production/development isolation boundary.
 *
 * RULES:
 * - Production MUST NOT use MockEnvironmentalProvider.
 * - If no real provider exists, production returns UNAVAILABLE/UNKNOWN.
 * - Unknown lighting MUST NOT be converted to poor or good.
 * - Unknown crowd MUST NOT be converted to empty or active.
 * - Test fixtures may use mocks but only via explicit test injection.
 */

import { logger } from '../../../core/logger';
import { env } from '../../../config/env';

// ─────────────────────────────────────────────────────────────────────
// Factor Provenance — documents each factor's source and semantics
// ─────────────────────────────────────────────────────────────────────

export interface FactorProvenance {
  /** Unique factor identifier. */
  factorName: string;
  /** Source system/API that provides this factor. */
  source: string;
  /** Entity responsible for data quality. */
  owner: string;
  /** Data type description. */
  dataType: string;
  /** Possible availability states. */
  availabilityStates: string[];
  /** Freshness semantics description. */
  freshnessSemantics: string;
  /** Confidence semantics description. */
  confidenceSemantics: string;
  /** Privacy implications. */
  privacyImplications: string;
  /** Whether this factor may be published to clients. */
  publishable: boolean;
  /** Whether this factor affects scoring. */
  affectsScoring: boolean;
  /** Whether this factor is presentation-only. */
  presentationOnly: boolean;
}

/**
 * Canonical factor provenance registry.
 * Every factor used in intelligence MUST be documented here.
 */
export const FACTOR_PROVENANCE: Record<string, FactorProvenance> = {
  lighting: {
    factorName: 'lighting',
    source: 'NONE (no real-world provider integrated)',
    owner: 'SafetyIntelligenceService',
    dataType: 'categorical: good | poor | unknown | unavailable',
    availabilityStates: ['AVAILABLE', 'UNKNOWN', 'UNAVAILABLE'],
    freshnessSemantics: 'Real-time where available; otherwise UNAVAILABLE',
    confidenceSemantics: 'High only with verified real-time source; otherwise 0',
    privacyImplications: 'Low — no PII in lighting data',
    publishable: true,
    affectsScoring: true,
    presentationOnly: false,
  },
  crowdDensity: {
    factorName: 'crowdDensity',
    source: 'NONE (no real-world provider integrated)',
    owner: 'SafetyIntelligenceService',
    dataType: 'categorical: high | medium | low | unknown | unavailable',
    availabilityStates: ['AVAILABLE', 'UNKNOWN', 'UNAVAILABLE'],
    freshnessSemantics: 'Real-time where available; otherwise UNAVAILABLE',
    confidenceSemantics: 'High only with verified real-time source; otherwise 0',
    privacyImplications: 'Medium — aggregate only, no individual tracking',
    publishable: true,
    affectsScoring: true,
    presentationOnly: false,
  },
  incidents: {
    factorName: 'incidents',
    source: 'SafetyIntelligenceService → Incident collection',
    owner: 'SafetyIntelligenceService',
    dataType: 'count + time-decayed weight',
    availabilityStates: ['SUFFICIENT', 'INSUFFICIENT_DATA', 'UNAVAILABLE'],
    freshnessSemantics: '30-day rolling window with exponential decay (7-day half-life)',
    confidenceSemantics: 'Based on sample size (min 3 for SUFFICIENT)',
    privacyImplications: 'HIGH — raw coordinates must never be published',
    publishable: false,
    affectsScoring: true,
    presentationOnly: false,
  },
  safeHaven: {
    factorName: 'safeHaven',
    source: 'SafePlace collection (user-contributed + admin-verified)',
    owner: 'SafePlaceService',
    dataType: 'proximity count by type',
    availabilityStates: ['AVAILABLE', 'LIMITED', 'UNAVAILABLE'],
    freshnessSemantics: 'Static until re-verified; isVerified flag required for production',
    confidenceSemantics: 'High only when isVerified=true',
    privacyImplications: 'Low for public places; do not expose addedBy user ID',
    publishable: true,
    affectsScoring: true,
    presentationOnly: false,
  },
  temporalContext: {
    factorName: 'temporalContext',
    source: 'NightSafetyService (Phase 4 — LOCKED)',
    owner: 'NightSafetyService',
    dataType: 'TemporalState enum + NightSafetyFactor',
    availabilityStates: ['AVAILABLE'],
    freshnessSemantics: 'Computed per-request from solar position',
    confidenceSemantics: 'Deterministic — always HIGH (solar calculation)',
    privacyImplications: 'None — derived from public astronomical data',
    publishable: true,
    affectsScoring: true,
    presentationOnly: false,
  },
};

// ─────────────────────────────────────────────────────────────────────
// Environmental Context — canonical interface
// ─────────────────────────────────────────────────────────────────────

export interface EnvironmentalContext {
  lighting: 'good' | 'poor' | 'unknown' | 'unavailable';
  crowdDensity: 'high' | 'medium' | 'low' | 'unknown' | 'unavailable';
  urbanCharacteristics: string[];
  isVerified: boolean;
  /** Source identifier for provenance tracking. */
  source: string;
  /** ISO 8601 timestamp of when this data was fetched. */
  fetchedAt: string;
}

export interface EnvironmentalContextProvider {
  getEnvironmentalContext(lat: number, lng: number): Promise<EnvironmentalContext>;
  /** Returns the provider's name for provenance. */
  getProviderName(): string;
  /** Returns true if this provider is suitable for production use. */
  isProductionProvider(): boolean;
}

// ─────────────────────────────────────────────────────────────────────
// Production Environmental Provider — returns UNAVAILABLE/UNKNOWN
// honestly when no real-world data source is integrated.
// ─────────────────────────────────────────────────────────────────────

export class ProductionEnvironmentalProvider implements EnvironmentalContextProvider {
  getProviderName(): string {
    return 'ProductionEnvironmentalProvider';
  }

  isProductionProvider(): boolean {
    return true;
  }

  /**
   * Returns honest UNAVAILABLE states.
   *
   * When a real-world API (e.g., Google Places, Overpass, HERE) is integrated,
   * this class will be extended to query that source. Until then, all
   * environmental factors are truthfully reported as UNAVAILABLE.
   *
   * UNKNOWN is NOT converted to poor or good.
   * UNAVAILABLE is NOT converted to any fabricated state.
   */
  async getEnvironmentalContext(_lat: number, _lng: number): Promise<EnvironmentalContext> {
    return {
      lighting: 'unavailable',
      crowdDensity: 'unavailable',
      urbanCharacteristics: [],
      isVerified: false,
      source: 'ProductionEnvironmentalProvider (no real-world source integrated)',
      fetchedAt: new Date().toISOString(),
    };
  }
}

// ─────────────────────────────────────────────────────────────────────
// Mock Environmental Provider — DEVELOPMENT/TEST ONLY
// ─────────────────────────────────────────────────────────────────────

export class MockEnvironmentalProvider implements EnvironmentalContextProvider {
  getProviderName(): string {
    return 'MockEnvironmentalProvider';
  }

  isProductionProvider(): boolean {
    return false;
  }

  async getEnvironmentalContext(lat: number, lng: number): Promise<EnvironmentalContext> {
    // Deterministic pseudo-random generation for consistent test behavior
    const seed = Math.abs(lat * lng * 10000);
    const isNight = new Date().getHours() < 6 || new Date().getHours() > 18;
    
    const lighting = isNight ? (seed % 3 === 0 ? 'poor' : 'good') : 'good';
    const crowdDensity = seed % 5 === 0 ? 'high' : (seed % 2 === 0 ? 'medium' : 'low');
    
    return {
      lighting: lighting as 'good' | 'poor',
      crowdDensity: crowdDensity as 'high' | 'medium' | 'low',
      urbanCharacteristics: ['mock_data_for_development'],
      isVerified: false,
      source: 'MockEnvironmentalProvider (DEVELOPMENT ONLY)',
      fetchedAt: new Date().toISOString(),
    };
  }
}

// ─────────────────────────────────────────────────────────────────────
// Provider Factory — enforces production/development isolation
// ─────────────────────────────────────────────────────────────────────

/**
 * Creates the appropriate environmental provider based on NODE_ENV.
 *
 * PRODUCTION:
 *   - Always returns ProductionEnvironmentalProvider.
 *   - MockEnvironmentalProvider CANNOT be used.
 *   - If no real-world source is configured, factors return UNAVAILABLE.
 *
 * DEVELOPMENT / TEST:
 *   - Returns MockEnvironmentalProvider for development convenience.
 *   - Mock data is clearly labeled and non-verified.
 */
export function createEnvironmentalProvider(): EnvironmentalContextProvider {
  if (env.NODE_ENV === 'production') {
    logger.info('EnvironmentalProvider: Using ProductionEnvironmentalProvider (real data or UNAVAILABLE)');
    return new ProductionEnvironmentalProvider();
  }
  
  logger.info('EnvironmentalProvider: Using MockEnvironmentalProvider (DEVELOPMENT/TEST ONLY)');
  return new MockEnvironmentalProvider();
}

/**
 * Runtime guard: prevents mock providers from being used in production.
 * Call this at application startup to fail fast on misconfiguration.
 */
export function validateProviderForProduction(provider: EnvironmentalContextProvider): void {
  const isProduction = env.NODE_ENV === 'production' || process.env.NODE_ENV === 'production';
  if (isProduction && !provider.isProductionProvider()) {
    const msg = `FATAL: Non-production provider "${provider.getProviderName()}" ` +
      `cannot be used in production. This is a configuration error.`;
    logger.error(msg);
    throw new Error(msg);
  }
}
