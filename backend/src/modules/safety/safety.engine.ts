import { 
  ISafetyPredictor, 
  ISafetyAnalysisResult, 
  SafetyAnalysisOptions, 
  ISafetyFactor,
  IRouteSafetyAnalysisResult,
  ISegmentAnalysisResult,
  DataStatus
} from './safety.interfaces';
import { SafePlace, SafePlaceType } from '../safe-places/safe-place.model';
import { SosEvent } from '../sos/sos.model';
import { SafetyProfile, ISafetyProfile } from '../safety-profile/safety-profile.model';
import { NightSafetyService } from './night-safety.service';
import { getTemporalState, TemporalState } from './solar.utils';
import { createEnvironmentalProvider } from '../safety-intelligence/providers/environmental-context.provider';
import mongoose from 'mongoose';
import { env } from '../../config/env';
import { analyzePublicCorridorEvidence } from './public-corridor-evidence';

export class RuleBasedSafetyPredictor implements ISafetyPredictor {
  // Weights (must sum to 1.0 ideally)
  private readonly WEIGHT_POLICE = 0.40;
  private readonly WEIGHT_HOSPITAL = 0.30;
  private readonly WEIGHT_HISTORICAL_SOS = 0.30; // negative impact if many

  // Search radius in meters
  private readonly SEARCH_RADIUS_METERS = 3000; 
  private nightSafetyService = new NightSafetyService();

  async analyzeLocation(
    latitude: number, 
    longitude: number, 
    options?: SafetyAnalysisOptions
  ): Promise<ISafetyAnalysisResult> {
    
    // Production public source snapshots apply only to the two supported preset corridors.
    if (env.NODE_ENV === 'production') {
      const evidence = analyzePublicCorridorEvidence(latitude, longitude, options?.timeOfDay || new Date());
      if (evidence) return evidence;
    }
    const radiusInRadians = this.SEARCH_RADIUS_METERS / 6378100;

    let policeCount = 0;
    let hospitalCount = 0;
    let recentSosCount = 0;
    
    const isDbConnected = mongoose.connection.readyState === 1;

    // 1. Proximity to Police Stations
    if (isDbConnected) {
      policeCount = await SafePlace.countVerified({
        type: SafePlaceType.POLICE,
        location: {
          $geoWithin: {
            $centerSphere: [[longitude, latitude], radiusInRadians]
          }
        }
      });
    }

    // 2. Proximity to Hospitals
    if (isDbConnected) {
      hospitalCount = await SafePlace.countVerified({
        type: SafePlaceType.HOSPITAL,
        location: {
          $geoWithin: {
            $centerSphere: [[longitude, latitude], radiusInRadians]
          }
        }
      });
    }

    // 4. Historical SOS Events
    if (isDbConnected) {
      recentSosCount = await SosEvent.countDocuments({
        location: {
          $geoWithin: {
            $centerSphere: [[longitude, latitude], radiusInRadians]
          }
        }
      });
    }

    // Determine Data Status
    // If we have absolutely no places and no SOS events within 3km, we consider it UNAVAILABLE.
    // In a real system, this would be based on tile coverage map.
    let dataStatus: DataStatus = 'SUFFICIENT_DATA';
    const dataDensity = policeCount + hospitalCount + recentSosCount;
    if (dataDensity === 0) {
      dataStatus = 'UNAVAILABLE';
    } else if (dataDensity < 2) {
      dataStatus = 'LIMITED_DATA';
    }

    const policeScore = dataStatus === 'UNAVAILABLE' ? null : Math.min(policeCount * 25, 100);
    const policeFactor: ISafetyFactor = {
      name: 'Nearby Police Stations',
      weight: this.WEIGHT_POLICE,
      score: policeScore,
      contribution: policeScore !== null ? policeScore * this.WEIGHT_POLICE : 0,
      description: dataStatus === 'UNAVAILABLE' 
        ? 'Police station data unavailable.'
        : policeCount > 0 
          ? `${policeCount} police station(s) found within ${this.SEARCH_RADIUS_METERS / 1000}km.` 
          : 'No police stations found nearby.'
    };

    const hospitalScore = dataStatus === 'UNAVAILABLE' ? null : Math.min(hospitalCount * 25, 100);
    const hospitalFactor: ISafetyFactor = {
      name: 'Nearby Hospitals',
      weight: this.WEIGHT_HOSPITAL,
      score: hospitalScore,
      contribution: hospitalScore !== null ? hospitalScore * this.WEIGHT_HOSPITAL : 0,
      description: dataStatus === 'UNAVAILABLE'
        ? 'Hospital data unavailable.'
        : hospitalCount > 0 
          ? `${hospitalCount} hospital(s) found within ${this.SEARCH_RADIUS_METERS / 1000}km.` 
          : 'No hospitals found nearby.'
    };

    // (Legacy time-of-day removed to prevent double counting)


    const sosScore = dataStatus === 'UNAVAILABLE' ? null : Math.max(100 - (recentSosCount * 20), 0);
    const sosFactor: ISafetyFactor = {
      name: 'Historical Safety Events',
      weight: this.WEIGHT_HISTORICAL_SOS,
      score: sosScore,
      contribution: sosScore !== null ? sosScore * this.WEIGHT_HISTORICAL_SOS : 0,
      description: dataStatus === 'UNAVAILABLE'
        ? 'Safety events data unavailable.'
        : recentSosCount === 0 
          ? 'No recent distress signals reported nearby.' 
          : `${recentSosCount} recent distress signal(s) reported in this area.`
    };

    // Combine Factors
    const factors = [policeFactor, hospitalFactor, sosFactor];
    let spatialScore: number | null = null;
    let totalScore: number | null = null;
    let confidenceScore: number | null = null;
    
    if (dataStatus !== 'UNAVAILABLE') {
      spatialScore = Math.round(
        (policeFactor.contribution + hospitalFactor.contribution + sosFactor.contribution) / 
        (this.WEIGHT_POLICE + this.WEIGHT_HOSPITAL + this.WEIGHT_HISTORICAL_SOS)
      );
      totalScore = spatialScore;
      confidenceScore = Math.min(50 + (dataDensity * 10), 95);
    }

    let nightSafetyContext;
    if (totalScore !== null && options?.nightSafetyEnabled) {
      let profile: ISafetyProfile | null = null;
      if (options.userId && isDbConnected) {
        profile = await SafetyProfile.findOne({ userId: options.userId });
      }

      // Fetch real environmental status from provider
      const envProvider = createEnvironmentalProvider();
      const envContext = await envProvider.getEnvironmentalContext(latitude, longitude);

      const actualLighting = envContext.lighting === 'unknown' ? 'unavailable' : envContext.lighting;
      const actualIsolated = envContext.urbanCharacteristics?.includes('isolated') || 
                             envContext.urbanCharacteristics?.includes('isolated_road') || false;

      nightSafetyContext = this.nightSafetyService.generateContext(
        latitude,
        longitude,
        (options.timeOfDay || new Date()).getTime(),
        options.nightSafetyEnabled,
        actualLighting as any,
        actualIsolated,
        'unknown',
        [],
        profile
      );

      if (nightSafetyContext.temporalState === 'NIGHT' || nightSafetyContext.temporalState === 'TRANSITION') {
        // Enforce the mathematical invariant: minimum factor is 35 (max penalty 65)
        nightSafetyContext.factor.score = Math.max(35, Math.min(100, nightSafetyContext.factor.score));
        
        totalScore = Math.round(spatialScore! * 0.8 + nightSafetyContext.factor.score * 0.2);
        
        // Rescale existing spatial factors to reflect their new effective weights
        for (const factor of factors) {
          factor.weight = factor.weight * 0.8;
          factor.contribution = factor.contribution * 0.8;
        }

        factors.push({
          name: 'Night Safety',
          weight: 0.20,
          score: nightSafetyContext.factor.score,
          contribution: nightSafetyContext.factor.score * 0.20,
          description: `Temporal safety context applied (score: ${nightSafetyContext.factor.score})`
        });
      }
    }

    // Determine Risk Level
    let riskLevel: 'low' | 'medium' | 'high' | 'unknown' = 'unknown';
    if (totalScore !== null) {
      if (totalScore < 50) riskLevel = 'high';
      else if (totalScore < 75) riskLevel = 'medium';
      else riskLevel = 'low';
    }

    const explainableAnalysis = factors.map(f => f.description);
    if (dataStatus === 'UNAVAILABLE') {
      explainableAnalysis.push('OVERALL: Safety data unavailable for this area.');
    } else if (riskLevel === 'high') {
      explainableAnalysis.push('OVERALL: Lower Safety Signal. Consider alternatives.');
    } else if (riskLevel === 'medium') {
      explainableAnalysis.push('OVERALL: Moderate Safety Signal.');
    } else {
      explainableAnalysis.push('OVERALL: Higher Safety Signal.');
    }

    return {
      safetyScore: totalScore,
      riskLevel,
      confidenceScore: confidenceScore !== null ? Math.round(confidenceScore) : null,
      dataStatus,
      explainableAnalysis,
      factors,
      timestamp: new Date(),
      nightSafetyContext
    };
  }

  private getDistanceMeters(p1: [number, number], p2: [number, number]): number {
    const R = 6371e3; // metres
    const φ1 = p1[0] * Math.PI/180; // lat
    const φ2 = p2[0] * Math.PI/180;
    const Δφ = (p2[0]-p1[0]) * Math.PI/180;
    const Δλ = (p2[1]-p1[1]) * Math.PI/180; // lng

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c;
  }

  /**
   * Helper to find a point along a coordinate array at a given distance fraction (0.0 to 1.0)
   */
  private interpolateCoordinate(coords: [number, number][], fraction: number): [number, number] {
    if (coords.length === 0) return [0, 0];
    if (coords.length === 1) return coords[0];
    if (fraction <= 0) return coords[0];
    if (fraction >= 1) return coords[coords.length - 1];

    let totalDist = 0;
    const segmentDistances: number[] = [];
    for (let i = 1; i < coords.length; i++) {
      const d = this.getDistanceMeters(coords[i-1], coords[i]);
      totalDist += d;
      segmentDistances.push(d);
    }

    if (totalDist === 0) return coords[0];

    const targetDist = totalDist * fraction;
    let accumulatedDist = 0;

    for (let i = 0; i < segmentDistances.length; i++) {
      const segDist = segmentDistances[i];
      if (accumulatedDist + segDist >= targetDist) {
        // Interpolate along this segment
        const remain = targetDist - accumulatedDist;
        const ratio = segDist > 0 ? remain / segDist : 0;
        const p1 = coords[i];
        const p2 = coords[i+1];
        const lat = p1[0] + (p2[0] - p1[0]) * ratio;
        const lng = p1[1] + (p2[1] - p1[1]) * ratio;
        return [lat, lng];
      }
      accumulatedDist += segDist;
    }
    
    return coords[coords.length - 1];
  }

  /**
   * Deterministic numerical search (bisection) to find the exact temporal boundary
   * within a given route segment where the temporal state changes.
   */
  private findTemporalBoundary(
    coords: [number, number][],
    startTimeMs: number,
    endTimeMs: number,
    startState: TemporalState,
    endState: TemporalState
  ): { fraction: number; timeMs: number; coords: [number, number]; nextState: TemporalState; direction: 'ENTERING_NIGHT' | 'LEAVING_NIGHT' | 'NONE' | 'UNKNOWN' } | null {
    if (startState === endState || coords.length < 2 || startTimeMs === endTimeMs) {
      return null;
    }

    let low = 0.0;
    let high = 1.0;
    // 10 iterations = 1/1024 precision (e.g., ~0.5m on a 500m segment)
    const MAX_ITERATIONS = 10; 
    
    let bestFraction = 1.0;
    let bestTime = endTimeMs;
    let bestCoords = coords[coords.length - 1];
    
    for (let i = 0; i < MAX_ITERATIONS; i++) {
      const mid = (low + high) / 2;
      const midTime = startTimeMs + (endTimeMs - startTimeMs) * mid;
      const midCoords = this.interpolateCoordinate(coords, mid);
      const midState = getTemporalState(midCoords[0], midCoords[1], midTime);

      if (midState === startState) {
        low = mid;
      } else {
        high = mid;
        bestFraction = mid;
        bestTime = midTime;
        bestCoords = midCoords;
      }
    }

    const convergedState = getTemporalState(bestCoords[0], bestCoords[1], bestTime);
    const nextState = convergedState === startState ? endState : convergedState;
    
    let direction: 'ENTERING_NIGHT' | 'LEAVING_NIGHT' | 'NONE' | 'UNKNOWN' = 'NONE';
    if (startState === 'DAY' && (nextState === 'TRANSITION' || nextState === 'NIGHT')) {
      direction = 'ENTERING_NIGHT';
    } else if ((startState === 'NIGHT' || startState === 'TRANSITION') && nextState === 'DAY') {
      direction = 'LEAVING_NIGHT';
    } else if (startState === 'TRANSITION' && nextState === 'NIGHT') {
      direction = 'ENTERING_NIGHT';
    } else if (startState === 'NIGHT' && nextState === 'TRANSITION') {
      direction = 'LEAVING_NIGHT';
    }

    return {
      fraction: bestFraction,
      timeMs: bestTime,
      coords: bestCoords,
      nextState,
      direction
    };
  }

  async analyzeRoute(
    routeCoordinates: [number, number][], 
    options?: SafetyAnalysisOptions
  ): Promise<IRouteSafetyAnalysisResult> {
    if (!routeCoordinates || routeCoordinates.length === 0) {
      throw new Error("Route coordinates cannot be empty");
    }

    // Divide route into segments of roughly 500m or 5 segments max for performance
    const targetSegmentLengthMeters = 500;
    const segments: ISegmentAnalysisResult[] = [];
    
    let currentSegmentCoords: [number, number][] = [routeCoordinates[0]];
    let currentSegmentDistance = 0;
    let startIdx = 0;
    
    // Calculate total distance for proportional time allocation
    let totalRouteDistance = 0;
    for (let i = 1; i < routeCoordinates.length; i++) {
      totalRouteDistance += this.getDistanceMeters(routeCoordinates[i-1], routeCoordinates[i]);
    }

    const startTime = options?.timeOfDay ? new Date(options.timeOfDay) : new Date();
    let accumulatedTimeMs = 0;
    let runningDist = 0;

    for (let i = 1; i < routeCoordinates.length; i++) {
      const dist = this.getDistanceMeters(routeCoordinates[i-1], routeCoordinates[i]);
      currentSegmentDistance += dist;
      runningDist += dist;
      currentSegmentCoords.push(routeCoordinates[i]);

      if (currentSegmentDistance >= targetSegmentLengthMeters || i === routeCoordinates.length - 1) {
        // Find true geometric midpoint of the segment by interpolating distance
        const midPoint = this.interpolateCoordinate(currentSegmentCoords, 0.5);
        
        let segmentDurationMs = 0;
        const estimatedArrival = true; // Proportional distance calculation

        if (options?.totalDurationSeconds && totalRouteDistance > 0) {
          segmentDurationMs = (currentSegmentDistance / totalRouteDistance) * options.totalDurationSeconds * 1000;
        }

        accumulatedTimeMs += segmentDurationMs;
        const expectedArrivalTime = new Date(startTime.getTime() + accumulatedTimeMs);
        const midPointTime = new Date(expectedArrivalTime.getTime() - (segmentDurationMs / 2));

        // Get states at segment boundaries to check for a temporal boundary
        const startPointTime = new Date(expectedArrivalTime.getTime() - segmentDurationMs);
        const segmentStartState = getTemporalState(currentSegmentCoords[0][0], currentSegmentCoords[0][1], startPointTime.getTime());
        const segmentEndState = getTemporalState(
          currentSegmentCoords[currentSegmentCoords.length - 1][0], 
          currentSegmentCoords[currentSegmentCoords.length - 1][1], 
          expectedArrivalTime.getTime()
        );

        let segmentBoundaryInfo = null;
        if (segmentStartState !== segmentEndState) {
          // A boundary exists! Let's find it with numerical bisection.
          segmentBoundaryInfo = this.findTemporalBoundary(
            currentSegmentCoords,
            startPointTime.getTime(),
            expectedArrivalTime.getTime(),
            segmentStartState,
            segmentEndState
          );
        }

        // analyzeLocation takes lat, lng (we evaluate at midpoint for general spatial factors)
        const locAnalysis = await this.analyzeLocation(midPoint[0], midPoint[1], { ...options, timeOfDay: midPointTime });

        // If a boundary was found, we inject the transition ETA into the segment's nightSafetyContext
        if (segmentBoundaryInfo && locAnalysis.nightSafetyContext) {
          const boundaryDist = segmentBoundaryInfo.fraction * currentSegmentDistance;
          locAnalysis.nightSafetyContext.transitionInfo = {
            nextTransition: segmentBoundaryInfo.nextState,
            estimatedTimeUntilTransitionMs: Math.max(0, segmentBoundaryInfo.timeMs - startTime.getTime()),
            distanceMeters: Math.round(boundaryDist + (runningDist - currentSegmentDistance))
          };
          locAnalysis.nightSafetyContext.transitionDirection = segmentBoundaryInfo.direction;
        }

        segments.push({
          startIndex: startIdx,
          endIndex: i,
          startDistanceMeters: runningDist - currentSegmentDistance,
          endDistanceMeters: runningDist,
          distanceMeters: currentSegmentDistance,
          safetyScore: locAnalysis.safetyScore,
          riskLevel: locAnalysis.riskLevel,
          confidenceScore: locAnalysis.confidenceScore,
          dataStatus: locAnalysis.dataStatus,
          explainableAnalysis: locAnalysis.explainableAnalysis,
          factors: locAnalysis.factors,
          coordinates: currentSegmentCoords,
          expectedArrivalTime: options?.totalDurationSeconds ? expectedArrivalTime : null,
          estimatedArrival: options?.totalDurationSeconds ? estimatedArrival : undefined,
          nightSafetyContext: locAnalysis.nightSafetyContext
        });

        // Start next segment
        if (i < routeCoordinates.length - 1) {
          startIdx = i;
          currentSegmentCoords = [routeCoordinates[i]];
          currentSegmentDistance = 0;
        }
      }
    }

    // Assign transitionDirection based on state changes across segments or within segment
    for (let j = 0; j < segments.length; j++) {
      const currentCtx = segments[j].nightSafetyContext;
      if (currentCtx && !currentCtx.transitionDirection) {
        let direction: 'ENTERING_NIGHT' | 'LEAVING_NIGHT' | 'NONE' | 'UNKNOWN' = 'NONE';
        let nextState: 'DAY' | 'TRANSITION' | 'NIGHT' | 'UNKNOWN' | null = null;
        
        if (currentCtx.transitionInfo && currentCtx.transitionInfo.nextTransition) {
          nextState = currentCtx.transitionInfo.nextTransition;
        } else if (j < segments.length - 1) {
          nextState = segments[j+1].nightSafetyContext?.temporalState || null;
        }

        if (nextState) {
          const curState = currentCtx.temporalState;
          if (curState === 'DAY' && (nextState === 'TRANSITION' || nextState === 'NIGHT')) {
            direction = 'ENTERING_NIGHT';
          } else if ((curState === 'NIGHT' || curState === 'TRANSITION') && nextState === 'DAY') {
            direction = 'LEAVING_NIGHT';
          } else if (curState === 'TRANSITION' && nextState === 'NIGHT') {
            direction = 'ENTERING_NIGHT';
          } else if (curState === 'NIGHT' && nextState === 'TRANSITION') {
            direction = 'LEAVING_NIGHT';
          }
        }
        currentCtx.transitionDirection = direction;
      }
    }

    // Aggregate route safety: Σ(segmentScore * segmentDistance) / Σ(segmentDistance)
    // Only aggregate over segments with valid data
    let sumScoreDist = 0;
    let sumValidDist = 0;
    let sumConfidenceDist = 0;

    for (const seg of segments) {
      if (seg.safetyScore !== null) {
        sumScoreDist += seg.safetyScore * seg.distanceMeters;
        sumValidDist += seg.distanceMeters;
        if (seg.confidenceScore !== null) {
          sumConfidenceDist += seg.confidenceScore * seg.distanceMeters;
        }
      }
    }

    let overallScore: number | null = null;
    let overallConfidence: number | null = null;
    
    if (sumValidDist > 0) {
      overallScore = Math.round(sumScoreDist / sumValidDist);
      overallConfidence = Math.round(sumConfidenceDist / sumValidDist);
    }

    const coverage = totalRouteDistance > 0 ? (sumValidDist / totalRouteDistance) : 0;
    let overallDataStatus: DataStatus = 'SUFFICIENT_DATA';
    const partialEvidence = segments.some(seg => seg.safetyScore !== null && seg.riskLevel === 'unknown');
    
    // Configurable threshold: if < 50% coverage, it's limited
    if (coverage === 0) {
      overallDataStatus = 'UNAVAILABLE';
    } else if (coverage < 0.5 || partialEvidence) {
      overallDataStatus = 'LIMITED_DATA';
    }

    let overallRisk: 'low' | 'medium' | 'high' | 'unknown' = 'unknown';
    if (overallScore !== null && !partialEvidence) {
      if (overallScore < 50) overallRisk = 'high';
      else if (overallScore < 75) overallRisk = 'medium';
      else overallRisk = 'low';
    }

    const summaryExplanations = [
      `Safety intelligence available for ${Math.round(coverage * 100)}% of this route.`
    ];

    if (overallScore !== null) {
      if (partialEvidence) {
        summaryExplanations.push(`Partial public-evidence index: ${overallScore}/100. Coverage measures route length with some evidence, not all factors. Confidence is a heuristic source-completeness indicator; this is not a calibrated prediction of crime or personal safety.`);
        summaryExplanations.push('Mapped facilities, reported complaints, physical infrastructure tags, and listed transport access are partial evidence. Reported maintenance, pedestrian samples, transit activity, and accessibility context are shown where available; unverified operation, actual crowd conditions and CCTV are not scored.');
      } else {
        summaryExplanations.push(`Estimated safety signal across the route (${overallScore}).`);
      }
    }

    return {
      safetyScore: overallScore,
      riskLevel: overallRisk,
      confidenceScore: overallConfidence,
      safetyDataCoverage: coverage,
      dataStatus: overallDataStatus,
      explainableAnalysis: summaryExplanations,
      segments: segments,
      timestamp: new Date(),
      overallNightSafetyContext: this.extractWorstCaseNightContext(segments)
    };
  }

  /**
   * Helper to determine the worst-case NightSafetyContext across all segments
   */
  private extractWorstCaseNightContext(segments: ISegmentAnalysisResult[]): any {
    if (segments.length === 0) return undefined;
    
    // Ordered by severity (index 0 is most severe)
    const severityMap: Record<string, number> = {
      'NIGHT': 0,
      'TRANSITION': 1,
      'DAY': 2,
      'UNKNOWN': 3
    };

    let worstCaseContext = segments[0].nightSafetyContext;
    let worstSeverity = worstCaseContext ? severityMap[worstCaseContext.temporalState] : 4;
    let earliestTransitionInfo = null;

    for (const seg of segments) {
      if (seg.nightSafetyContext) {
        if (!earliestTransitionInfo && seg.nightSafetyContext.transitionInfo) {
          earliestTransitionInfo = seg.nightSafetyContext.transitionInfo;
        }

        const severity = severityMap[seg.nightSafetyContext.temporalState];
        if (severity !== undefined && severity < worstSeverity) {
          worstSeverity = severity;
          worstCaseContext = seg.nightSafetyContext;
        } else if (severity === worstSeverity && worstSeverity === 0) {
          // If both are NIGHT, take the one with the lowest score
          if (worstCaseContext && seg.nightSafetyContext.factor.score < worstCaseContext.factor.score) {
            worstCaseContext = seg.nightSafetyContext;
          }
        }
      }
    }

    if (worstCaseContext && earliestTransitionInfo) {
      worstCaseContext = { ...worstCaseContext, transitionInfo: earliestTransitionInfo };
    }

    return worstCaseContext;
  }
}
