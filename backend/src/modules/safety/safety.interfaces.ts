export type DataStatus = 'SUFFICIENT_DATA' | 'LIMITED_DATA' | 'UNAVAILABLE';
import { NightSafetyContext } from './night-safety.interfaces';

export interface ISafetyFactor {
  evidenceStatus?: 'scored' | 'context' | 'unavailable';
  name: string;
  weight: number;      // 0.0 to 1.0, sum of all weights should ideally be 1.0
  score: number | null; // The raw score for this factor (0-100) or null
  contribution: number; // weight * score (or 0 if score is null)
  description: string; // Explainable reason for this score
}

export interface ISafetyAnalysisResult {
  safetyScore: number | null;       // 0 to 100, or null if UNAVAILABLE
  riskLevel: 'low' | 'medium' | 'high' | 'unknown';
  confidenceScore: number | null;   // 0 to 100 (null if unavailable)
  dataStatus: DataStatus;
  explainableAnalysis: string[]; // Human-readable explanations
  factors: ISafetyFactor[];  // Detailed breakdown of the score
  timestamp: Date;
  nightSafetyContext?: NightSafetyContext;
}

export interface ISegmentAnalysisResult {
  startIndex: number;
  endIndex: number;
  startDistanceMeters: number;
  endDistanceMeters: number;
  distanceMeters: number;
  safetyScore: number | null;
  riskLevel: 'low' | 'medium' | 'high' | 'unknown';
  confidenceScore: number | null;
  dataStatus: DataStatus;
  explainableAnalysis: string[];
  factors: ISafetyFactor[];
  coordinates: [number, number][];
  expectedArrivalTime?: Date | null;
  estimatedArrival?: boolean;
  nightSafetyContext?: NightSafetyContext;
}

export interface IRouteSafetyAnalysisResult {
  safetyScore: number | null;
  riskLevel: 'low' | 'medium' | 'high' | 'unknown';
  confidenceScore: number | null;
  safetyDataCoverage: number; // 0.0 to 1.0
  dataStatus: DataStatus;
  explainableAnalysis: string[];
  segments: ISegmentAnalysisResult[];
  timestamp: Date;
  overallNightSafetyContext?: NightSafetyContext;
}

export interface SafetyAnalysisOptions {
  timeOfDay?: Date;
  userId?: string;       // To pull user-specific personalization (e.g. age, past history)
  modeOfTransport?: 'walking' | 'driving' | 'transit';
  totalDurationSeconds?: number;
  providerSteps?: { distance: number, duration: number, geometry: { coordinates: [number, number][] } }[];
  nightSafetyEnabled?: boolean;
}

export interface ISafetyPredictor {
  /**
   * Analyze a specific coordinate point.
   */
  analyzeLocation(
    latitude: number, 
    longitude: number, 
    options?: SafetyAnalysisOptions
  ): Promise<ISafetyAnalysisResult>;

  /**
   * Analyze an entire route (array of coordinates).
   */
  analyzeRoute(
    routeCoordinates: [number, number][], // [lat, lng][] (backend standard)
    options?: SafetyAnalysisOptions
  ): Promise<IRouteSafetyAnalysisResult>;
}

export interface IPredictiveContextItem {
  id: string;
  type: 'safety_decrease' | 'safety_increase' | 'coverage_decrease'
      | 'confidence_change' | 'data_limited' | 'destination_approach';
  priority: 'high' | 'medium' | 'low';
  distanceAheadMeters: number;
  expectedArrivalTime: string | null;   // ISO 8601
  estimatedArrival: boolean;            // true = proportional allocation, not provider step
  safetyScore: number | null;
  safetyConfidence: number | null;      // 0.0-1.0 (null if unavailable)
  dataCoverage: number | null;          // 0.0-1.0 (null if unavailable)
  dataStatus: DataStatus;
  contributingFactors: string[];
  explanation: string;
  limitations: string[];
  generatedAt: string;                  // ISO 8601
  intelligenceVersion: string;          // Cache invalidation
}

export interface IRouteSegmentContext {
  safetyScore: number | null;
  riskLevel: 'low' | 'medium' | 'high' | 'unknown';
  confidenceScore: number | null;       // KNOWN CONFIDENCE vs UNKNOWN/UNAVAILABLE
  dataStatus: DataStatus;
  factors: ISafetyFactor[];
  distanceMeters?: number;
  expectedArrivalTime?: string | null;
  estimatedArrival?: boolean;
  nightSafetyContext?: NightSafetyContext;
}

export interface IJourneyContextV2 {
  // CURRENT: segment nearest user's trusted GPS position (or segment[0] pre-journey)
  currentRoad: IRouteSegmentContext | null;
  // UPCOMING: next meaningful segment after current (null if route too short)
  upcomingRoad: IRouteSegmentContext | null;
  // REMAINING: distance-weighted aggregate from current position to destination.
  remainingRoute: IRouteSegmentContext | null;
  predictiveContext: IPredictiveContextItem[];
  safetyDataCoverage: number;
  explainableAnalysis: string[];
}
