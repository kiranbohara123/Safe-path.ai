import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../../../app';
import { User } from '../../users/user.model';
import { SosEvent } from '../sos.model';

let mongoServer: MongoMemoryServer;
let token: string;
let adminToken: string;
let sosId: string;

describe('SOS Module', () => {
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
    await User.deleteMany({});
    await SosEvent.deleteMany({});
    
    // Normal User
    const res = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Sos',
      lastName: 'User',
      email: 'sos@example.com',
      password: 'Password123!',
    });
    token = res.body.accessToken;

    // Admin User
    const adminUser = await User.create({
      firstName: 'Admin',
      lastName: 'User',
      email: 'admin@example.com',
      password: 'Password123!',
      role: 'admin',
    });
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@example.com',
      password: 'Password123!',
    });
    adminToken = loginRes.body.accessToken;
  });

  it('should trigger SOS and create timeline', async () => {
    const res = await request(app)
      .post('/api/v1/sos')
      .set('Authorization', `Bearer ${token}`)
      .send({
        latitude: 40.7128,
        longitude: -74.006,
        batteryLevel: 85,
      })
      .expect(201);

    expect(res.body.status).toBe('success');
    expect(res.body.data.sos).toHaveProperty('location');
    expect(res.body.data.sos.timeline).toBeDefined();
    expect(res.body.data.sos.timeline.length).toBe(1);
    expect(res.body.data.sos.timeline[0].event).toBe('SOS Triggered');
    
    sosId = res.body.data.sos._id;
  });

  it('should add a timeline event to active SOS', async () => {
    // Manually trigger SOS to get sosId if not already set or for isolation
    const triggerRes = await request(app)
      .post('/api/v1/sos')
      .set('Authorization', `Bearer ${token}`)
      .send({ latitude: 40.7128, longitude: -74.0060 });
    sosId = triggerRes.body.data.sos._id;

    const res = await request(app)
      .post(`/api/v1/sos/${sosId}/timeline`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        event: 'Police Dispatched',
        description: 'Local authorities notified.',
      })
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.sos.timeline.length).toBe(2);
    expect(res.body.data.sos.timeline[1].event).toBe('Police Dispatched');
  });

  it('should resolve an active SOS and push timeline event', async () => {
    const triggerRes = await request(app)
      .post('/api/v1/sos')
      .set('Authorization', `Bearer ${token}`)
      .send({ latitude: 40.7128, longitude: -74.0060 });
    sosId = triggerRes.body.data.sos._id;

    const res = await request(app)
      .patch(`/api/v1/sos/${sosId}/resolve`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.sos.status).toBe('resolved');
    expect(res.body.data.sos.timeline.length).toBe(2);
    expect(res.body.data.sos.timeline[1].event).toBe('SOS Resolved');
  });

  it('admin should fetch active SOS', async () => {
    await request(app)
      .post('/api/v1/sos')
      .set('Authorization', `Bearer ${token}`)
      .send({
        latitude: 40.7128,
        longitude: -74.0060,
      });

    const res = await request(app)
      .get('/api/v1/sos/active')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.sosEvents.length).toBe(1);
  });
});
