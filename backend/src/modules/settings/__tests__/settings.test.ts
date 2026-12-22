import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../../../app';
import { User } from '../../users/user.model';
import { UserSettings } from '../settings.model';

let mongoServer: MongoMemoryServer;
let token: string;

describe('Settings Module', () => {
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
    await UserSettings.deleteMany({});
    const res = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Settings',
      lastName: 'Tester',
      email: 'settingstester@example.com',
      password: 'Password123!',
    });
    token = res.body.accessToken;
  });

  it('should auto-create settings if not exist on GET', async () => {
    const res = await request(app)
      .get('/api/v1/settings')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.settings.darkMode).toBe(false);
  });

  it('should update settings', async () => {
    const res = await request(app)
      .patch('/api/v1/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        darkMode: true,
        defaultTransport: 'car',
      })
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.settings.darkMode).toBe(true);
    expect(res.body.data.settings.defaultTransport).toBe('car');
  });
});
