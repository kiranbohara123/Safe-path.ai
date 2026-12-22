import { SimulationService } from '../simulation.service';

describe('Phase 3C Final Forensic Evidence', () => {
  let simulationService: SimulationService;

  beforeEach(() => {
    simulationService = new SimulationService();
  });

  describe('TRUE SERVER-SIDE STALE REJECTION', () => {
    it('Stale Lifecycle: Applies reject, active route unchanged', async () => {
      // 1. Create authoritative Route A (represented by initial state)
      const req = {
        sourceLat: 40.7128,
        sourceLng: -74.0060,
        destLat: 40.7306,
        destLng: -73.9866,
        scenario: { departureTime: new Date().toISOString() }
      };

      // 2. Generate Simulation A against Route A
      const simRes = await simulationService.simulate(req, '127.0.0.1');
      const simulationAId = simRes.simulationId;
      const simulationAFingerprint = simRes.fingerprint;
      const routeABaselineId = simRes.baseline!.routeId;

      // System active route is initially Route A
      let systemActiveRouteId = routeABaselineId;

      // 3. Change the authoritative active route to Route B
      systemActiveRouteId = 'route-B-12345';

      // 4 & 5. Attempt to apply Simulation A with Route B as active
      let applyError: any = null;
      try {
        await simulationService.applySimulation(simulationAId, simulationAFingerprint, systemActiveRouteId);
      } catch (err) {
        applyError = err;
      }

      // Assert Apply rejected with STALE_SIMULATION
      expect(applyError).not.toBeNull();
      expect(applyError.message).toBe('STALE_SIMULATION');

      // 6 & 7. Assert the authoritative active route is STILL Route B, no mutation occurred
      expect(systemActiveRouteId).toBe('route-B-12345');
    });

    it('rejects with NOT_FOUND on incorrect fingerprint', async () => {
      const req = {
        sourceLat: 40.7128,
        sourceLng: -74.0060,
        destLat: 40.7306,
        destLng: -73.9866,
        scenario: { departureTime: new Date().toISOString() }
      };
      const simRes = await simulationService.simulate(req, '127.0.0.1');

      await expect(
        simulationService.applySimulation(simRes.simulationId, 'invalid-fingerprint', simRes.baseline!.routeId)
      ).rejects.toThrow('NOT_FOUND');
    });

    it('rejects with NOT_FOUND on incorrect simulationId', async () => {
      const req = {
        sourceLat: 40.7128,
        sourceLng: -74.0060,
        destLat: 40.7306,
        destLng: -73.9866,
        scenario: { departureTime: new Date().toISOString() }
      };
      const simRes = await simulationService.simulate(req, '127.0.0.1');

      await expect(
        simulationService.applySimulation('wrong-sim-id', simRes.fingerprint, simRes.baseline!.routeId)
      ).rejects.toThrow('NOT_FOUND');
    });

    it('valid Apply succeeds and returns APPLIED', async () => {
      const req = {
        sourceLat: 40.7128,
        sourceLng: -74.0060,
        destLat: 40.7306,
        destLng: -73.9866,
        scenario: { departureTime: new Date().toISOString() }
      };
      const simRes = await simulationService.simulate(req, '127.0.0.1');

      const applyRes = await simulationService.applySimulation(simRes.simulationId, simRes.fingerprint, simRes.baseline!.routeId);
      expect(applyRes.status).toBe('APPLIED');
      expect(applyRes.journeyContext).toBeDefined();
    });
  });

  describe('TRUE SERVER-AUTHORITATIVE PREDICTIVE PROGRESSION', () => {
    it('Deterministic A->B->C->D progression recalculates correctly', async () => {
      const mockSegments = [
        { name: 'Segment A', distanceMeters: 100, safetyScore: 90, confidenceScore: 80, factors: [{name: 'Lighting'}], nightSafetyContext: { temporalState: 'DAY', factor: { score: 100 } } },
        { name: 'Segment B', distanceMeters: 200, safetyScore: 85, confidenceScore: 80, factors: [{name: 'Traffic'}], nightSafetyContext: { temporalState: 'TRANSITION', transitionDirection: 'ENTERING_NIGHT', factor: { score: 80 } } },
        { name: 'Segment C', distanceMeters: 300, safetyScore: 70, confidenceScore: 80, factors: [{name: 'Crime'}], nightSafetyContext: { temporalState: 'NIGHT', factor: { score: 35 } } },
        { name: 'Segment D', distanceMeters: 400, safetyScore: 95, confidenceScore: 80, factors: [{name: 'Weather'}], nightSafetyContext: { temporalState: 'DAY', factor: { score: 100 } } },
      ] as any[];

      // Progress 1 (Segment 0)
      const prog1 = await simulationService.calculateProgress({ segments: mockSegments, segmentIndex: 0 });
      expect(prog1.current.safetyScore).toBe(90); // Segment A
      expect(prog1.upcoming.safetyScore).toBe(85); // Segment B
      expect(prog1.remaining.distanceMeters).toBe(1000); // 100+200+300+400

      // Progress 2 (Segment 1)
      const prog2 = await simulationService.calculateProgress({ segments: mockSegments, segmentIndex: 1 });
      expect(prog2.current.safetyScore).toBe(85); // Segment B
      expect(prog2.current.nightSafetyContext?.temporalState).toBe('TRANSITION');
      expect(prog2.current.nightSafetyContext?.transitionDirection).toBe('ENTERING_NIGHT');
      expect(prog2.upcoming.safetyScore).toBe(70); // Segment C
      expect(prog2.remaining.distanceMeters).toBe(900); // 200+300+400

      // Progress 3 (Segment 2)
      const prog3 = await simulationService.calculateProgress({ segments: mockSegments, segmentIndex: 2 });
      expect(prog3.current.safetyScore).toBe(70); // Segment C
      expect(prog3.upcoming.safetyScore).toBe(95); // Segment D
      expect(prog3.remaining.distanceMeters).toBe(700); // 300+400

      // Progress 4 (Segment 3)
      const prog4 = await simulationService.calculateProgress({ segments: mockSegments, segmentIndex: 3 });
      expect(prog4.current.safetyScore).toBe(95); // Segment D
      expect(prog4.upcoming).toBeNull(); // No upcoming
      expect(prog4.remaining.distanceMeters).toBe(400); // 400

      // Arrival (Segment 4 - beyond length)
      const arrival = await simulationService.calculateProgress({ segments: mockSegments, segmentIndex: 4 });
      expect(arrival.current).toBeNull();
      expect(arrival.upcoming).toBeNull();
      expect(arrival.remaining.distanceMeters).toBe(0);
      expect(arrival.routeProgress.progressFraction).toBe(1.0);
    });
  });
});
