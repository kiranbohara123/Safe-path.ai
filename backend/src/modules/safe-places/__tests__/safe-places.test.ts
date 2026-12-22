import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../../../app';
import { User, Role } from '../../users/user.model';
import { SafePlace, SafePlaceType } from '../safe-place.model';

let mongoServer: MongoMemoryServer;
let adminToken: string;

describe('Safe Places Module', () => {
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
    
    // Admin User
    await User.create({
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
  });

  it('admin should add a safe place', async () => {
    const res = await request(app)
      .post('/api/v1/safe-places')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'City Hospital',
        type: SafePlaceType.HOSPITAL,
        address: '123 Main St',
        longitude: -74.0060,
        latitude: 40.7128,
      })
      .expect(201);

    expect(res.body.status).toBe('success');
    expect(res.body.data.place.name).toBe('City Hospital');
  });

  it('should find nearby safe places', async () => {
    await request(app)
      .post('/api/v1/safe-places')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'City Hospital',
        type: SafePlaceType.HOSPITAL,
        address: '123 Main St',
        longitude: -74.0060,
        latitude: 40.7128,
      });
    
    // Manually verify it using mongoose
    await SafePlace.updateOne({ name: 'City Hospital' }, { isVerified: true });

    const res = await request(app)
      .get('/api/v1/safe-places/nearby?lng=-74.0065&lat=40.7120&distance=5000')
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.places.length).toBe(1);
    expect(res.body.data.places[0].name).toBe('City Hospital');
  });
});
