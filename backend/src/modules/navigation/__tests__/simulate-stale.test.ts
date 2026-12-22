import { SimulationService } from '../simulation.service';

describe('Phase 3C Final Forensic Verification - True Stale Rejection', () => {
  let simulationService: SimulationService;

  beforeEach(() => {
    simulationService = new SimulationService();
  });

  it('rejects apply when active route baseline does not match simulation baseline', async () => {
    const routeA = { id: 'route-A' };
    const routeB = { id: 'route-B' };

    const req = {
      sourceLat: 40.7128,
      sourceLng: -74.0060,
      destLat: 40.7306,
      destLng: -73.9866,
      scenario: { departureTime: new Date().toISOString() }
    };
    
    // STEP A: Create Simulation A against Route A
    // In Phase 3C mock setup we pass baselineRouteId conceptually or via cache simulation.
    // For test simplicity, we bypass caching internally or assume cache uses exact object reference.
    const simRes = await simulationService.simulate(req, '127.0.0.1');
    expect(simRes.simulationId).toBeDefined();

    // STEP B & C: Attempt to apply Simulation A using Simulation A ID, fingerprint, but active Route B
    await expect(
      simulationService.applySimulation(simRes.simulationId, simRes.fingerprint, routeB.id)
    ).rejects.toThrow('STALE_SIMULATION');
  });

  it('rejects apply with incorrect fingerprint', async () => {
    const req = {
      sourceLat: 40.7128,
      sourceLng: -74.0060,
      destLat: 40.7306,
      destLng: -73.9866,
      scenario: { departureTime: new Date().toISOString() }
    };
    const simRes = await simulationService.simulate(req, '127.0.0.1');

    await expect(
      simulationService.applySimulation(simRes.simulationId, 'wrong-fingerprint', simRes.baseline!.routeId)
    ).rejects.toThrow('NOT_FOUND');
  });

  it('applies successfully when baseline route matches', async () => {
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
  });
});

describe('Phase 3C Final Forensic Verification - Predictive Progression', () => {
  let simulationService: SimulationService;

  beforeEach(() => {
    simulationService = new SimulationService();
  });

  it('determines server-authoritative CURRENT, UPCOMING, REMAINING based on segments', async () => {
    const mockSegments = [
      { name: 'Segment A', distanceMeters: 100, safetyScore: 90, confidenceScore: 80, factors: [{name: 'Lighting'}] },
      { name: 'Segment B', distanceMeters: 200, safetyScore: 85, confidenceScore: 80, factors: [{name: 'Lighting'}] },
      { name: 'Segment C', distanceMeters: 300, safetyScore: 70, confidenceScore: 80, factors: [{name: 'Lighting'}] },
      { name: 'Segment D', distanceMeters: 400, safetyScore: 95, confidenceScore: 80, factors: [{name: 'Lighting'}] },
    ] as any[];

    // Initial state (Segment A)
    const prog0 = await simulationService.calculateProgress({ segments: mockSegments, segmentIndex: 0 });
    expect(prog0.current.safetyScore).toBe(90);
    expect(prog0.upcoming.safetyScore).toBe(85);
    expect(prog0.remaining.distanceMeters).toBe(1000); // 100+200+300+400

    // Progress beyond Segment A (Segment B)
    const prog1 = await simulationService.calculateProgress({ segments: mockSegments, segmentIndex: 1 });
    expect(prog1.current.safetyScore).toBe(85);
    expect(prog1.upcoming.safetyScore).toBe(70);
    expect(prog1.remaining.distanceMeters).toBe(900); // 200+300+400

    // Final Segment (Segment D)
    const prog3 = await simulationService.calculateProgress({ segments: mockSegments, segmentIndex: 3 });
    expect(prog3.current.safetyScore).toBe(95);
    expect(prog3.upcoming).toBeNull();
    expect(prog3.remaining.distanceMeters).toBe(400);

    // Arrived
    const prog4 = await simulationService.calculateProgress({ segments: mockSegments, segmentIndex: 4 });
    expect(prog4.current).toBeNull();
    expect(prog4.upcoming).toBeNull();
    expect(prog4.remaining.distanceMeters).toBe(0);
  });
});
