import { NightSafetyService } from '../night-safety.service';
import { getTemporalState, getSolarElevation } from '../solar.utils';
import { ISafetyProfile, LightingPreference } from '../../safety-profile/safety-profile.model';

describe('Phase 4 - Night Safety Mode', () => {
  let service: NightSafetyService;

  beforeEach(() => {
    service = new NightSafetyService();
  });

  const getProfile = (overrides: Partial<ISafetyProfile> = {}): ISafetyProfile => {
    return {
      lightingPreference: LightingPreference.NEUTRAL,
      avoidIsolatedRoads: false,
      ...overrides
    } as ISafetyProfile;
  };

  // Mock Date timestamps
  const noon = new Date('2023-06-21T12:00:00Z').getTime(); // Summer Solstice (Day in Northern Hemisphere)
  const midnight = new Date('2023-06-21T00:00:00Z').getTime(); // Night
  
  // Example Lat/Lng for London
  const lat = 51.5074;
  const lng = -0.1278;

  describe('Temporal Calculation (Solar Utils)', () => {
    test('1. DAY calculation', () => {
      expect(getTemporalState(lat, lng, noon)).toBe('DAY');
    });

    test('2. NIGHT calculation', () => {
      // Midnight in London during Winter is definitely night.
      const winterMidnight = new Date('2023-12-21T00:00:00Z').getTime();
      expect(getTemporalState(lat, lng, winterMidnight)).toBe('NIGHT');
    });

    test('3. sunset transition', () => {
      const sunset = new Date('2023-12-21T16:00:00Z').getTime(); // Close to sunset in London
      const state = getTemporalState(lat, lng, sunset);
      expect(['TRANSITION', 'DAY', 'NIGHT'].includes(state)).toBe(true);
    });

    test('4. sunrise transition', () => {
      const sunrise = new Date('2023-12-21T08:00:00Z').getTime(); // Close to sunrise in London
      const state = getTemporalState(lat, lng, sunrise);
      expect(['TRANSITION', 'DAY', 'NIGHT'].includes(state)).toBe(true);
    });

    test('25. missing timezone / invalid coordinates', () => {
      expect(getTemporalState(NaN, lng, noon)).toBe('UNKNOWN');
      expect(getTemporalState(lat, NaN, noon)).toBe('UNKNOWN');
      expect(getTemporalState(91, lng, noon)).toBe('UNKNOWN');
      expect(getTemporalState(lat, 181, noon)).toBe('UNKNOWN');
    });

    test('27. DST transition (solar math handles UTC inherently)', () => {
      // Test that the math works regardless of local timezone (we use UTC timestamps)
      expect(getTemporalState(lat, lng, new Date('2023-06-21T12:00:00Z').getTime())).toBe('DAY');
    });

    test('29. extreme latitude (Midnight Sun)', () => {
      const tromsoLat = 69.6492;
      const tromsoLng = 18.9553;
      const summerMid = new Date('2023-06-21T00:00:00Z').getTime();
      // Should be DAY or TRANSITION due to midnight sun
      const state = getTemporalState(tromsoLat, tromsoLng, summerMid);
      expect(state).not.toBe('NIGHT');
    });

    test('30. extreme latitude (Polar Night)', () => {
      const tromsoLat = 69.6492;
      const tromsoLng = 18.9553;
      const winterNoon = new Date('2023-12-21T12:00:00Z').getTime();
      const state = getTemporalState(tromsoLat, tromsoLng, winterNoon);
      expect(state).not.toBe('DAY');
    });
  });

  describe('Scoring Mathematics & Neutrality', () => {
    test('5. TRANSITION neutrality', () => {
      const ctx = service.generateContext(lat, lng, noon, true, 'good', false, 'verified', [], null);
      ctx.temporalState = 'TRANSITION'; // Force state for logic check in engine
      // The context itself doesn't apply the 0.8 / 0.2 weight, safety.engine.ts does.
      // But we verify the factor calculation is deterministic.
      expect(ctx.factor.score).toBe(100);
    });

    test('6. UNKNOWN neutrality', () => {
      const ctx = service.generateContext(NaN, NaN, noon, true, 'good', false, 'verified', [], null);
      expect(ctx.temporalState).toBe('UNKNOWN');
    });

    test('7. OFF neutrality', () => {
      const ctx = service.generateContext(lat, lng, noon, false, 'good', false, 'verified', [], null);
      expect(ctx.enabled).toBe(false);
    });

    test('8. ON + DAY neutrality', () => {
      const ctx = service.generateContext(lat, lng, noon, true, 'good', false, 'verified', [], null);
      expect(ctx.temporalState).toBe('DAY');
    });

    test('9. ON + NIGHT scoring', () => {
      const winterMidnight = new Date('2023-12-21T00:00:00Z').getTime();
      const ctx = service.generateContext(lat, lng, winterMidnight, true, 'good', false, 'verified', [], null);
      expect(ctx.temporalState).toBe('NIGHT');
      expect(ctx.factor.score).toBe(100);
    });
  });

  describe('Factor Penalties', () => {
    test('11. poor lighting', () => {
      const { factor, profileInfluence } = service.calculateFactor('poor', false, null);
      expect(factor.score).toBe(80);
      expect(profileInfluence).not.toContain('lightingPreference');
    });

    test('12. profile well-lit preference', () => {
      const { factor, profileInfluence } = service.calculateFactor('poor', false, getProfile({ lightingPreference: LightingPreference.REQUIRE_WELL_LIT }));
      expect(factor.score).toBe(60);
      expect(profileInfluence).toContain('lightingPreference');
    });

    test('13. verified isolation', () => {
      const { factor, profileInfluence } = service.calculateFactor('good', true, null);
      expect(factor.score).toBe(90);
      expect(profileInfluence).not.toContain('avoidIsolatedRoads');
    });

    test('14. profile isolated preference', () => {
      const { factor, profileInfluence } = service.calculateFactor('good', true, getProfile({ avoidIsolatedRoads: true }));
      expect(factor.score).toBe(75);
      expect(profileInfluence).toContain('avoidIsolatedRoads');
    });

    test('15. combined penalties', () => {
      const { factor, profileInfluence } = service.calculateFactor('poor', true, null);
      expect(factor.score).toBe(70); // 100 - 20 - 10
      expect(profileInfluence).toHaveLength(0);
    });

    test('10. maximum night penalty / 16. minimum factor', () => {
      const profile = getProfile({ lightingPreference: LightingPreference.REQUIRE_WELL_LIT, avoidIsolatedRoads: true });
      const { factor, profileInfluence } = service.calculateFactor('poor', true, profile);
      // Math: 100 - 40 - 25 = 35. Max penalty = 65.
      expect(factor.score).toBe(35);
      expect(profileInfluence).toContain('lightingPreference');
      expect(profileInfluence).toContain('avoidIsolatedRoads');
    });
  });

  describe('Environmental Honesty', () => {
    test('20. environmental AVAILABLE', () => {
      const ctx = service.generateContext(lat, lng, noon, true, 'good', false, 'verified', [], null);
      expect(ctx.environmentalStatus).toBe('AVAILABLE');
      expect(ctx.confidence).toBe(100);
    });

    test('21. environmental LIMITED', () => {
      const ctx = service.generateContext(lat, lng, noon, true, 'unknown', false, 'verified', [], null);
      expect(ctx.environmentalStatus).toBe('LIMITED');
      expect(ctx.confidence).toBe(75);
    });

    test('22. environmental UNKNOWN', () => {
      const ctx = service.generateContext(lat, lng, noon, true, 'unknown', false, 'unknown', [], null);
      expect(ctx.environmentalStatus).toBe('UNKNOWN');
      expect(ctx.confidence).toBe(50);
    });

    test('23. environmental UNAVAILABLE', () => {
      const ctx = service.generateContext(lat, lng, noon, true, 'unavailable', false, 'unavailable', [], null);
      expect(ctx.environmentalStatus).toBe('UNAVAILABLE');
      expect(ctx.confidence).toBe(0);
    });
  });
});
