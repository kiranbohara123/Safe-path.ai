import request from 'supertest';
import { app } from '../../../app';
import { User, Role } from '../../users/user.model';
import { Incident } from '../incident.model';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

const store = new Map();

// We must mock the redisClient because we don't have a live Redis instance in this environment, 
// but we ARE testing the real ObservationAdmissionService logic (Idempotency, Rate Limiting, etc).
jest.mock('../../../config/redis', () => {
  return {
    redisClient: {
      on: jest.fn(),
      connect: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn().mockResolvedValue(undefined),
      isOpen: true,
      get: jest.fn(async (key) => store.get(key) || null),
      set: jest.fn(async (key, value, options) => {
        if (options && options.NX && store.has(key)) return null;
        store.set(key, value);
        return 'OK';
      }),
      del: jest.fn(async (key) => {
        store.delete(key);
        return 1;
      }),
      flushAll: jest.fn(async () => {
        store.clear();
        return 'OK';
      }),
      eval: jest.fn(async (script, options) => {
        // Simple mock of the Lua script for Rate Limiter
        const key = options.keys[0];
        const current = (store.get(key) || 0) + 1;
        store.set(key, current);
        return current;
      })
    },
    connectRedis: jest.fn().mockResolvedValue(undefined)
  };
});

import { redisClient } from '../../../config/redis';

let mongoServer: MongoMemoryServer;
let token: string;
let incidentId: string;

describe('Incident Module - Integration (REAL Admission)', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(mongoServer.getUri());
    }

    await User.deleteMany({});
    await Incident.deleteMany({});
    await redisClient.flushAll();

    // Normal User
    const res = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Integration',
      lastName: 'User',
      email: 'integration@example.com',
      password: 'Password123!',
      phoneNumber: '+1987654321',
    });
    token = res.body.accessToken;
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('should report a new incident using the REAL ObservationAdmissionService', async () => {
    const res = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', 'integration-key-real-admission-1')
      .send({
        type: 'suspicious_activity',
        description: 'Real admission test incident.',
        longitude: -73.935242,
        latitude: 40.73061,
        address: '123 Real St',
        mediaUrls: [],
      })
      .expect(201);

    expect(res.body.status).toBe('success');
    incidentId = res.body.data.incident._id;
    
    // Check real Trust Engine fingerprint output from DB (stripped from API response)
    const savedIncident = await Incident.findById(incidentId);
    expect(savedIncident?.fingerprint).toBeDefined();
    // Default base trust is 0.5 without prior history
    expect(savedIncident?.confidenceScore).toBe(0.5);
  });

  it('should fail with 409 Conflict when submitting same Idempotency-Key with different payload', async () => {
    const res = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', 'integration-key-real-admission-1')
      .send({
        type: 'harassment', // Changed payload
        description: 'Real admission test incident.',
        longitude: -73.935242,
        latitude: 40.73061,
        address: '123 Real St',
        mediaUrls: [],
      })
      .expect(409); // Conflict

    expect(res.body.status).toBe('error');
    expect(res.body.message).toContain('different canonical request');
  });

  it('should return 200 OK from cache when submitting EXACT SAME payload and key', async () => {
    const res = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', 'integration-key-real-admission-1')
      .send({
        type: 'suspicious_activity',
        description: 'Real admission test incident.',
        longitude: -73.935242,
        latitude: 40.73061,
        address: '123 Real St',
        mediaUrls: [],
      })
      .expect(200); // 200 OK because it returns cached result

    expect(res.body.status).toBe('success');
    expect(res.body.data.replayed).toBe(true); // Returns replay success
  });
});
