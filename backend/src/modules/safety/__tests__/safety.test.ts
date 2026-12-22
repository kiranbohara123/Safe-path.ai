import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../../../app';
import { User } from '../../users/user.model';
import { SafePlace, SafePlaceType } from '../../safe-places/safe-place.model';
import { SosEvent } from '../../sos/sos.model';

let mongoServer: MongoMemoryServer;
let token: string;

describe('Safety Engine Module', () => {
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
    await SafePlace.deleteMany({});
    await SosEvent.deleteMany({});
    
    const res = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Safety',
      lastName: 'User',
      email: 'safety@example.com',
      password: 'Password123!',
    });
    token = res.body.accessToken;
  });

  it('should analyze a single location correctly', async () => {
    // Add some safe places near Times Square
    await SafePlace.create({
      name: 'Times Square Police',
      type: SafePlaceType.POLICE,
      address: '123 TS',
      location: { type: 'Point', coordinates: [-73.9855, 40.7580] }, // lng, lat
      isVerified: true
    });

    const res = await request(app)
      .post('/api/v1/safety/analyze/location')
      .set('Authorization', `Bearer ${token}`)
      .send({
        latitude: 40.7580,
        longitude: -73.9855,
      })
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.analysis).toBeDefined();
    expect(res.body.data.analysis.safetyScore).toBeGreaterThan(0);
    expect(res.body.data.analysis.riskLevel).toBeDefined();
    expect(res.body.data.analysis.factors.length).toBeGreaterThan(0);
  });

  it('should analyze a route correctly', async () => {
    const res = await request(app)
      .post('/api/v1/safety/analyze/route')
      .set('Authorization', `Bearer ${token}`)
      .send({
        coordinates: [
          [-74.0060, 40.7128], // start
          [-73.9855, 40.7580], // end
        ]
      })
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.analysis).toBeDefined();
    expect(res.body.data.analysis.routeQualityScore).toBeGreaterThanOrEqual(0);
  });
});
