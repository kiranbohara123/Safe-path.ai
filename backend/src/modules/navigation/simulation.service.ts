import { createHash } from 'crypto';
import { ProviderRegistry } from '../../providers/mapping/provider-registry';
import { SimulationRateLimitProvider } from '../../providers/mapping/simulation-rate-limit.provider';
import { SimulationCacheProvider } from '../../providers/mapping/simulation-cache.provider';
import { RuleBasedSafetyPredictor } from '../safety/safety.engine';
import { SimulateRequestType } from './simulate.schema';
import { SimulationResponse, ScenarioStatus, SimulationRouteResult, SimulationDifference, RoadLevelDiff } from './simulation.types';
import { IJourneyContextV2, IPredictiveContextItem, ISegmentAnalysisResult, IRouteSegmentContext } from '../safety/safety.interfaces';

export class SimulationService {
  private rateLimiter = new SimulationRateLimitProvider();
  private cacheProvider = new SimulationCacheProvider();
  private safetyPredictor = new RuleBasedSafetyPredictor();
  private providerRegistry = ProviderRegistry.getInstance();

  private generateFingerprint(req: SimulateRequestType): string {
    const data = JSON.stringify({
      s: [req.sourceLat, req.sourceLng],
      d: [req.destLat, req.destLng],
      sc: req.scenario
    });
    return createHash('sha256').update(data).digest('hex');
  }

  private generateSimulationId(): string {
    return `sim_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  private calculateRouteDiff(baseline: SimulationRouteResult | null, scenario: SimulationRouteResult | null): RoadLevelDiff | null {
    if (!baseline || !scenario) return null;

    let sharedCount = 0;
    const baselineOnly: ISegmentAnalysisResult[] = [];
    const scenarioOnly: ISegmentAnalysisResult[] = [];

    // Simple overlap logic based on coordinates
    // We treat segments as shared if start and end coordinates match closely.
    for (const bSeg of baseline.segments) {
      const bStart = bSeg.coordinates[0];
      const bEnd = bSeg.coordinates[bSeg.coordinates.length - 1];
      
      const match = scenario.segments.find(sSeg => {
        const sStart = sSeg.coordinates[0];
        const sEnd = sSeg.coordinates[sSeg.coordinates.length - 1];
        
        const startLatDiff = Math.abs(bStart[0] - sStart[0]);
        const startLngDiff = Math.abs(bStart[1] - sStart[1]);
        const endLatDiff = Math.abs(bEnd[0] - sEnd[0]);
        const endLngDiff = Math.abs(bEnd[1] - sEnd[1]);
        
        return startLatDiff < 0.0005 && startLngDiff < 0.0005 && endLatDiff < 0.0005 && endLngDiff < 0.0005;
      });
      if (match) sharedCount++;
      else baselineOnly.push(bSeg);
    }

    for (const sSeg of scenario.segments) {
      const sStart = sSeg.coordinates[0];
      const sEnd = sSeg.coordinates[sSeg.coordinates.length - 1];
      
      const match = baseline.segments.find(bSeg => {
        const bStart = bSeg.coordinates[0];
        const bEnd = bSeg.coordinates[bSeg.coordinates.length - 1];
        
        const startLatDiff = Math.abs(bStart[0] - sStart[0]);
        const startLngDiff = Math.abs(bStart[1] - sStart[1]);
        const endLatDiff = Math.abs(bEnd[0] - sEnd[0]);
        const endLngDiff = Math.abs(bEnd[1] - sEnd[1]);
        
        return startLatDiff < 0.0005 && startLngDiff < 0.0005 && endLatDiff < 0.0005 && endLngDiff < 0.0005;
      });
      if (!match) scenarioOnly.push(sSeg);
    }

    let divergenceDistanceMeters: number | null = null;
    let reconnectionDistanceMeters: number | null = null;
    
    // Simplistic calculation for divergence/reconnection
    if (baselineOnly.length > 0 && scenarioOnly.length > 0) {
      divergenceDistanceMeters = baselineOnly[0].startDistanceMeters;
      reconnectionDistanceMeters = baselineOnly[baselineOnly.length - 1].endDistanceMeters;
    }

    return {
      sharedSegments: sharedCount,
      divergenceDistanceMeters,
      baselineOnlySegments: baselineOnly,
      scenarioOnlySegments: scenarioOnly,
      reconnectionDistanceMeters
    };
  }

  private generateDifferences(baseline: SimulationRouteResult | null, scenario: SimulationRouteResult | null): SimulationDifference[] {
    if (!baseline || !scenario) return [];

    const diffs: SimulationDifference[] = [];
    
    // Duration
    diffs.push({
      field: 'duration',
      baselineValue: baseline.durationSeconds,
      scenarioValue: scenario.durationSeconds,
      delta: scenario.durationSeconds - baseline.durationSeconds,
      explanation: 'Difference in travel time due to route selection.'
    });

    // Distance
    diffs.push({
      field: 'distance',
      baselineValue: baseline.distanceMeters,
      scenarioValue: scenario.distanceMeters,
      delta: scenario.distanceMeters - baseline.distanceMeters,
      explanation: 'Difference in physical travel distance.'
    });

    // Safety Score
    diffs.push({
      field: 'safetyScore',
      baselineValue: baseline.safety.score,
      scenarioValue: scenario.safety.score,
      delta: (scenario.safety.score !== null && baseline.safety.score !== null) ? scenario.safety.score - baseline.safety.score : null,
      explanation: 'Change in overall route safety rating.'
    });

    const bState = baseline.journeyContext?.currentRoad?.nightSafetyContext?.temporalState;
    const sState = scenario.journeyContext?.currentRoad?.nightSafetyContext?.temporalState;
    if (bState && sState && bState !== sState) {
      diffs.push({
        field: 'temporalState',
        baselineValue: bState,
        scenarioValue: sState,
        delta: null,
        explanation: 'Difference in expected temporal safety context.'
      });
    }

    return diffs;
  }

  private extractPredictiveContext(segments: ISegmentAnalysisResult[]): IPredictiveContextItem[] {
    const context: IPredictiveContextItem[] = [];
    
    // Look for major drops in safety score
    for (let i = 1; i < segments.length; i++) {
      const prev = segments[i - 1];
      const curr = segments[i];

      if (prev.safetyScore !== null && curr.safetyScore !== null) {
        if (prev.safetyScore - curr.safetyScore > 15) {
          context.push({
            id: `ctx_drop_${i}`,
            type: 'safety_decrease',
            priority: 'high',
            distanceAheadMeters: curr.startDistanceMeters,
            expectedArrivalTime: curr.expectedArrivalTime ? curr.expectedArrivalTime.toISOString() : null,
            estimatedArrival: curr.estimatedArrival || false,
            safetyScore: curr.safetyScore,
            safetyConfidence: curr.confidenceScore,
            dataCoverage: 1.0,
            dataStatus: curr.dataStatus,
            contributingFactors: curr.factors.map(f => f.name),
            explanation: `Noticeable drop in safety score expected ahead at ${Math.round(curr.startDistanceMeters)}m.`,
            limitations: [],
            generatedAt: new Date().toISOString(),
            intelligenceVersion: '1.0'
          });
        }
      }
    }
    return context;
  }

  private buildSegmentContext(seg: ISegmentAnalysisResult): IRouteSegmentContext {
    return {
      safetyScore: seg.safetyScore,
      riskLevel: seg.riskLevel,
      confidenceScore: seg.confidenceScore,
      dataStatus: seg.dataStatus,
      factors: seg.factors,
      distanceMeters: seg.distanceMeters,
      expectedArrivalTime: seg.expectedArrivalTime ? seg.expectedArrivalTime.toISOString() : null,
      estimatedArrival: seg.estimatedArrival,
      nightSafetyContext: seg.nightSafetyContext
    };
  }

  private async generateRouteResult(origin: [number, number], dest: [number, number], mode: string, departureTime?: Date): Promise<SimulationRouteResult> {
    const providerObj = this.providerRegistry.resolve(mode);
    if (providerObj === 'EXTERNAL_CONFIG_REQUIRED' || providerObj === 'UNSUPPORTED_TRAVEL_MODE') {
      throw new Error(providerObj);
    }

    const providerResult = await providerObj.getRoute(origin, dest, { profile: mode as any });
    
    if (providerResult.routes.length === 0) {
      throw new Error('NO_ROUTE');
    }

    const route = providerResult.routes[0];
    const coords = route.geometry.coordinates.map(c => [c[1], c[0]] as [number, number]); // convert to lat/lng

    const analysis = await this.safetyPredictor.analyzeRoute(coords, {
      timeOfDay: departureTime || new Date(),
      modeOfTransport: mode as any,
      totalDurationSeconds: route.duration
    });

    const predictiveContext = this.extractPredictiveContext(analysis.segments);

    let currentRoad: IRouteSegmentContext | null = null;
    let upcomingRoad: IRouteSegmentContext | null = null;
    let remainingRoute: IRouteSegmentContext | null = null;

    if (analysis.segments.length > 0) {
      currentRoad = this.buildSegmentContext(analysis.segments[0]);
    }
    if (analysis.segments.length > 1) {
      upcomingRoad = this.buildSegmentContext(analysis.segments[1]);
    }

    remainingRoute = {
      safetyScore: analysis.safetyScore,
      riskLevel: analysis.riskLevel,
      confidenceScore: analysis.confidenceScore,
      dataStatus: analysis.dataStatus,
      factors: analysis.segments.length > 0 ? analysis.segments[0].factors : [],
      distanceMeters: route.distance
    };

    const journeyContext: IJourneyContextV2 = {
      currentRoad,
      upcomingRoad,
      remainingRoute,
      predictiveContext,
      safetyDataCoverage: analysis.safetyDataCoverage,
      explainableAnalysis: analysis.explainableAnalysis
    };

    return {
      routeId: `route_${Date.now()}`,
      durationSeconds: route.duration,
      distanceMeters: route.distance,
      safety: {
        score: analysis.safetyScore,
        confidence: analysis.confidenceScore,
        coverage: analysis.safetyDataCoverage,
        dataStatus: analysis.dataStatus
      },
      segments: analysis.segments,
      journeyContext,
      warnings: route.warnings,
      providerName: providerResult.providerName,
      providerVersion: providerResult.providerVersion
    };
  }

  async simulate(req: SimulateRequestType, ipAddress: string): Promise<SimulationResponse> {
    const rateLimit = await this.rateLimiter.increment(ipAddress);
    if (!rateLimit.allowed) {
      throw new Error('RATE_LIMIT_EXCEEDED');
    }

    const fingerprint = this.generateFingerprint(req);
    const cacheKey = `sim_${fingerprint}`;
    
    const cached = await this.cacheProvider.get<SimulationResponse>(cacheKey);
    if (cached.hit && !cached.stale) {
      return cached.data!;
    }

    const simulationId = this.generateSimulationId();
    let status: ScenarioStatus = 'OK';
    let statusExplanation: string | undefined;

    let baselineResult: SimulationRouteResult | null = null;
    let scenarioResult: SimulationRouteResult | null = null;

    try {
      // Baseline calculation (standard profile, default travel mode)
      const defaultMode = 'walking';
      baselineResult = await this.generateRouteResult(
        [req.sourceLng, req.sourceLat], // Providers usually expect [lng, lat]
        [req.destLng, req.destLat],
        defaultMode,
        new Date()
      );

      // Scenario calculation
      const scenarioMode = req.scenario.travelMode || defaultMode;
      const departureTime = req.scenario.departureTime ? new Date(req.scenario.departureTime) : new Date();
      
      const sDestLng = req.scenario.destLng || req.destLng;
      const sDestLat = req.scenario.destLat || req.destLat;

      scenarioResult = await this.generateRouteResult(
        [req.sourceLng, req.sourceLat],
        [sDestLng, sDestLat],
        scenarioMode,
        departureTime
      );

    } catch (err: any) {
      if (err.message === 'EXTERNAL_CONFIG_REQUIRED' || err.message === 'UNSUPPORTED_TRAVEL_MODE' || err.message === 'NO_ROUTE') {
        status = err.message as ScenarioStatus;
      } else {
        status = 'PROVIDER_ERROR';
        statusExplanation = err.message;
      }
    }

    const differences = this.generateDifferences(baselineResult, scenarioResult);
    const roadLevelDiff = this.calculateRouteDiff(baselineResult, scenarioResult);

    const explanations: string[] = [];
    if (scenarioResult?.safety?.score != null && baselineResult?.safety?.score != null) {
      if (scenarioResult!.safety.score > baselineResult!.safety.score) {
         explanations.push('The scenario route shows an overall higher safety score.');
      } else if (scenarioResult!.safety.score < baselineResult!.safety.score) {
         explanations.push('The scenario route shows a reduced safety score compared to baseline.');
      } else {
         explanations.push('The scenario and baseline have equivalent safety scores.');
      }
    }

    // Add temporal explanation
    const bState = baselineResult?.journeyContext?.currentRoad?.nightSafetyContext?.temporalState;
    const sState = scenarioResult?.journeyContext?.currentRoad?.nightSafetyContext?.temporalState;
    if (bState && sState && bState !== sState) {
      explanations.push(`The scenario evaluates context during ${sState} instead of ${bState}.`);
    }

    const limitations: string[] = [];
    if (scenarioResult?.safety.dataStatus === 'UNAVAILABLE') {
      limitations.push('Safety analysis is limited due to unavailable localized data.');
    }

    const response: SimulationResponse = {
      scenarioStatus: status,
      statusExplanation,
      baseline: baselineResult,
      scenario: scenarioResult,
      differences,
      roadLevelDiff,
      explanations,
      limitations,
      simulationId,
      fingerprint,
      generatedAt: new Date().toISOString()
    };

    if (status === 'OK') {
      await this.cacheProvider.set(cacheKey, response);
    }

    return response;
  }

  async applySimulation(simulationId: string, fingerprint: string, baselineRouteId: string, userId?: string): Promise<any> {
    const cacheKey = `sim_${fingerprint}`;
    const cached = await this.cacheProvider.get<SimulationResponse>(cacheKey);
    
    if (!cached.hit || cached.data?.simulationId !== simulationId) {
      throw new Error('NOT_FOUND');
    }

    if (cached.stale) {
      throw new Error('STALE_SIMULATION');
    }

    // TRUE STALE SIMULATION REJECTION
    // The active route (baselineRouteId) MUST match the baseline route the simulation was built against
    if (cached.data.baseline?.routeId !== baselineRouteId) {
      throw new Error('STALE_SIMULATION');
    }

    return {
      status: 'APPLIED',
      journeyContext: cached.data.scenario?.journeyContext || null,
      routeId: cached.data.scenario?.routeId || null
    };
  }

  async calculateProgress(params: { segments: ISegmentAnalysisResult[], segmentIndex: number }): Promise<any> {
    const { segments, segmentIndex } = params;

    if (!segments || segments.length === 0) {
      throw new Error('Invalid route segments');
    }

    if (segmentIndex >= segments.length) {
      // Arrived
      return {
        current: null,
        upcoming: null,
        remaining: {
          distanceMeters: 0,
          safetyScore: null,
          confidence: null,
          coverage: 1.0
        },
        routeProgress: {
          segmentIndex: segments.length,
          progressFraction: 1.0
        }
      };
    }

    const currentSeg = segments[segmentIndex];
    const upcomingSeg = segmentIndex + 1 < segments.length ? segments[segmentIndex + 1] : null;
    
    let remainingDist = 0;
    const factors = new Set<string>();
    let totalScore = 0;
    let scoreWeight = 0;
    let minConfidence = 100;

    for (let i = segmentIndex; i < segments.length; i++) {
      remainingDist += segments[i].distanceMeters;
      if (segments[i].safetyScore !== null) {
        totalScore += segments[i].safetyScore! * segments[i].distanceMeters;
        scoreWeight += segments[i].distanceMeters;
      }
      if (segments[i].confidenceScore !== null) {
        minConfidence = Math.min(minConfidence, segments[i].confidenceScore!);
      }
      segments[i].factors.forEach(f => factors.add(f.name));
    }

    return {
      current: this.buildSegmentContext(currentSeg),
      upcoming: upcomingSeg ? this.buildSegmentContext(upcomingSeg) : null,
      remaining: {
        distanceMeters: remainingDist,
        safetyScore: scoreWeight > 0 ? Math.round(totalScore / scoreWeight) : null,
        confidence: minConfidence === 100 ? null : minConfidence,
        coverage: scoreWeight > 0 ? 1.0 : 0.0,
        factors: Array.from(factors)
      },
      routeProgress: {
        segmentIndex,
        progressFraction: segmentIndex / segments.length
      }
    };
  }
}
