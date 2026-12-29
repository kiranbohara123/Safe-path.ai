export type TransportMode = 'walk' | 'car' | 'scooter' | 'transit';
export type IncidentSeverity = 'low' | 'medium' | 'high' | 'critical';
export type IncidentCategory = 'harassment' | 'broken_light' | 'dark_street' | 'suspicious' | 'accident' | 'unsafe_construction';

export interface LatLng {
  lat: number;
  lng: number;
}

export type DataStatus = 'SUFFICIENT_DATA' | 'LIMITED_DATA' | 'UNAVAILABLE';

export interface ISafetyFactor {
  evidenceStatus?: 'scored' | 'context' | 'unavailable';
  name: string;
  weight: number;
  score: number | null;
  contribution: number;
  description: string;
}

export interface IRouteSegment {
  safetyScore: number | null;
  riskLevel: 'low' | 'medium' | 'high' | 'unknown' | 'Low' | 'Medium' | 'High';
  confidenceScore: number | null;
  dataStatus: DataStatus;
  factors: ISafetyFactor[];
  distanceMeters?: number;
  expectedArrivalTime?: string | null;
  estimatedArrival?: boolean;
  nightSafetyContext?: any;
}

export interface IPredictiveContextItem {
  id: string;
  type: 'safety_decrease' | 'safety_increase' | 'coverage_decrease'
      | 'confidence_change' | 'data_limited' | 'destination_approach';
  priority: 'high' | 'medium' | 'low';
  distanceAheadMeters: number;
  expectedArrivalTime: string | null;
  estimatedArrival: boolean;
  safetyScore: number | null;
  safetyConfidence: number | null;
  dataCoverage: number | null;
  dataStatus: DataStatus;
  contributingFactors: string[];
  explanation: string;
  limitations: string[];
  generatedAt: string;
  intelligenceVersion: string;
}

export interface IJourneyContext {
  currentRoad: IRouteSegment;
  upcomingRoad: IRouteSegment;
  remainingRoute: IRouteSegment;
  explainableAnalysis: string[];
  safetyDataCoverage: number;
}

export interface IJourneyContextV2 {
  currentRoad: IRouteSegment | null;
  upcomingRoad: IRouteSegment | null;
  remainingRoute: IRouteSegment | null;
  predictiveContext: IPredictiveContextItem[];
  safetyDataCoverage: number;
  explainableAnalysis: string[];
  segments?: any[];
}

export interface SimulationRouteResult {
  routeId: string;
  durationSeconds: number;
  distanceMeters: number;
  safety: {
    score: number | null;
    confidence: number | null;
    coverage: number | null;
    dataStatus: DataStatus;
  };
  segments: any[];
  journeyContext: IJourneyContextV2;
  warnings: string[];
  providerName: string;
  providerVersion: string;
}

export interface SimulationDifference {
  field: 'duration' | 'distance' | 'safetyScore' | 'confidence' | 'coverage';
  baselineValue: number | null;
  scenarioValue: number | null;
  delta: number | null;
  explanation: string;
}

export interface RoadLevelDiff {
  sharedSegments: number;
  divergenceDistanceMeters: number | null;
  baselineOnlySegments: any[];
  scenarioOnlySegments: any[];
  reconnectionDistanceMeters: number | null;
}

export interface SimulationResponse {
  scenarioStatus: string;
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

export interface RouteOption {
  id: string;
  name: string;
  type: 'safest' | 'balanced' | 'fastest' | 'alternative';
  distance: string;
  duration: string;
  routingProvider?: string;
  estimatedTime?: number;
  distanceMeters?: number;
  safetyScore: number | null; // 0 - 100, or null if UNAVAILABLE
  riskLevel?: 'low' | 'medium' | 'high' | 'unknown' | 'Low' | 'Medium' | 'High';
  confidenceScore: number; // 0 - 100 %
  dataStatus?: DataStatus;
  safetyDataCoverage?: number;
  journeyContext?: IJourneyContext;
  
  // Backwards compatibility
  lightingPercent?: number;
  crowdDensity?: 'Low' | 'Moderate' | 'High' | 'Very High';
  traffic?: 'Clear' | 'Moderate' | 'Heavy';
  policeStationsCount?: number;
  hospitalCount?: number;
  weatherCondition?: string;
  coordinates?: [number, number][];
  path?: [number, number][]; // From backend
  riskFactors?: string[];
  safetyHighlights?: string[];
  warnings?: string[]; // From backend
  aiExplanation?: string;
}

export interface IncidentReport {
  id: string;
  title: string;
  type: IncidentCategory;
  description: string;
  locationName: string;
  coordinates: [number, number];
  timestamp: string;
  reportedBy: string;
  isAnonymous: boolean;
  isVerified: boolean;
  upvotesCount: number;
  commentsCount: number;
  severity: IncidentSeverity;
  imageUrl?: string;
  status: 'active' | 'under_review' | 'resolved';
}

export interface SafePlace {
  id: string;
  name: string;
  type: 'police' | 'hospital' | 'pharmacy' | 'safe_shelter' | 'transit_booth';
  address: string;
  coordinates: [number, number];
  phone: string;
  isOpen24Hours: boolean;
  distance: string;
  rating: number;
  features: string[];
}

export interface Guardian {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  isOnline: boolean;
  lastActive: string;
  avatar: string;
  isTracking: boolean;
  batteryLevel?: number;
  coordinates?: [number, number];
}

export interface TripRecord {
  id: string;
  date: string;
  origin: string;
  destination: string;
  distance: string;
  duration: string;
  safetyScore: number;
  transportMode: TransportMode;
  status: 'completed' | 'ongoing' | 'cancelled';
  guardianNotified: boolean;
}

export interface SafetyAchievement {
  id: string;
  title: string;
  description: string;
  iconName: string;
  earnedDate?: string;
  progress: number; // 0 to 100
  unlocked: boolean;
  category: 'community' | 'navigation' | 'guardian' | 'streak';
}

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  avatar: string;
  emergencyPin: string;
  bloodGroup: string;
  homeAddress: string;
  workAddress: string;
  totalTrips: number;
  totalKmProtected: number;
  safetyRating: number;
}
