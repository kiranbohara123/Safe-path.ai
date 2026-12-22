import { DataStatus, IJourneyContextV2, ISegmentAnalysisResult } from '../safety/safety.interfaces';

export type ScenarioStatus =
  | 'OK'
  | 'UNSUPPORTED_TRAVEL_MODE'
  | 'UNSUPPORTED_ROUTE_CONSTRAINT'
  | 'SAFE_HAVEN_NOT_FOUND'
  | 'NO_ROUTE'
  | 'PROVIDER_ERROR'
  | 'EXTERNAL_CONFIG_REQUIRED'
  | 'NETWORK_ERROR';

export interface SimulationRouteResult {
  routeId: string;
  durationSeconds: number;
  distanceMeters: number;
  safety: {
    score: number | null;
    confidence: number | null;     // 0-100 or null
    coverage: number | null;       // 0.0-1.0 or null
    dataStatus: DataStatus;
  };
  segments: ISegmentAnalysisResult[];
  journeyContext: IJourneyContextV2;
  warnings: string[];
  providerName: string;
  providerVersion: string;
}

export interface SimulationDifference {
  field: 'duration' | 'distance' | 'safetyScore' | 'confidence' | 'coverage' | 'temporalState';
  baselineValue: number | string | null;
  scenarioValue: number | string | null;
  delta: number | null;         // null when either value is null
  explanation: string;          // Evidence-backed, only when values support it
}

export interface RoadLevelDiff {
  sharedSegments: number;
  divergenceDistanceMeters: number | null;
  baselineOnlySegments: ISegmentAnalysisResult[];
  scenarioOnlySegments: ISegmentAnalysisResult[];
  reconnectionDistanceMeters: number | null;
}

export interface SimulationResponse {
  scenarioStatus: ScenarioStatus;
  statusExplanation?: string;
  baseline: SimulationRouteResult | null;
  scenario: SimulationRouteResult | null;
  differences: SimulationDifference[];
  roadLevelDiff: RoadLevelDiff | null;
  explanations: string[];
  limitations: string[];
  simulationId: string;
  fingerprint: string;
  generatedAt: string;
}
