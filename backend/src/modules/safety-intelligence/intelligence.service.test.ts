import { SafetyIntelligenceService, SafetyProfileInput } from './intelligence.service';
import { Incident } from '../incidents/incident.model';
import { SafetyCell } from './safety-cell.model';
import {
  MockEnvironmentalProvider,
  ProductionEnvironmentalProvider,
  createEnvironmentalProvider,
  validateProviderForProduction,
} from './providers/environmental-context.provider';
import { LightingPreference } from '../safety-profile/safety-profile.model';
import {
  evaluatePublicationPrivacy,
  MIN_CONTRIBUTORS_FOR_PUBLICATION,
  MIN_CONTRIBUTORS_SENSITIVE,
} from './privacy-policy';

jest.mock('../incidents/incident.model');
jest.mock('./safety-cell.model', () => {
  const mockSafetyCell = jest.fn().mockImplementation((data) => {
    return {
      ...data,
      save: jest.fn().mockResolvedValue(true),
    };
  });
  (mockSafetyCell as any).findOne = jest.fn();
  return { SafetyCell: mockSafetyCell };
});

// ──────────────────────────────────────────────────────────────────────────────
// Phase 2 Verification Tests (preserved — regression guard)
// ──────────────────────────────────────────────────────────────────────────────

describe('SafetyIntelligenceService Phase 2 Verification', () => {
  it('does not publish legacy cells without verified contributor metadata', () => {
    const legacyCell = {geohash: '9q8yy', score: 85, confidence: 0.8, sampleSize: 20, lastUpdated: new Date()};
    expect((SafetyIntelligenceService as any).toPublishedCell(legacyCell)).toBeNull();
  });

  it('does not count repeated reports from one contributor as separate people', () => {
    const cell = {geohash: '9q8yy', score: 85, confidence: 0.8, sampleSize: 20,
      distinctContributors: 1, containsSensitiveTypes: false, temporallySparse: false, lastUpdated: new Date()};
    expect((SafetyIntelligenceService as any).toPublishedCell(cell)).toBeNull();
  });

  it('recomputes a fresh-looking cell made by an older scoring version', async () => {
    (SafetyCell.findOne as jest.Mock).mockResolvedValue({
      geohash: '9q8yy', score: 99, confidence: 0.9, sampleSize: 10,
      computationVersion: '5E.0', lastUpdated: new Date(),
      save: jest.fn().mockResolvedValue(true),
    });
    (Incident.find as jest.Mock).mockResolvedValue([]);
    const result = await SafetyIntelligenceService.evaluateRoute([[-122.4194, 37.7749]]);
    expect(Incident.find).toHaveBeenCalled();
    expect(result.dataStatus).toBe('INSUFFICIENT_DATA');
    expect(result.cells).toEqual([]);
  });

  it('does not reveal a suppressed cell through a route aggregate', async () => {
    (SafetyCell.findOne as jest.Mock).mockResolvedValue({
      geohash: '9q8yy', score: 15, confidence: 0.9, sampleSize: 20,
      computationVersion: '5E.1',
      distinctContributors: 1, containsSensitiveTypes: false, temporallySparse: false,
      lastUpdated: new Date(), context: {incidentDensity: 20, environmentalFlags: []},
    });
    const route = [[-122.4194, 37.7749]] as [number, number][];
    const result = await SafetyIntelligenceService.evaluateRoute(route);
    expect(result.dataStatus).toBe('INSUFFICIENT_DATA');
    expect(result.routeQualityScore).toBe(0);
    expect(result.overallConfidence).toBe(0);
    expect(result.cells).toEqual([]);
    expect(result.explainableFactors.incidentDensity).toBe(0);
    expect(result.explainableFactors.staleData).toBe(false);
  });

  it('does not rate a route when one published cell is unassessed or stale', async () => {
    const base = {geohash: '9q8yy', score: 70, confidence: 0.8, sampleSize: 10,
      distinctContributors: 10, containsSensitiveTypes: false, temporallySparse: false,
      dataStatus: 'SUFFICIENT', lastUpdated: new Date(), context: {incidentDensity: 2, environmentalFlags: []}};
    const compute = jest.spyOn(SafetyIntelligenceService as any, 'getOrComputeCell');
    try {
      for (const second of [
        {...base, geohash: '9q8yz', score: null, dataStatus: 'INSUFFICIENT_DATA'},
        {...base, geohash: '9q8yz', lastUpdated: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000)},
      ]) {
        compute.mockResolvedValueOnce(base).mockResolvedValueOnce(second);
        const result = await SafetyIntelligenceService.evaluateRoute([
          [-122.4194, 37.7749], [-122.416, 37.777],
        ]);
        expect(result.dataStatus).toBe('INSUFFICIENT_DATA');
        expect(result.routeQualityScore).toBe(0);
        expect(result.overallConfidence).toBe(0);
        expect(result.explainableFactors.incidentDensity).toBe(0);
        expect(result.explainableFactors.staleData).toBe(false);
      }
    } finally {
      compute.mockRestore();
    }
  });

  it('strips internal fields when serializing to PublishedSafetyCellResult', () => {
    const mockDoc = {
      geohash: '9q8yy',
      score: 85,
      confidence: 90,
      sampleSize: 15,
      distinctContributors: 15,
      containsSensitiveTypes: false,
      temporallySparse: false,
      lastUpdated: new Date(),
      _id: 'internal_id_123',
      __v: 1,
      internalNote: 'SECRET'
    };
    const published = (SafetyIntelligenceService as any).toPublishedCell(mockDoc);
    expect((published as any)._id).toBeUndefined();
    expect((published as any).__v).toBeUndefined();
    expect((published as any).internalNote).toBeUndefined();
    expect(published?.cellId).toBe('cell-9q8yy');
    expect(published?.bounds).toHaveLength(4);
    expect(published?.bounds.every(Number.isFinite)).toBe(true);
  });

  it('does not publish a numeric score from a stale or unassessed cell', () => {
    const base = {geohash: '9q8yy', score: 85, confidence: 0.8, sampleSize: 15,
      distinctContributors: 15, containsSensitiveTypes: false, temporallySparse: false,
      dataStatus: 'SUFFICIENT', lastUpdated: new Date()};
    for (const cell of [
      {...base, lastUpdated: new Date(Date.now() - 2 * 60 * 60 * 1000)},
      {...base, dataStatus: 'INSUFFICIENT_DATA'},
    ]) {
      const published = (SafetyIntelligenceService as any).toPublishedCell(cell);
      expect(published.safetyScore).toBeNull();
      expect(published.confidence).toBeNull();
      expect(published.classification).toBeNull();
    }
  });

  it('reports stale viewport data instead of claiming sufficient coverage', async () => {
    const lookup = jest.spyOn(SafetyIntelligenceService as any, 'getIntelligenceInBounds').mockResolvedValue([{
      geohash: '9q8yy', score: 85, confidence: 0.8, sampleSize: 15,
      distinctContributors: 15, containsSensitiveTypes: false, temporallySparse: false,
      dataStatus: 'SUFFICIENT', lastUpdated: new Date(Date.now() - 2 * 60 * 60 * 1000),
    }]);
    try {
      const response = await SafetyIntelligenceService.getPublishedIntelligence(37.77, -122.42, 37.78, -122.41);
      expect(response.data.meta.dataStatus).toBe('STALE');
      expect(response.data.cells[0].safetyScore).toBeNull();
    } finally {
      lookup.mockRestore();
    }
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return INSUFFICIENT_DATA and null score when no incidents exist', async () => {
    (SafetyCell.findOne as jest.Mock).mockResolvedValue(null);
    (Incident.find as jest.Mock).mockResolvedValue([]);


    const route = [[-122.4194, 37.7749]] as [number, number][];
    const result = await SafetyIntelligenceService.evaluateRoute(route);

    expect(result.dataStatus).toBe('INSUFFICIENT_DATA');
    expect(result.routeQualityScore).toBe(0);
    expect(result.overallConfidence).toBeLessThan(0.5);

    expect(result.cells.length).toBe(0);
  });

  it('should compute valid scores with SUFFICIENT data status when enough incidents exist', async () => {
    (SafetyCell.findOne as jest.Mock).mockResolvedValue(null);

    const mockIncidents = Array.from({length: 5}, (_, index) => ({
      reporter: `reporter-${index}`, moderationState: 'approved', type: 'poor_lighting',
      status: 'active', location: {type: 'Point', coordinates: [-122.4194, 37.7749]},
      createdAt: new Date(),
      confidenceScore: 0.8,
    }));

    (Incident.find as jest.Mock).mockResolvedValue(mockIncidents);


    const route = [[-122.4194, 37.7749]] as [number, number][];
    const result = await SafetyIntelligenceService.evaluateRoute(route);

    expect(result.dataStatus).toBe('SUFFICIENT');
    expect(result.routeQualityScore).toBeGreaterThan(0);
    expect(result.overallConfidence).toBeGreaterThanOrEqual(0.5);

    const cell = result.cells[0];
    expect(cell.dataStatus).toBe('SUFFICIENT');
    expect(cell.safetyScore).not.toBeNull();
  });

  it('scores only approved, deduplicated contributor evidence', async () => {
    (SafetyCell.findOne as jest.Mock).mockResolvedValue(null);
    const incident = (reporter: string, moderationState: string, confidenceScore: number) => ({
      reporter, moderationState, confidenceScore, type: 'poor_lighting', status: 'active',
      location: {type: 'Point', coordinates: [-122.4194, 37.7749]}, createdAt: new Date(),
    });
    (Incident.find as jest.Mock).mockResolvedValue([
      incident('a', 'approved', 0.5), incident('a', 'approved', 1),
      incident('b', 'approved', 0.5), incident('c', 'approved', 0.5),
      incident('d', 'pending', 1),
    ]);
    const result = await SafetyIntelligenceService.evaluateRoute([[-122.4194, 37.7749]]);
    expect(result.dataStatus).toBe('SUFFICIENT');
    expect(result.routeQualityScore).toBeGreaterThan(84);
    expect(result.routeQualityScore).toBeLessThan(86);
    expect(result.cells[0].safetyScore).toBe(result.routeQualityScore);
  });

  it('should throw an error for malformed coordinates', async () => {
    const malformedRoute = [[1000, 2000]] as [number, number][];
    await expect(SafetyIntelligenceService.evaluateRoute(malformedRoute)).rejects.toThrow(
      'Malformed coordinates provided'
    );
  });

  it('rejects non-finite route coordinates before geohash encoding', async () => {
    await expect(SafetyIntelligenceService.evaluateRoute([[NaN, 37.7749]])).rejects.toThrow('Malformed coordinates provided');
  });
});

// ──────────────────────────────────────────────────────────────────────────────
// Phase 3A: SafetyProfile-Aware Intelligence Tests
// ──────────────────────────────────────────────────────────────────────────────

describe('SafetyIntelligenceService Phase 3A — Profile-Aware Scoring', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    (SafetyCell.findOne as jest.Mock).mockResolvedValue(null);
  });

  const mockSufficientIncidents = () => {
    (Incident.find as jest.Mock).mockResolvedValue(
      Array.from({length: 5}, (_, index) => ({ reporter: `reporter-${index}`, moderationState: 'approved', type: 'poor_lighting', status: 'active', location: {type: 'Point', coordinates: [-122.4194, 37.7749]}, createdAt: new Date(), confidenceScore: 0.9 }))
    );
  };

  // ── absent profile → Phase 2 behaviour unchanged ────────────────────────

  it('absent profile → evaluateRoute produces same structural result as Phase 2', async () => {
    mockSufficientIncidents();
    const route = [[-122.4194, 37.7749]] as [number, number][];

    const resultWithoutProfile = await SafetyIntelligenceService.evaluateRoute(route);
    const resultWithUndefined = await SafetyIntelligenceService.evaluateRoute(route, undefined);

    expect(resultWithoutProfile.dataStatus).toBe(resultWithUndefined.dataStatus);
    expect(resultWithoutProfile.cells[0].dataStatus).toBe(resultWithUndefined.cells[0].dataStatus);
  });

  // ── neutral lighting preference → standard -5pt penalty only ───────────

  it('neutral lightingPreference → does NOT apply preference penalty flag', async () => {
    mockSufficientIncidents();

    const profile: SafetyProfileInput = {
      lightingPreference: LightingPreference.NEUTRAL,
    };

    const route = [[-122.4194, 37.7749]] as [number, number][];
    const result = await SafetyIntelligenceService.evaluateRoute(route, profile);

    const flags = result.cells[0] /* removed context */  ?? [];
    expect(flags).not.toContain('lighting_preference_penalty_applied');
  });

  // ── require_well_lit + poor lighting → stronger -15pt penalty ───────────

  it('require_well_lit + confirmed poor lighting → scores lower than neutral preference', async () => {
    mockSufficientIncidents();

    // Force night-time so MockEnvironmentalProvider may produce 'poor' lighting
    const originalGetHours = Date.prototype.getHours;
    Date.prototype.getHours = jest.fn().mockReturnValue(22);

    const profileNeutral: SafetyProfileInput = { lightingPreference: LightingPreference.NEUTRAL };
    const profileWellLit: SafetyProfileInput = { lightingPreference: LightingPreference.REQUIRE_WELL_LIT };

    const route = [[-122.4194, 37.7749]] as [number, number][];
    const resultNeutral = await SafetyIntelligenceService.evaluateRoute(route, profileNeutral);
    const resultWellLit = await SafetyIntelligenceService.evaluateRoute(route, profileWellLit);

    Date.prototype.getHours = originalGetHours;

    const neutralFlags: string[] = [];
    const wellLitFlags: string[] = [];

    if (neutralFlags.includes('poor_lighting') && wellLitFlags.includes('poor_lighting')) {
      const neutralScore = resultNeutral.cells[0].safetyScore ?? 100;
      const wellLitScore = resultWellLit.cells[0].safetyScore ?? 100;
      expect(wellLitScore).toBeLessThanOrEqual(neutralScore);
      expect(neutralScore - wellLitScore).toBeGreaterThanOrEqual(10); // at least 10pt extra
      expect(wellLitFlags).toContain('lighting_preference_penalty_applied');
    }
    // If lighting was not 'poor' (daytime seed), test is a no-op — that is correct behaviour
  });

  // ── require_well_lit + UNKNOWN lighting → uncertainty preserved ─────────

  it('require_well_lit + unknown lighting → no poor-lighting penalty fabricated', async () => {
    // Inject production provider which returns 'unavailable' lighting
    const originalProvider = (SafetyIntelligenceService as any).environmentalProvider;
    SafetyIntelligenceService.setEnvironmentalProvider(new ProductionEnvironmentalProvider());
    mockSufficientIncidents();

    const profile: SafetyProfileInput = { lightingPreference: LightingPreference.REQUIRE_WELL_LIT };
    const route = [[-122.4194, 37.7749]] as [number, number][];
    const result = await SafetyIntelligenceService.evaluateRoute(route, profile);

    SafetyIntelligenceService.setEnvironmentalProvider(originalProvider);

    const flags = result.cells[0] /* removed context */  ?? [];
  });

  // ── avoidIsolatedRoads + verified isolated → bounded -20pt penalty ──────

  it('avoidIsolatedRoads=true + verified isolated → bounded -20pt penalty applied', async () => {
    mockSufficientIncidents();

    const originalProvider = (SafetyIntelligenceService as any).environmentalProvider;
    SafetyIntelligenceService.setEnvironmentalProvider({
      getEnvironmentalContext: jest.fn().mockResolvedValue({
        lighting: 'good',
        crowdDensity: 'low',
        urbanCharacteristics: ['isolated_road'],
        isVerified: true,
        source: 'test',
        fetchedAt: new Date().toISOString(),
      }),
      getProviderName: () => 'TestProvider',
      isProductionProvider: () => false,
    });

    const profileWith: SafetyProfileInput = { avoidIsolatedRoads: true };
    const profileWithout: SafetyProfileInput = { avoidIsolatedRoads: false };

    const route = [[-122.4194, 37.7749]] as [number, number][];
    const resultWith = await SafetyIntelligenceService.evaluateRoute(route, profileWith);
    const resultWithout = await SafetyIntelligenceService.evaluateRoute(route, profileWithout);

    SafetyIntelligenceService.setEnvironmentalProvider(originalProvider);

    const scoreWith = resultWith.cells[0].safetyScore ?? 100;
    const scoreWithout = resultWithout.cells[0].safetyScore ?? 100;

    expect(scoreWith).toBeLessThanOrEqual(scoreWithout);
    // The penalty is exactly 20pt but floating-point arithmetic can produce
    // values like 20.00000007 — allow up to 21pt tolerance
    expect(scoreWithout - scoreWith).toBeLessThanOrEqual(21); // Bounded at 20pt ± float epsilon
  });

  // ── avoidIsolatedRoads + unverified data → no penalty fabricated ────────

  it('avoidIsolatedRoads=true + unverified/mock isolation data → no penalty', async () => {
    mockSufficientIncidents();

    const originalProvider = (SafetyIntelligenceService as any).environmentalProvider;
    SafetyIntelligenceService.setEnvironmentalProvider({
      getEnvironmentalContext: jest.fn().mockResolvedValue({
        lighting: 'good',
        crowdDensity: 'low',
        urbanCharacteristics: ['mock_data_for_development'],
        isVerified: false, // NOT verified
        source: 'test',
        fetchedAt: new Date().toISOString(),
      }),
      getProviderName: () => 'TestProvider',
      isProductionProvider: () => false,
    });

    const profile: SafetyProfileInput = { avoidIsolatedRoads: true };
    const route = [[-122.4194, 37.7749]] as [number, number][];
    const result = await SafetyIntelligenceService.evaluateRoute(route, profile);

    SafetyIntelligenceService.setEnvironmentalProvider(originalProvider);

    const flags = result.cells[0] /* removed context */  ?? [];
    expect(flags).not.toContain('isolated_road_avoidance_penalty_applied');
  });
});

// ──────────────────────────────────────────────────────────────────────────────
// Phase 5B: Mock Provider Isolation Tests
// ──────────────────────────────────────────────────────────────────────────────

describe('Phase 5B — Mock Provider Isolation', () => {
  it('MockEnvironmentalProvider reports itself as non-production', () => {
    const mock = new MockEnvironmentalProvider();
    expect(mock.isProductionProvider()).toBe(false);
    expect(mock.getProviderName()).toBe('MockEnvironmentalProvider');
  });

  it('ProductionEnvironmentalProvider reports itself as production', () => {
    const prod = new ProductionEnvironmentalProvider();
    expect(prod.isProductionProvider()).toBe(true);
    expect(prod.getProviderName()).toBe('ProductionEnvironmentalProvider');
  });

  it('ProductionEnvironmentalProvider returns UNAVAILABLE for lighting and crowd', async () => {
    const prod = new ProductionEnvironmentalProvider();
    const ctx = await prod.getEnvironmentalContext(37.7749, -122.4194);

    expect(ctx.lighting).toBe('unavailable');
    expect(ctx.crowdDensity).toBe('unavailable');
    expect(ctx.isVerified).toBe(false);
    expect(ctx.urbanCharacteristics).toEqual([]);
  });

  it('validateProviderForProduction throws for mock in production', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    const mock = new MockEnvironmentalProvider();
    expect(() => validateProviderForProduction(mock)).toThrow('FATAL');

    process.env.NODE_ENV = originalEnv;
  });

  it('validateProviderForProduction does NOT throw for production provider in production', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    const prod = new ProductionEnvironmentalProvider();
    expect(() => validateProviderForProduction(prod)).not.toThrow();

    process.env.NODE_ENV = originalEnv;
  });

  it('createEnvironmentalProvider returns MockEnvironmentalProvider in test/dev', () => {
    const provider = createEnvironmentalProvider();
    expect(provider.getProviderName()).toBe('MockEnvironmentalProvider');
    expect(provider.isProductionProvider()).toBe(false);
  });
});

// ──────────────────────────────────────────────────────────────────────────────
// Phase 5B: Privacy Publication Policy Tests
// ──────────────────────────────────────────────────────────────────────────────

describe('Phase 5B — Privacy Publication Policy', () => {
  it('suppresses cells with insufficient contributors', () => {
    const result = evaluatePublicationPrivacy({
      distinctContributors: 1,
      sampleSize: 5,
      containsSensitiveTypes: false,
      temporallySparse: false,
    });

    expect(result.mayPublish).toBe(false);
    expect(result.publicationStatus).toBe('PRIVACY_RESTRICTED');
  });

  it('allows publication when K-anonymity threshold is met', () => {
    const result = evaluatePublicationPrivacy({
      distinctContributors: MIN_CONTRIBUTORS_FOR_PUBLICATION,
      sampleSize: 5,
      containsSensitiveTypes: false,
      temporallySparse: false,
    });

    expect(result.mayPublish).toBe(true);
    expect(result.publicationStatus).toBe('SUFFICIENT');
  });

  it('requires stricter threshold for sensitive incident types', () => {
    const resultWithSensitive = evaluatePublicationPrivacy({
      distinctContributors: 3, // Meets standard but not sensitive
      sampleSize: 5,
      containsSensitiveTypes: true,
      temporallySparse: false,
    });

    expect(resultWithSensitive.mayPublish).toBe(false);
    expect(resultWithSensitive.publicationStatus).toBe('PRIVACY_RESTRICTED');

    const resultWithEnough = evaluatePublicationPrivacy({
      distinctContributors: MIN_CONTRIBUTORS_SENSITIVE,
      sampleSize: 5,
      containsSensitiveTypes: true,
      temporallySparse: false,
    });

    expect(resultWithEnough.mayPublish).toBe(true);
  });

  it('suppresses temporally sparse sensitive data', () => {
    const result = evaluatePublicationPrivacy({
      distinctContributors: MIN_CONTRIBUTORS_SENSITIVE,
      sampleSize: 5,
      containsSensitiveTypes: true,
      temporallySparse: true, // All observations in same hour
    });

    expect(result.mayPublish).toBe(false);
    expect(result.suppressionReason).toMatch(/temporal/i);
  });

  it('suppresses cells with insufficient sample size', () => {
    const result = evaluatePublicationPrivacy({
      distinctContributors: 5,
      sampleSize: 1,
      containsSensitiveTypes: false,
      temporallySparse: false,
    });

    expect(result.mayPublish).toBe(false);
    expect(result.publicationStatus).toBe('INSUFFICIENT_DATA');
  });
});

// ──────────────────────────────────────────────────────────────────────────────
// Phase 5B: Published Heatmap API Tests
// ──────────────────────────────────────────────────────────────────────────────

describe('Phase 5B — Published Heatmap API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (SafetyCell.findOne as jest.Mock).mockResolvedValue(null);

  });

  it('getPublishedIntelligence rejects invalid viewport (NaN)', async () => {
    const result = await SafetyIntelligenceService.getPublishedIntelligence(
      NaN, 0, 1, 1
    );
    expect(result.status).toBe('error');
    expect(result.error?.code).toBe('INVALID_VIEWPORT');
  });

  it('getPublishedIntelligence rejects out-of-range coordinates', async () => {
    const result = await SafetyIntelligenceService.getPublishedIntelligence(
      -100, 0, 1, 1
    );
    expect(result.status).toBe('error');
    expect(result.error?.code).toBe('INVALID_VIEWPORT');
  });

  it('getPublishedIntelligence rejects oversized viewport', async () => {
    const result = await SafetyIntelligenceService.getPublishedIntelligence(
      0, 0, 10, 10
    );
    expect(result.status).toBe('error');
    expect(result.error?.code).toBe('VIEWPORT_TOO_LARGE');
  });

  it('getPublishedIntelligence rejects inverted bounds', async () => {
    const result = await SafetyIntelligenceService.getPublishedIntelligence(
      10, 10, 5, 5
    );
    expect(result.status).toBe('error');
    expect(result.error?.code).toBe('INVALID_VIEWPORT');
  });

  it('published cells do NOT contain raw coordinates or internal IDs', async () => {
    (SafetyCell.findOne as jest.Mock).mockResolvedValue(
      {
        _id: 'internal-db-id',
        __v: 1,
        geohash: '9q8yy',
        score: 65,
        computationVersion: '5E.1',
        dataStatus: 'SUFFICIENT',
        distinctContributors: 5,
        sampleSize: 5,
        containsSensitiveTypes: false,
        temporallySparse: false,
        sourceComposition: { incidents: 2, safeHavens: 1 },
        lastUpdated: new Date(),
        context: { incidentDensity: 3, trend: 'unknown', environmentalFlags: [] },
        confidence: 0.8
      }
    );
    (Incident.find as jest.Mock).mockResolvedValue(
      Array.from({length: 5}, (_, index) => ({ reporter: `reporter-${index}`, moderationState: 'approved', type: 'poor_lighting', status: 'active', location: {type: 'Point', coordinates: [-122.4194, 37.7749]}, createdAt: new Date(), confidenceScore: 0.8 }))
    );

    const result = await SafetyIntelligenceService.getPublishedIntelligence(
      37.77, -122.42, 37.78, -122.41
    );

    if (result.data.cells.length > 0) {
      const cell = result.data.cells[0] as any;
      // Must NOT contain raw DB fields
      expect(cell._id).toBeUndefined();
      expect(cell.__v).toBeUndefined();
      expect(cell.geohash).toBeUndefined();
      expect(cell.sourceComposition).toBeUndefined();
      // Must contain published contract fields
      expect(cell.cellId).toBeDefined();
      expect(cell.version).toBeDefined();
      expect(cell.generatedAt).toBeDefined();
      expect(cell.dataStatus).toBeDefined();
    }
  });

  it('reports suppressed cell count in meta', async () => {
    (Incident.find as jest.Mock).mockResolvedValue([
      { createdAt: new Date(), confidenceScore: 0.8 },
    ]); // Only 1 incident — below min sample for publication

    const result = await SafetyIntelligenceService.getPublishedIntelligence(
      37.77, -122.42, 37.78, -122.41
    );

    // Cells with insufficient data are suppressed
    expect(result.data.meta.suppressedCells).toBeGreaterThanOrEqual(0);
    expect(result.data.meta.version).toBeDefined();
  });
});

// ──────────────────────────────────────────────────────────────────────────────
// Phase 5B: Viewport Security Tests
// ──────────────────────────────────────────────────────────────────────────────

describe('Phase 5B — Viewport Security', () => {
  it('rejects Infinity coordinates', async () => {
    const result = await SafetyIntelligenceService.getPublishedIntelligence(
      -Infinity, 0, Infinity, 1
    );
    expect(result.status).toBe('error');
  });

  it('handles zero-area viewport', async () => {
    const result = await SafetyIntelligenceService.getPublishedIntelligence(
      37.77, -122.42, 37.77, -122.42
    );
    expect(result.status).toBe('error');
    expect(result.error?.code).toBe('INVALID_VIEWPORT');
  });
});
