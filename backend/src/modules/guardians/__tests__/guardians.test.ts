import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../../../app';
import { User } from '../../users/user.model';
import { Guardian } from '../guardian.model';

let mongoServer: MongoMemoryServer;
let token: string;

describe('Guardians Module', () => {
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
    await Guardian.deleteMany({});
    const res = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Guardian',
      lastName: 'Tester',
      email: 'guardiantester@example.com',
      password: 'Password123!',
    });
    token = res.body.accessToken;
  });

  it('should add a new guardian', async () => {
    const res = await request(app)
      .post('/api/v1/guardians')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Dad',
        relationship: 'Father',
        phone: '1112223333',
        email: 'dad@example.com',
      })
      .expect(201);

    expect(res.body.status).toBe('success');
    expect(res.body.data.guardian.name).toBe('Dad');
    expect(res.body.data.guardian.shareToken).toBeDefined();
  });

  it('should get all guardians', async () => {
    await request(app)
      .post('/api/v1/guardians')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Dad',
        relationship: 'Father',
        phone: '1112223333',
      });

    const res = await request(app)
      .get('/api/v1/guardians')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.results).toBe(1);
  });
});
