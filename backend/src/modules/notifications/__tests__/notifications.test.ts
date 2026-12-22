import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../../../app';
import { User } from '../../users/user.model';
import { Notification } from '../notification.model';

let mongoServer: MongoMemoryServer;
let token: string;
let userId: string;

describe('Notifications Module', () => {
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
    await Notification.deleteMany({});
    const res = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Notify',
      lastName: 'Tester',
      email: 'notifytester@example.com',
      password: 'Password123!',
    });
    token = res.body.accessToken;
    userId = res.body.data.user.id;
  });

  it('should get all notifications', async () => {
    await Notification.create({
      user: userId,
      title: 'Test Notification',
      message: 'This is a test notification',
      type: 'info',
    });

    const res = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.results).toBe(1);
    expect(res.body.unreadCount).toBe(1);
  });

  it('should mark all notifications as read', async () => {
    await Notification.create({
      user: userId,
      title: 'Test',
      message: 'Test',
      type: 'info',
    });

    await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const check = await Notification.findOne({ user: userId });
    expect(check?.read).toBe(true);
  });
});
