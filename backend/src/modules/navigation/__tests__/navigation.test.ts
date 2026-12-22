import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../../../app';
import { User } from '../../users/user.model';

jest.mock('@googlemaps/google-maps-services-js', () => ({
  Client: jest.fn().mockImplementation(() => ({
    directions: jest.fn().mockResolvedValue({
      data: {
        routes: [{
          overview_polyline: { points: 'mock_encoded_polyline' },
          legs: [{
            start_location: { lat: 40.7128, lng: -74.0060 },
            end_location: { lat: 40.7580, lng: -73.9855 },
            duration: { value: 600, text: '10 mins' },
            distance: { value: 1000, text: '1 km' }
          }]
        }]
      }
    })
  }))
}));

let mongoServer: MongoMemoryServer;
let token: string;

describe('Navigation Module', () => {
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
    const res = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Nav',
      lastName: 'User',
      email: 'nav@example.com',
      password: 'Password123!',
    });
    token = res.body.accessToken;
  });

  it('should return a safe route', async () => {
    const res = await request(app)
      .post('/api/v1/navigation/route')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sourceLat: 40.7128,
        sourceLng: -74.0060,
        destLat: 40.7580,
        destLng: -73.9855,
      })
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.routes).toBeDefined();
    expect(Array.isArray(res.body.data.routes)).toBeTruthy();
  });
});
