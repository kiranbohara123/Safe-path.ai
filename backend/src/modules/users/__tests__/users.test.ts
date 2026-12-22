import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../../../app';
import { User } from '../user.model';

let mongoServer: MongoMemoryServer;
let token: string;

describe('Users Module', () => {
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
      firstName: 'Test',
      lastName: 'User',
      email: 'test@example.com',
      password: 'Password123!',
    });
    token = res.body.accessToken;
  });

  it('should get current user profile', async () => {
    const res = await request(app)
      .get('/api/v1/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.user.email).toBe('test@example.com');
  });

  it('should add an emergency contact', async () => {
    const res = await request(app)
      .post('/api/v1/users/emergency-contacts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Jane Doe',
        phone: '1234567890',
        relation: 'Sister',
      })
      .expect(201);

    expect(res.body.status).toBe('success');
    expect(res.body.data.emergencyContacts.length).toBe(1);
    expect(res.body.data.emergencyContacts[0].name).toBe('Jane Doe');
  });
});
