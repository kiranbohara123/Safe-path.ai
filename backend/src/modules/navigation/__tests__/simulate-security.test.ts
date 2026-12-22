import request from 'supertest';
import { app } from '../../../app';

describe('Simulation Security & Constraints', () => {
  it('Should reject invalid coordinates', async () => {
    const res = await request(app)
      .post('/api/v1/navigation/simulate')
      .send({
        sourceLat: 200, // Invalid latitude
        sourceLng: -74.0060,
        destLat: 40.7306,
        destLng: -73.9866,
        scenario: { departureTime: '2026-09-11T23:00:00.000Z' }
      });

    expect(res.status).toBe(400);
  });

  it('Should reject unsupported scenario types', async () => {
    const res = await request(app)
      .post('/api/v1/navigation/simulate')
      .send({
        sourceLat: 40.7128,
        sourceLng: -74.0060,
        destLat: 40.7306,
        destLng: -73.9866,
        scenario: { departureTime: 'unsupported_magic_string' } // Invalid datetime
      });

    expect(res.status).toBe(400);
  });

  it('Should validate apply request fingerprint', async () => {
    const res = await request(app)
      .post('/api/v1/navigation/simulate/apply')
      .send({
        simulationId: '123',
        fingerprint: '', // Invalid, required
        baselineRouteId: 'route-abc'
      });

    expect(res.status).toBe(400);
  });
});
