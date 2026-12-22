import { TemporalState } from './solar.utils';

export interface NightSafetyFactor {
  score: number;
  impact: number;
}

export interface TransitionInfo {
  nextTransition: 'NIGHT' | 'DAY' | 'TRANSITION' | 'UNKNOWN' | null;
  estimatedTimeUntilTransitionMs: number | null;
  distanceMeters?: number;
}

export type EnvironmentalStatus = 'AVAILABLE' | 'LIMITED' | 'UNKNOWN' | 'UNAVAILABLE';
export type ActivityStatus = 'verified' | 'unknown' | 'unavailable';

export interface NightSafetyContext {
  enabled: boolean;
  temporalState: TemporalState;
  transitionDirection?: 'ENTERING_NIGHT' | 'LEAVING_NIGHT' | 'NONE' | 'UNKNOWN';
  lighting: 'good' | 'poor' | 'unknown' | 'unavailable';
  environmentalStatus: EnvironmentalStatus;
  activityStatus: ActivityStatus;
  activityCharacteristics: string[];
  confidence: number;
  coverage: number;
  factor: NightSafetyFactor;
  profileInfluence: string[];
  transitionInfo?: TransitionInfo;
  generatedAt: string;
  providerTimestamp?: string;
}
