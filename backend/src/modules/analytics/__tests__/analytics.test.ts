import request from 'supertest';
import { app } from '../../../app';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { User, Role } from '../../users/user.model';
import { Incident } from '../../incidents/incident.model';
import { Trip } from '../../trips/trip.model';

let mongoServer: MongoMemoryServer;
let adminToken: string;
let userToken: string;
let userId: string;

describe('Analytics Module', () => {
  jest.setTimeout(30000);
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(mongoServer.getUri());
    }

    await User.deleteMany({});
    await Incident.deleteMany({});
    await Trip.deleteMany({});

    // Normal User
    const res = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Test',
      lastName: 'User',
      email: 'user@example.com',
      password: 'Password123!',
      phoneNumber: '+1234567890',
    });
    userToken = res.body.accessToken;
    userId = res.body.data.user.id;

    // Admin User
    const adminUser = await User.create({
      firstName: 'Admin',
      lastName: 'User',
      email: 'admin@example.com',
      password: 'Password123!',
      role: Role.ADMIN,
    });
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@example.com',
      password: 'Password123!',
    });
    adminToken = loginRes.body.accessToken;

    // Create some data
    await Incident.create([
      {
        reporter: userId,
        type: 'harassment',
        description: 'Test incident 1',
        location: { type: 'Point', coordinates: [-122.4194, 37.7749] },
        address: '123 Market St',
        status: 'active',
      },
      {
        reporter: userId,
        type: 'poor_lighting',
        description: 'Test incident 2',
        location: { type: 'Point', coordinates: [-122.4195, 37.7750] },
        address: '123 Market St',
        status: 'active',
      },
      {
        reporter: userId,
        type: 'suspicious_activity',
        description: 'Test incident 3',
        location: { type: 'Point', coordinates: [-122.4196, 37.7751] },
        address: '456 Mission St',
        status: 'active',
      },
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('should fetch user dashboard analytics', async () => {
    const res = await request(app)
      .get('/api/v1/analytics/dashboard')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data).toHaveProperty('stats');
    expect(res.body.data.stats).toHaveProperty('totalTrips');
  });

  it('should restrict city analytics to admin/moderators', async () => {
    await request(app)
      .get('/api/v1/analytics/city')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);
  });

  it('should allow admin to fetch city analytics', async () => {
    const res = await request(app)
      .get('/api/v1/analytics/city')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.totalIncidents).toBe(3);
  });

  it('should fetch admin dashboard statistics', async () => {
    const res = await request(app)
      .get('/api/v1/analytics/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.users.total).toBe(2);
    expect(res.body.data.users.dau).toBeGreaterThanOrEqual(1); // Because they just logged in
    expect(res.body.data.incidents.total).toBe(3);
  });

  it('should aggregate most dangerous roads', async () => {
    const res = await request(app)
      .get('/api/v1/analytics/dangerous-roads')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.dangerousRoads).toBeInstanceOf(Array);
    
    // 123 Market St should be the top dangerous road with 2 incidents
    const topRoad = res.body.data.dangerousRoads[0];
    expect(topRoad.address).toBe('123 Market St');
    expect(topRoad.incidentCount).toBe(2);
  });
});
