import ngeohash from 'ngeohash';
import { Incident } from '../incidents/incident.model';
import { SafetyCell, ISafetyCell } from './safety-cell.model';
import {
  createEnvironmentalProvider,
  validateProviderForProduction,
  EnvironmentalContextProvider,
} from './providers/environmental-context.provider';
import {
  ISafetyProfile,
  LightingPreference,
} from '../safety-profile/safety-profile.model';
import {
  PublishedSafetyCellResult,
  PublishedHeatmapResponse,
  IntelligenceDataStatus,
  IntelligenceErrorCode,
  PUBLICATION_CONTRACT_VERSION,
} from './contracts/published-cell.contract';
import {
  evaluatePublicationPrivacy,
  CELL_STALENESS_THRESHOLD_HOURS,
} from './privacy-policy';
import { getTemporalState } from '../safety/solar.utils';
import { aggregateCellEvidence, selectAdmittedCellObservations } from './cell-evidence-aggregator';
import { logger } from '../../core/logger';

/**
 * SafetyProfileInput — a lightweight subset of ISafetyProfile used within the
 * intelligence engine. Accepts the full Mongoose document or a plain object.
 * All fields are optional so that the engine degrades gracefully when no profile
 * is available (Phase 2 behaviour is preserved).
 */
export interface SafetyProfileInput {
  lightingPreference?: ISafetyProfile['lightingPreference'];
  avoidIsolatedRoads?: ISafetyProfile['avoidIsolatedRoads'];
  routeSafetyLevel?: ISafetyProfile['routeSafetyLevel'];
  nightRouting?: ISafetyProfile['nightRouting'];
}

export interface RouteEvaluationResult {
  overallConfidence: number;
  routeQualityScore: number;
  dataStatus: 'SUFFICIENT' | 'INSUFFICIENT_DATA';
  explainableFactors: {
    incidentDensity: number;
    staleData: boolean;
    environmentalContextAvailable: boolean;
  };
  cells: PublishedSafetyCellResult[];
}

export class SafetyIntelligenceService {
  private static readonly CELL_COMPUTATION_VERSION = '5E.1';
  private static readonly GEOHASH_PRECISION = 7; // ~150m x 150m cells (privacy-preserving)
  private static readonly CACHE_TTL_MS = 15 * 60 * 1000; // 15 mins
  private static readonly MIN_SAMPLE_SIZE = 3; // Minimum incidents to show high confidence
  private static readonly MAX_VIEWPORT_CELLS = 200;
  private static readonly MAX_BBOX_DEGREES = 0.5; // ~55km — prevents country-scale extraction

  /**
   * Provider is created via factory to enforce production/development isolation.
   * In production: ProductionEnvironmentalProvider (returns UNAVAILABLE honestly).
   * In dev/test: MockEnvironmentalProvider (clearly labeled mock data).
   */
  private static environmentalProvider: EnvironmentalContextProvider = createEnvironmentalProvider();

  /**
   * Call at application startup to validate provider configuration.
   */
  public static validateConfiguration(): void {
    validateProviderForProduction(this.environmentalProvider);
    logger.info(`SafetyIntelligenceService: Provider validated (${this.environmentalProvider.getProviderName()})`);
  }

  // ═══════════════════════════════════════════════════════════════════
  // PUBLIC HEATMAP API — privacy-safe, server-authoritative
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Returns privacy-safe published cells for a bounded viewport.
   * This is the ONLY method that should serve public heatmap data.
   *
   * Raw incident coordinates are NEVER included in the response.
   * Cells that fail privacy thresholds are suppressed.
   */
  public static async getPublishedIntelligence(
    minLat: number, minLng: number, maxLat: number, maxLng: number
  ): Promise<PublishedHeatmapResponse> {
    // Validate viewport bounds
    const validation = this.validateViewport(minLat, minLng, maxLat, maxLng);
    if (validation) {
      return {
        status: 'error',
        data: {
          cells: [],
          viewport: { minLat, minLng, maxLat, maxLng },
          meta: {
            totalCells: 0,
            publishedCells: 0,
            suppressedCells: 0,
            dataStatus: 'UNAVAILABLE',
            generatedAt: new Date().toISOString(),
            version: PUBLICATION_CONTRACT_VERSION,
          },
        },
        error: validation,
      };
    }

    // Compute internal cells
    const internalCells = await this.getIntelligenceInBounds(minLat, minLng, maxLat, maxLng);

    // Transform to privacy-safe published format
    const publishedCells: PublishedSafetyCellResult[] = [];
    let suppressedCount = 0;

    for (const cell of internalCells) {
      const published = this.toPublishedCell(cell);
      if (published) {
        publishedCells.push(published);
      } else {
        suppressedCount++;
      }
    }

    const overallStatus: IntelligenceDataStatus =
      publishedCells.length === 0 ? (internalCells.length > 0 ? 'PRIVACY_RESTRICTED' : 'UNAVAILABLE') :
      publishedCells.every(cell => cell.dataStatus === 'SUFFICIENT') ? 'SUFFICIENT' :
      publishedCells.some(cell => cell.dataStatus === 'STALE') ? 'STALE' : 'INSUFFICIENT_DATA';

    return {
      status: 'success',
      data: {
        cells: publishedCells,
        viewport: { minLat, minLng, maxLat, maxLng },
        meta: {
          totalCells: internalCells.length,
          publishedCells: publishedCells.length,
          suppressedCells: suppressedCount,
          dataStatus: overallStatus,
          generatedAt: new Date().toISOString(),
          version: PUBLICATION_CONTRACT_VERSION,
        },
      },
    };
  }

  /**
   * Transforms an internal SafetyCell into a privacy-safe published contract.
   * Returns null if the cell must be suppressed for privacy.
   *
   * NEVER exposes: raw coordinates, reporter IDs, internal _id, __v,
   * source composition details, or trust mechanics.
   */
  private static toPublishedCell(cell: ISafetyCell): PublishedSafetyCellResult | null {
    // Evaluate privacy publication threshold
    const privacyResult = evaluatePublicationPrivacy({
      distinctContributors: Number.isFinite(cell.distinctContributors) ? cell.distinctContributors : 0,
      sampleSize: cell.sampleSize,
      containsSensitiveTypes: cell.containsSensitiveTypes !== false,
      temporallySparse: cell.temporallySparse !== false,
    });

    if (!privacyResult.mayPublish) {
      return null;
    }

    // Determine staleness
    const updatedAtMs = cell.lastUpdated instanceof Date ? cell.lastUpdated.getTime() : NaN;
    const hoursOld = (Date.now() - updatedAtMs) / (1000 * 60 * 60);
    const isStale = !Number.isFinite(hoursOld) || hoursOld > CELL_STALENESS_THRESHOLD_HOURS;

    let dataStatus: IntelligenceDataStatus;
    if (isStale) {
      dataStatus = 'STALE';
    } else if (cell.dataStatus === 'SUFFICIENT') {
      dataStatus = 'SUFFICIENT';
    } else {
      dataStatus = 'INSUFFICIENT_DATA';
    }

    // Determine evidence quality
    let evidenceQuality: 'HIGH' | 'MODERATE' | 'LOW' | 'NONE';
    if (cell.sampleSize >= 10) evidenceQuality = 'HIGH';
    else if (cell.sampleSize >= 5) evidenceQuality = 'MODERATE';
    else if (cell.sampleSize >= 3) evidenceQuality = 'LOW';
    else evidenceQuality = 'NONE';

    // Determine classification from score
    let classification: 'LOW_RISK' | 'MODERATE_RISK' | 'ELEVATED_RISK' | null = null;
    const validConfidence = Number.isFinite(cell.confidence) && cell.confidence >= 0 && cell.confidence <= 1;
    const publishedScore = dataStatus === 'SUFFICIENT' && validConfidence && typeof cell.score === 'number' &&
      Number.isFinite(cell.score) && cell.score >= 0 && cell.score <= 100 ? cell.score : null;
    if (dataStatus === 'SUFFICIENT' && publishedScore === null) dataStatus = 'INSUFFICIENT_DATA';
    if (publishedScore !== null) {
      if (publishedScore >= 75) classification = 'LOW_RISK';
      else if (publishedScore >= 50) classification = 'MODERATE_RISK';
      else classification = 'ELEVATED_RISK';
    }

    // Determine temporal context
    const { latitude, longitude } = ngeohash.decode(cell.geohash);
    const temporalState = getTemporalState(latitude, longitude, Date.now());
    let temporalContext: 'DAY' | 'TRANSITION' | 'NIGHT' | 'UNKNOWN';
    if (temporalState === 'DAY' || temporalState === 'NIGHT' || temporalState === 'TRANSITION') {
      temporalContext = temporalState;
    } else {
      temporalContext = 'UNKNOWN';
    }

    return {
      cellId: `cell-${cell.geohash}`,
      bounds: ngeohash.decode_bbox(cell.geohash),
      safetyScore: publishedScore,
      confidence: publishedScore !== null ? cell.confidence : null,
      dataStatus,
      freshness: Number.isFinite(updatedAtMs) ? cell.lastUpdated.toISOString() : new Date(0).toISOString(),
      temporalContext,
      evidenceQuality,
      classification,
      version: PUBLICATION_CONTRACT_VERSION,
      generatedAt: new Date().toISOString(),
    };
  }

  // ═══════════════════════════════════════════════════════════════════
  // VIEWPORT VALIDATION — security hardening
  // ═══════════════════════════════════════════════════════════════════

  private static validateViewport(
    minLat: number, minLng: number, maxLat: number, maxLng: number
  ): { code: string; message: string } | null {
    // Check for NaN or non-finite
    if ([minLat, minLng, maxLat, maxLng].some(v => !Number.isFinite(v))) {
      return { code: IntelligenceErrorCode.INVALID_VIEWPORT, message: 'Viewport contains invalid coordinates.' };
    }

    // Check geographic bounds
    if (minLat < -90 || maxLat > 90 || minLng < -180 || maxLng > 180) {
      return { code: IntelligenceErrorCode.INVALID_VIEWPORT, message: 'Viewport coordinates out of valid geographic range.' };
    }

    // Check ordering
    if (minLat >= maxLat || minLng >= maxLng) {
      return { code: IntelligenceErrorCode.INVALID_VIEWPORT, message: 'Viewport min must be less than max.' };
    }

    // Check size limit
    const latSpan = maxLat - minLat;
    const lngSpan = maxLng - minLng;
    if (latSpan > this.MAX_BBOX_DEGREES || lngSpan > this.MAX_BBOX_DEGREES) {
      return { code: IntelligenceErrorCode.VIEWPORT_TOO_LARGE, message: 'Viewport too large. Zoom in to see safety intelligence.' };
    }

    return null;
  }

  // ═══════════════════════════════════════════════════════════════════
  // INTERNAL INTELLIGENCE — Phase 2 baseline (PRESERVED)
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Retrieves or computes safety intelligence for a bounding box area.
   * Returns aggregated privacy-preserving cells.
   *
   * NOTE: This is an INTERNAL method. Public consumers should use
   * getPublishedIntelligence() which applies privacy filtering.
   */
  public static async getIntelligenceInBounds(
    minLat: number, minLng: number, maxLat: number, maxLng: number
  ): Promise<ISafetyCell[]> {
    // Generate geohashes for the bounding box
    const bboxes = ngeohash.bboxes(minLat, minLng, maxLat, maxLng, this.GEOHASH_PRECISION);
    
    // Protect against oversized payloads
    if (bboxes.length > this.MAX_VIEWPORT_CELLS) {
      throw new Error('Viewport too large. Zoom in to see safety intelligence.');
    }

    const cells: ISafetyCell[] = [];
    
    for (let offset = 0; offset < bboxes.length; offset += 8) {
      const batch = await Promise.all(bboxes.slice(offset, offset + 8).map(hash => this.getOrComputeCell(hash)));
      cells.push(...batch.filter((cell): cell is ISafetyCell => Boolean(cell)));
    }

    return cells;
  }

  /**
   * Evaluates a route by checking the safety cells it passes through.
   */
  public static async evaluateRoute(
    coordinates: [number, number][],
    profile?: SafetyProfileInput
  ): Promise<RouteEvaluationResult> {
    if (!coordinates || coordinates.length === 0) {
      throw new Error('Invalid coordinates');
    }
    
    if (coordinates.length > 1000) {
      throw new Error('Route payload too large');
    }

    const uniqueHashes = new Set<string>();
    let isMalformed = false;
    coordinates.forEach(coord => {
      if (!Array.isArray(coord) || coord.length !== 2) {
        isMalformed = true;
        return;
      }
      const lat = coord[1];
      const lng = coord[0];
      
      // Basic bounds check to prevent extreme malformed coordinates
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        isMalformed = true;
        return;
      }

      uniqueHashes.add(ngeohash.encode(lat, lng, this.GEOHASH_PRECISION));
    });

    if (isMalformed) {
      throw new Error('Malformed coordinates provided. Must be an array of [lng, lat] pairs within valid geographic bounds.');
    }

    const cells: ISafetyCell[] = [];
    let totalScore = 0;
    let scoredCellsCount = 0;
    let totalConfidence = 0;
    let incidentDensitySum = 0;
    let staleDataCount = 0;

    for (const hash of uniqueHashes) {
      const cell = await this.getOrComputeCell(hash, profile);
      cells.push(cell);
      if (cell.dataStatus === 'SUFFICIENT' && cell.score !== null) {
        totalScore += cell.score;
        scoredCellsCount++;
      }
      totalConfidence += cell.confidence;
      incidentDensitySum += cell.context.incidentDensity;
      
      const isStale = (Date.now() - cell.lastUpdated.getTime()) > this.CACHE_TTL_MS * 4; // 1 hour
      if (isStale) staleDataCount++;
    }

    const avgConfidence = uniqueHashes.size > 0 ? totalConfidence / uniqueHashes.size : 0;
    // If no sufficient data, overall score is null to avoid false safety claims
    const avgScore = scoredCellsCount > 0 ? totalScore / scoredCellsCount : null; 
    
    // Determine environmental context availability honestly
    const envProviderIsProduction = this.environmentalProvider.isProductionProvider();

    // Map internal DB cells to privacy-safe PublishedSafetyCellResult contract
    const publishedCells: PublishedSafetyCellResult[] = [];
    for (const cell of cells) {
      const published = this.toPublishedCell(cell);
      if (published) {
        publishedCells.push(published);
      }
    }
    // A route aggregate must not reveal suppressed cell intelligence indirectly.
    const allCellsAssessable = publishedCells.length === cells.length &&
      publishedCells.every(cell => cell.dataStatus === 'SUFFICIENT' &&
        typeof cell.safetyScore === 'number' && Number.isFinite(cell.safetyScore));

    return {
      overallConfidence: allCellsAssessable ? avgConfidence : 0,
      routeQualityScore: allCellsAssessable && scoredCellsCount === cells.length && avgScore !== null ? avgScore : 0,
      dataStatus: allCellsAssessable && scoredCellsCount === cells.length ? 'SUFFICIENT' : 'INSUFFICIENT_DATA',
      explainableFactors: {
        // Internal cell counts must not reveal evidence hidden by publication rules.
        incidentDensity: allCellsAssessable ? incidentDensitySum : 0,
        staleData: allCellsAssessable && staleDataCount > uniqueHashes.size * 0.5,
        environmentalContextAvailable: !envProviderIsProduction // In production without real source, env is unavailable
      },
      cells: publishedCells
    };
  }

  /**
   * Computes safety intelligence for a specific spatial cell.
   */
  private static async getOrComputeCell(
    geohash: string,
    profile?: SafetyProfileInput
  ): Promise<ISafetyCell> {
    let cell = await SafetyCell.findOne({ geohash });
    
    // Cache hit and fresh
    if (cell && cell.computationVersion === this.CELL_COMPUTATION_VERSION &&
      (Date.now() - cell.lastUpdated.getTime()) < this.CACHE_TTL_MS) {
      return cell;
    }

    // Cache miss or stale, compute fresh
    const { latitude, longitude } = ngeohash.decode(geohash);
    
    // Find incidents in the last 30 days within this approximate geohash area (~150m)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const incidents = await Incident.find({
      status: 'active',
      createdAt: { $gte: thirtyDaysAgo },
      location: {
        $nearSphere: {
          $geometry: {
            type: 'Point',
            coordinates: [longitude, latitude] // Mongo expects [lng, lat]
          },
          $maxDistance: 200 // Search slightly wider than the geohash to catch edges
        }
      }
    });

    // Time decay & confidence logic
    let scorePenalty = 0;
    let totalWeight = 0;
    const now = Date.now();
    const evidenceSummary = aggregateCellEvidence(incidents, latitude, longitude, now);
    const admittedIncidents = selectAdmittedCellObservations(incidents, now);

    for (const incident of admittedIncidents) {
      // Exponential time decay: 1.0 for today, decaying to ~0.1 at 30 days
      const daysOld = (now - incident.createdAt.getTime()) / (1000 * 60 * 60 * 24);
      const timeWeight = Math.max(0.1, Math.exp(-daysOld / 7));
      
      // Confidence weight: rely on incident.confidenceScore (default 0.5)
      const confidenceWeight = incident.confidenceScore || 0.5;
      
      const effectiveWeight = timeWeight * confidenceWeight;
      scorePenalty += (10 * effectiveWeight); // Max 10 points penalty per incident
      totalWeight += effectiveWeight;
    }

    // Compute Base Score (100 = perfect, 0 = worst)
    let finalScore: number | null = Math.max(0, 100 - scorePenalty);
    
    // Confidence calculation based on sample size and freshness
    let cellConfidence = 0.5; // Base uncertainty
    let dataStatus: 'SUFFICIENT' | 'INSUFFICIENT_DATA' = 'SUFFICIENT';

    if (admittedIncidents.length >= this.MIN_SAMPLE_SIZE) {
      cellConfidence = Math.min(1.0, 0.5 + (totalWeight * 0.1));
    } else {
      cellConfidence = Math.max(0.0, 0.2 + (admittedIncidents.length * 0.1)); // Low uncertainty if sparse data
      dataStatus = 'INSUFFICIENT_DATA';
      finalScore = null; // NEVER assume safe if unknown
    }

    // Environmental Context Integration
    const envContext = await this.environmentalProvider.getEnvironmentalContext(latitude, longitude);
    const flags = envContext.urbanCharacteristics || [];
    
    if (envContext.lighting === 'unknown' || envContext.lighting === 'unavailable') {
      cellConfidence = Math.max(0.0, cellConfidence - 0.2); // Reduce confidence if env is unknown/unavailable
      flags.push('environmental_context_unavailable');
    } else if (envContext.lighting === 'poor' && finalScore !== null) {
      // ── Phase 3A Profile Integration ────────────────────────────────────
      // If lighting is CONFIRMED poor (not unknown/uncertain) and the user
      // has explicitly opted for well-lit routes, apply a stronger penalty.
      // Penalty is deterministic, documented, and bounded.
      //
      // Standard penalty (no profile or neutral preference): -5 points
      // require_well_lit preference: -15 points (3x, to meaningfully
      // deprioritise poorly lit cells for users who need this)
      //
      // SAFETY INVARIANT:
      //   lighting = 'unknown' is NOT treated as poor lighting,
      //   even when require_well_lit is set. Uncertainty is preserved.
      // ──────────────────────────────────────────────────────────────────
      const lightingPenalty =
        profile?.lightingPreference === LightingPreference.REQUIRE_WELL_LIT
          ? 15  // stronger preference penalty (documented: 15pt)
          : 5;  // standard Phase 2 penalty

      finalScore = Math.max(0, finalScore - lightingPenalty);
      flags.push('poor_lighting');

      if (profile?.lightingPreference === LightingPreference.REQUIRE_WELL_LIT) {
        flags.push('lighting_preference_penalty_applied');
      }
    }

    // ── Phase 3A: Isolated Road Avoidance ─────────────────────────────────
    // Only applied when:
    //   1. User has explicitly set avoidIsolatedRoads = true
    //   2. Underlying data EXPLICITLY identifies the area as isolated
    //      (must appear in urbanCharacteristics from a verified source)
    //   3. finalScore is non-null (data is SUFFICIENT)
    //
    // SAFETY INVARIANTS:
    //   - Absence of data is NOT treated as isolation.
    //   - 'mock_data_for_development' characteristic does NOT trigger this.
    //   - Penalty is bounded at -20 points, deterministic.
    // ──────────────────────────────────────────────────────────────────────
    const isVerifiedIsolated =
      envContext.isVerified &&
      envContext.urbanCharacteristics.some(
        (c) => c === 'isolated' || c === 'isolated_road'
      );

    if (
      profile?.avoidIsolatedRoads === true &&
      isVerifiedIsolated &&
      finalScore !== null
    ) {
      finalScore = Math.max(0, finalScore - 20); // bounded at 20pt
      flags.push('isolated_road_avoidance_penalty_applied');
    }

    // (Legacy isLateNight time-of-day weighting removed to prevent double-counting.
    // Time-based safety logic is now authoritatively handled by NightSafetyService).

    // Upsert the cell
    if (!cell) {
      cell = new SafetyCell({ geohash });
    }
    
    cell.dataStatus = dataStatus;
    cell.computationVersion = this.CELL_COMPUTATION_VERSION;
    cell.score = finalScore;
    cell.confidence = cellConfidence;
    cell.sampleSize = evidenceSummary.sampleSize;
    cell.distinctContributors = evidenceSummary.distinctContributors;
    cell.containsSensitiveTypes = evidenceSummary.containsSensitiveTypes;
    cell.temporallySparse = evidenceSummary.temporallySparse;
    cell.lastUpdated = new Date();
    cell.context = {
      incidentDensity: admittedIncidents.length,
      trend: 'unknown', // Need historical delta for actual trend
      environmentalFlags: flags
    };
    cell.sourceComposition = {
      historicalIncidents: admittedIncidents.filter(i => (now - i.createdAt.getTime()) > 48*60*60*1000).length,
      recentReports: admittedIncidents.filter(i => (now - i.createdAt.getTime()) <= 48*60*60*1000).length,
      sosEvents: 0 // Tracked separately — SOS events require dedicated query
    };

    await cell.save();
    return cell;
  }

  /**
   * Allows injection of a provider for testing purposes.
   * In production, the factory guard will reject non-production providers.
   */
  public static setEnvironmentalProvider(provider: EnvironmentalContextProvider): void {
    this.environmentalProvider = provider;
  }
}
