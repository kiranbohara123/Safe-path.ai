import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../../../app';
import { User } from '../../users/user.model';
import { SavedLocation, SavedLocationType } from '../saved-location.model';

let mongoServer: MongoMemoryServer;
let token: string;

describe('Saved Locations Module', () => {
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
    await SavedLocation.deleteMany({});
    
    const res = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Location',
      lastName: 'User',
      email: 'location@example.com',
      password: 'Password123!',
    });
    token = res.body.accessToken;
  });

  it('should add a saved location', async () => {
    const res = await request(app)
      .post('/api/v1/saved-locations')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'My Home',
        type: SavedLocationType.HOME,
        address: '123 Fake St',
        longitude: -74.0060,
        latitude: 40.7128,
      })
      .expect(201);

    expect(res.body.status).toBe('success');
    expect(res.body.data.location.name).toBe('My Home');
  });

  it('should get saved locations', async () => {
    await request(app)
      .post('/api/v1/saved-locations')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'My Home',
        type: SavedLocationType.HOME,
        address: '123 Fake St',
        longitude: -74.0060,
        latitude: 40.7128,
      });

    const res = await request(app)
      .get('/api/v1/saved-locations')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.locations.length).toBe(1);
    expect(res.body.data.locations[0].name).toBe('My Home');
  });
});
