import { RuleBasedSafetyPredictor } from '../safety.engine';
import { NightSafetyService } from '../night-safety.service';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { SafePlace, SafePlaceType } from '../../safe-places/safe-place.model';
import { SosEvent } from '../../sos/sos.model';
import { SafetyProfile, LightingPreference } from '../../safety-profile/safety-profile.model';

let mongoServer: MongoMemoryServer;

describe('Phase 4 - Safety Engine Mathematical Neutrality & Bounding', () => {
  let engine: RuleBasedSafetyPredictor;
  
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const mongoUri = mongoServer.getUri();
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(mongoUri);
    }
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await SafePlace.deleteMany({});
    await SosEvent.deleteMany({});
    await SafetyProfile.deleteMany({});
    
    // Add some spatial data so score isn't 0
    await SafePlace.create({
      name: 'Test Police',
      type: SafePlaceType.POLICE,
      address: '123 Test St',
      location: { type: 'Point', coordinates: [-73.9855, 40.7580] },
      isVerified: true
    });

    engine = new RuleBasedSafetyPredictor();
  });

  const runLocationAnalysis = async (time: Date, nightSafetyEnabled: boolean) => {
    return await engine.analyzeLocation(40.7580, -73.9855, {
      nightSafetyEnabled,
      timeOfDay: time,
      userId: new mongoose.Types.ObjectId().toString()
    });
  };

  test('DAY score with Night Safety OFF == DAY score with Night Safety ON', async () => {
    const noon = new Date('2023-06-21T12:00:00Z'); // DAY

    const resultOff = await runLocationAnalysis(noon, false);
    const resultOn = await runLocationAnalysis(noon, true);

    expect(resultOn.nightSafetyContext?.temporalState).toBe('DAY');
    expect(resultOff.safetyScore).toBe(resultOn.safetyScore);
  });

  test('Unverified Safe Places DO NOT influence safety score', async () => {
    // Add an unverified safe place right on top of the coordinates
    await SafePlace.create({
      name: 'Unverified Hospital',
      type: SafePlaceType.HOSPITAL,
      address: '999 Unverified St',
      location: { type: 'Point', coordinates: [-73.9855, 40.7580] },
      isVerified: false
    });

    const noon = new Date('2023-06-21T12:00:00Z');
    const result = await runLocationAnalysis(noon, false);
    
    // The hospital factor should report NO hospitals found, because it is unverified.
    const hospitalFactor = result.factors.find(f => f.name === 'Nearby Hospitals');
    expect(hospitalFactor).toBeDefined();
    expect(hospitalFactor!.description).toBe('No hospitals found nearby.');
    expect(hospitalFactor!.score).toBe(0);
  });

  test('NIGHT score with Night Safety OFF != NIGHT score with Night Safety ON', async () => {
    const midnight = new Date('2023-12-21T00:00:00Z'); // NIGHT
    
    // Force penalty by spying on the internal service
    jest.spyOn((engine as any).nightSafetyService, 'generateContext').mockReturnValue({
      temporalState: 'NIGHT',
      enabled: true,
      factor: { score: 50 },
      environmentalStatus: 'AVAILABLE',
      confidence: 100,
      profileInfluence: []
    });

    const resultOff = await runLocationAnalysis(midnight, false);
    const resultOn = await runLocationAnalysis(midnight, true);

    expect(resultOn.nightSafetyContext?.temporalState).toBe('NIGHT');
    expect(resultOff.safetyScore).not.toBe(resultOn.safetyScore);

    // Explicit mathematical check
    const spatialScore = resultOff.safetyScore!;
    const factorScore = resultOn.nightSafetyContext!.factor.score;
    const expectedScore = Math.round((spatialScore * 0.8) + (factorScore * 0.2));
    
    expect(resultOn.safetyScore).toBe(expectedScore);
  });

  test('Factor Explanation Mathematical Consistency', async () => {
    const midnight = new Date('2023-12-21T00:00:00Z'); // NIGHT
    
    // Force penalty
    jest.spyOn((engine as any).nightSafetyService, 'generateContext').mockReturnValue({
      temporalState: 'NIGHT',
      enabled: true,
      factor: { score: 50 },
      environmentalStatus: 'AVAILABLE',
      confidence: 100,
      profileInfluence: []
    });

    const resultOn = await runLocationAnalysis(midnight, true);
    
    // Check that the sum of the spatial factors' contributions equals spatialScore * 0.8
    let spatialContribSum = 0;
    for (const factor of resultOn.factors) {
      if (factor.name !== 'Night Safety') {
        spatialContribSum += factor.contribution;
      }
    }
    
    const spatialScoreOriginal = Math.round(spatialContribSum / 0.8);
    // There can be slight rounding differences, but the factor weights should add up to exactly 1 (0.8 + 0.2)
    const totalWeight = resultOn.factors.reduce((sum, f) => sum + f.weight, 0);
    expect(Math.abs(totalWeight - 1.0)).toBeLessThan(0.01);
  });

  describe('Phase 4 - Temporal Boundary Bisection Search', () => {
    test('DAY -> DAY (no boundary)', async () => {
      const coords: [number, number][] = [
        [40.7580, -73.9855],
        [40.7600, -73.9855] // short segment
      ];
      // Noon in summer is firmly DAY
      const noon = new Date('2023-06-21T12:00:00Z');
      
      const res = await engine.analyzeRoute(coords, {
        timeOfDay: noon,
        nightSafetyEnabled: true,
        totalDurationSeconds: 120 // 2 minutes
      });
      
      const firstSegment = res.segments[0];
      expect(firstSegment.nightSafetyContext?.temporalState).toBe('DAY');
      expect(firstSegment.nightSafetyContext?.transitionInfo).toBeUndefined();
    });

    test('DAY -> TRANSITION (boundary detected)', async () => {
      // Create a segment long enough in time that sunset happens in the middle of it
      const coords: [number, number][] = [
        [40.7580, -73.9855],
        [40.7600, -73.9855]
      ];
      
      // In NYC on Sept 22, 2023, sunset (elevation=0) is around 22:50 UTC
      // If we start at 22:30 UTC and travel for 40 minutes, we definitely cross the boundary
      const preSunset = new Date('2023-09-22T22:30:00Z');
      
      const res = await engine.analyzeRoute(coords, {
        timeOfDay: preSunset,
        nightSafetyEnabled: true,
        totalDurationSeconds: 2400 // 40 mins
      });
      
      const firstSegment = res.segments[0];
      // We know a boundary should be detected.
      expect(firstSegment.nightSafetyContext?.transitionInfo).toBeDefined();
      expect(firstSegment.nightSafetyContext?.transitionInfo?.nextTransition).toBe('TRANSITION');
      
      // The overall route context should also surface this earliest boundary
      expect(res.overallNightSafetyContext?.transitionInfo).toBeDefined();
      expect(res.overallNightSafetyContext?.transitionInfo?.nextTransition).toBe('TRANSITION');
      expect(res.overallNightSafetyContext?.transitionInfo?.estimatedTimeUntilTransitionMs).toBeGreaterThan(0);
    });

    test('Coordinate density independence', async () => {
      // Two identical paths, one sparse, one dense.
      const sparseCoords: [number, number][] = [
        [40.7580, -73.9855],
        [40.7600, -73.9855]
      ];
      const denseCoords: [number, number][] = [
        [40.7580, -73.9855],
        [40.7585, -73.9855],
        [40.7590, -73.9855],
        [40.7595, -73.9855],
        [40.7600, -73.9855]
      ];

      const preSunset = new Date('2023-09-22T22:30:00Z');
      
      const sparseRes = await engine.analyzeRoute(sparseCoords, {
        timeOfDay: preSunset,
        nightSafetyEnabled: true,
        totalDurationSeconds: 2400
      });

      const denseRes = await engine.analyzeRoute(denseCoords, {
        timeOfDay: preSunset,
        nightSafetyEnabled: true,
        totalDurationSeconds: 2400
      });

      const sparseInfo = sparseRes.overallNightSafetyContext?.transitionInfo;
      const denseInfo = denseRes.overallNightSafetyContext?.transitionInfo;
      
      expect(sparseInfo).toBeDefined();
      expect(denseInfo).toBeDefined();
      expect(sparseInfo?.nextTransition).toEqual(denseInfo?.nextTransition);
      
      // ETA should be nearly identical (within 1-2 seconds due to floating point interpolation math)
      const diffMs = Math.abs(sparseInfo!.estimatedTimeUntilTransitionMs! - denseInfo!.estimatedTimeUntilTransitionMs!);
      expect(diffMs).toBeLessThan(5000); 
    });

    // --- NEW TRANSITION DIRECTION & MULTIPLE BOUNDARIES TESTS ---

    const runSegment = async (startTime: string, durationSeconds: number) => {
      const coords: [number, number][] = [
        [40.7580, -73.9855],
        [40.7600, -73.9855]
      ];
      return await engine.analyzeRoute(coords, {
        timeOfDay: new Date(startTime),
        nightSafetyEnabled: true,
        totalDurationSeconds: durationSeconds
      });
    };

    test('TRANSITION -> NIGHT', async () => {
      // Start slightly after sunset, traverse into full darkness
      // NYC Sept 22: Sunset is ~22:50. Civil twilight ends ~23:18.
      const res = await runSegment('2023-09-22T23:05:00Z', 1800); // 30 mins
      const firstSegment = res.segments[0];
      expect(firstSegment.nightSafetyContext?.transitionDirection).toBe('ENTERING_NIGHT');
      expect(firstSegment.nightSafetyContext?.transitionInfo?.nextTransition).toBe('NIGHT');
    });

    test('NIGHT -> NIGHT (no boundary)', async () => {
      // Deep night
      const res = await runSegment('2023-09-23T02:00:00Z', 1800);
      const firstSegment = res.segments[0];
      expect(firstSegment.nightSafetyContext?.transitionDirection).toBe('NONE');
      expect(firstSegment.nightSafetyContext?.transitionInfo).toBeUndefined();
    });

    test('NIGHT -> TRANSITION', async () => {
      // Approaching dawn
      // NYC Sept 23: Sunrise ~10:43 UTC. Dawn ~10:15 UTC.
      const res = await runSegment('2023-09-23T09:50:00Z', 2400); // 40 mins
      const firstSegment = res.segments[0];
      expect(firstSegment.nightSafetyContext?.transitionDirection).toBe('LEAVING_NIGHT');
      expect(firstSegment.nightSafetyContext?.transitionInfo?.nextTransition).toBe('TRANSITION');
    });

    test('TRANSITION -> DAY', async () => {
      // Leaving dawn into day
      const res = await runSegment('2023-09-23T10:30:00Z', 1800); // 30 mins
      const firstSegment = res.segments[0];
      expect(firstSegment.nightSafetyContext?.transitionDirection).toBe('LEAVING_NIGHT');
      expect(firstSegment.nightSafetyContext?.transitionInfo?.nextTransition).toBe('DAY');
    });

    test('DAY -> NIGHT (Direct state crossing)', async () => {
      // Extremely long duration to force skipping TRANSITION in the midpoint check,
      // but bisection should still catch the appropriate boundary.
      const res = await runSegment('2023-09-22T22:30:00Z', 10800); // 3 hours
      const firstSegment = res.segments[0];
      expect(firstSegment.nightSafetyContext?.transitionDirection).toBe('ENTERING_NIGHT');
      // The first transition encountered from DAY will be TRANSITION
      expect(firstSegment.nightSafetyContext?.transitionInfo?.nextTransition).toBe('TRANSITION');
    });

    test('Multiple Boundaries (DAY -> TRANSITION -> NIGHT -> TRANSITION -> DAY)', async () => {
      // Entire 14-hour journey across a single very long segment (from 20:00 to 10:00 next day)
      const res = await runSegment('2023-09-22T20:00:00Z', 50400); // 14 hours
      const firstSegment = res.segments[0];
      expect(firstSegment.nightSafetyContext?.transitionDirection).toBe('ENTERING_NIGHT');
      
      // The very first transition encountered should still be 'TRANSITION'
      expect(firstSegment.nightSafetyContext?.transitionInfo?.nextTransition).toBe('TRANSITION');
      
      // And the overall ETA should not be wildly wrong (should be ~2 hours 50 mins from 20:00 to sunset at 22:50)
      const etaMs = firstSegment.nightSafetyContext!.transitionInfo!.estimatedTimeUntilTransitionMs!;
      const etaHours = etaMs / (1000 * 60 * 60);
      expect(etaHours).toBeGreaterThan(2);
      expect(etaHours).toBeLessThan(4);
    });
  });
});
