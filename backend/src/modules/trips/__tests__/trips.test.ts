import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../../../app';
import { User } from '../../users/user.model';
import { Trip } from '../trip.model';

let mongoServer: MongoMemoryServer;
let token: string;

describe('Trips Module', () => {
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
    await Trip.deleteMany({});
    const res = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Trip',
      lastName: 'User',
      email: 'trip@example.com',
      password: 'Password123!',
    });
    token = res.body.accessToken;
  });

  it('should start a new trip', async () => {
    const res = await request(app)
      .post('/api/v1/trips')
      .set('Authorization', `Bearer ${token}`)
      .send({
        originAddress: 'Home',
        originCoordinates: [-74.0060, 40.7128],
        destAddress: 'Work',
        destCoordinates: [-73.9855, 40.7580],
        distance: '5 km',
        duration: '15 mins',
        safetyScore: 90,
      })
      .expect(201);

    expect(res.body.status).toBe('success');
    expect(res.body.data.trip.status).toBe('ongoing');
  });

  it('should fetch user trips', async () => {
    await request(app)
      .post('/api/v1/trips')
      .set('Authorization', `Bearer ${token}`)
      .send({
        originAddress: 'Home',
        originCoordinates: [-74.0060, 40.7128],
        destAddress: 'Work',
        destCoordinates: [-73.9855, 40.7580],
        distance: '5 km',
        duration: '15 mins',
        safetyScore: 90,
      });

    const res = await request(app)
      .get('/api/v1/trips')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.trips.length).toBe(1);
  });
});
