import { NightSafetyContext, EnvironmentalStatus, ActivityStatus, NightSafetyFactor } from './night-safety.interfaces';
import { getTemporalState, TemporalState } from './solar.utils';
import { ISafetyProfile, LightingPreference } from '../safety-profile/safety-profile.model';

export class NightSafetyService {
  /**
   * Generates the authoritative NightSafetyContext.
   */
  public generateContext(
    lat: number,
    lng: number,
    timestampMs: number,
    nightSafetyEnabled: boolean,
    lightingStatus: 'good' | 'poor' | 'unknown' | 'unavailable',
    isIsolated: boolean,
    activityStatus: ActivityStatus,
    activityCharacteristics: string[],
    profile: ISafetyProfile | null
  ): NightSafetyContext {
    const temporalState = getTemporalState(lat, lng, timestampMs);

    let envStatus: EnvironmentalStatus = 'AVAILABLE';
    if (lightingStatus === 'unknown' && activityStatus === 'unknown') envStatus = 'UNKNOWN';
    else if (lightingStatus === 'unavailable' && activityStatus === 'unavailable') envStatus = 'UNAVAILABLE';
    else if (lightingStatus === 'unknown' || activityStatus === 'unknown' || lightingStatus === 'unavailable' || activityStatus === 'unavailable') {
      envStatus = 'LIMITED';
    }

    const { factor, profileInfluence } = this.calculateFactor(
      lightingStatus,
      isIsolated,
      profile
    );

    // Calculate confidence / coverage
    let confidence = 100;
    let coverage = 100;
    if (envStatus === 'UNAVAILABLE') {
      confidence = 0;
      coverage = 0;
    } else if (envStatus === 'UNKNOWN') {
      confidence = 50;
      coverage = 50;
    } else if (envStatus === 'LIMITED') {
      confidence = 75;
      coverage = 75;
    }

    return {
      enabled: nightSafetyEnabled,
      temporalState,
      lighting: lightingStatus,
      environmentalStatus: envStatus,
      activityStatus,
      activityCharacteristics,
      confidence,
      coverage,
      factor,
      profileInfluence,
      generatedAt: new Date().toISOString(),
    };
  }

  /**
   * Calculates the Night Safety factor based on the exact locked scoring rules.
   * Maximum combined penalty is 65 (factor score = 35).
   * 
   * Base = 100
   * Poor lighting = -20
   * Poor lighting + REQUIRE_WELL_LIT = -40
   * Verified isolated = -10
   * Verified isolated + avoidIsolatedRoads = -25
   */
  public calculateFactor(
    lightingStatus: 'good' | 'poor' | 'unknown' | 'unavailable',
    isIsolated: boolean,
    profile: ISafetyProfile | null
  ): { factor: NightSafetyFactor; profileInfluence: string[] } {
    let penalty = 0;
    const profileInfluence: string[] = [];

    // Lighting Penalty
    if (lightingStatus === 'poor') {
      if (profile && profile.lightingPreference === LightingPreference.REQUIRE_WELL_LIT) {
        penalty += 40;
        profileInfluence.push('lightingPreference');
      } else {
        penalty += 20;
      }
    }

    // Activity Penalty (Isolated)
    if (isIsolated) {
      if (profile && profile.avoidIsolatedRoads) {
        penalty += 25;
        profileInfluence.push('avoidIsolatedRoads');
      } else {
        penalty += 10;
      }
    }

    // Max penalty is 65
    penalty = Math.min(penalty, 65);
    
    const score = 100 - penalty;
    
    // Impact is the difference from 100, weighted by 0.2 (which will be done in safety engine, but here we can just show the raw factor score)
    // Wait, let's keep impact relative to the factor itself.
    const impact = -penalty;

    return {
      factor: { score, impact },
      profileInfluence
    };
  }
}
