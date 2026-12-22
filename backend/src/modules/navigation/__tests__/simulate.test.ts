import request from 'supertest';
import { app } from '../../../app'; // Adjust path if needed
import { SimulationService } from '../simulation.service';

jest.mock('../simulation.service');

describe('Simulation Controller Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('POST /api/v1/navigation/simulate should return 200 with simulated data', async () => {
    (SimulationService.prototype.simulate as jest.Mock).mockResolvedValue({
      scenarioStatus: 'SUCCESS',
      baseline: { safety: { score: 80 } },
      scenario: { safety: { score: 70 } },
      differences: [],
      roadLevelDiff: null,
      explanations: [],
      limitations: [],
      simulationId: 'sim-123',
      fingerprint: 'fp-123',
      generatedAt: new Date().toISOString()
    });

    (SimulationService.prototype.applySimulation as jest.Mock).mockResolvedValue({
      status: 'APPLIED',
      journeyContext: {},
      simulationId: 'sim-123'
    });

    const res = await request(app)
      .post('/api/v1/navigation/simulate')
      .send({
        sourceLat: 40.7128,
        sourceLng: -74.0060,
        destLat: 40.7306,
        destLng: -73.9866,
        scenario: { departureTime: '2026-09-11T23:00:00.000Z' }
      });

    expect(res.status).toBe(200);
    expect(res.body.data.simulationId).toBe('sim-123');
  });

  it('POST /api/v1/navigation/simulate/apply should return 200', async () => {
    const res = await request(app)
      .post('/api/v1/navigation/simulate/apply')
      .send({
        simulationId: 'sim-123',
        fingerprint: 'test-fingerprint',
        baselineRouteId: 'route-abc'
      });

    expect(res.status).toBe(200);
    expect(res.body.data.simulationId).toBe('sim-123');
  });
});
