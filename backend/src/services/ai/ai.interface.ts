export interface Coordinates {
  lat: number;
  lng: number;
}

export interface RouteRequest {
  origin: Coordinates;
  destination: Coordinates;
  waypoints?: Coordinates[];
}

export interface AiConfidence {
  score: number; // 0.0 to 1.0 representing model confidence
  factors: string[]; // e.g., ["low_data_density", "time_of_day_variance"]
}

export interface ExplainableAiResult {
  summary: string;
  contributingFactors: {
    factor: string;
    impact: 'high' | 'medium' | 'low';
    description: string;
  }[];
}

export interface SafetyPrediction {
  overallSafetyScore: number; // 0 to 100
  riskLevel: 'low' | 'moderate' | 'high' | 'critical';
  confidence: AiConfidence;
  explanation: ExplainableAiResult;
}

export interface CrimePrediction {
  areaId?: string;
  probabilities: {
    theft: number; // 0.0 to 1.0
    harassment: number;
    assault: number;
  };
  overallRisk: number; // 0 to 100
  confidence: AiConfidence;
  explanation: ExplainableAiResult;
}

export interface RouteRecommendation {
  recommendedRoutes: {
    path: Coordinates[];
    safetyScore: number;
    estimatedTime: number; // minutes
    isSafest: boolean;
    isFastest: boolean;
  }[];
  explanation: ExplainableAiResult;
}

export interface IAiClient {
  predictRouteSafety(route: RouteRequest, timeOfDay?: Date): Promise<SafetyPrediction>;
  predictCrimeRisk(location: Coordinates, radiusMeters?: number): Promise<CrimePrediction>;
  getRecommendations(request: RouteRequest): Promise<RouteRecommendation>;
}
