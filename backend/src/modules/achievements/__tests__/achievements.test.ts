import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../../../app';
import { User, Role } from '../../users/user.model';
import { Achievement } from '../achievement.model';
import { UserAchievement } from '../user-achievement.model';

let mongoServer: MongoMemoryServer;
let token: string;
let adminToken: string;

describe('Achievements Module', () => {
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
    await Achievement.deleteMany({});
    await UserAchievement.deleteMany({});
    
    const res = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Achieve',
      lastName: 'Tester',
      email: 'achievetester@example.com',
      password: 'Password123!',
    });
    token = res.body.accessToken;

    // Create an admin user for creating achievements
    await User.create({
      firstName: 'Admin',
      lastName: 'Tester',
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

  it('should allow admin to create achievement', async () => {
    const res = await request(app)
      .post('/api/v1/achievements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'First Trip',
        description: 'Completed your first trip',
        points: 50,
        criteria: {
          type: 'SAFE_TRIPS',
          threshold: 1,
        },
      })
      .expect(201);

    expect(res.body.status).toBe('success');
    expect(res.body.data.achievement.name).toBe('First Trip');
  });

  it('should prevent non-admin from creating achievement', async () => {
    await request(app)
      .post('/api/v1/achievements')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'First Trip',
        description: 'Completed your first trip',
        points: 50,
        criteria: {
          type: 'SAFE_TRIPS',
          threshold: 1,
        },
      })
      .expect(403);
  });

  it('should allow user to unlock achievement', async () => {
    const achievement = await Achievement.create({
      name: 'First Trip',
      description: 'Completed your first trip',
      points: 50,
      criteria: {
        type: 'SAFE_TRIPS',
        threshold: 1,
      },
    });

    const res = await request(app)
      .post('/api/v1/achievements/award')
      .set('Authorization', `Bearer ${token}`)
      .send({
        achievementId: achievement._id,
      })
      .expect(201);

    expect(res.body.status).toBe('success');
    expect(res.body.data.userAchievement.achievement.toString()).toBe(achievement._id.toString());
  });

  it('should not allow duplicate unlocks', async () => {
    const achievement = await Achievement.create({
      name: 'First Trip',
      description: 'Completed your first trip',
      points: 50,
      criteria: {
        type: 'SAFE_TRIPS',
        threshold: 1,
      },
    });

    await request(app)
      .post('/api/v1/achievements/award')
      .set('Authorization', `Bearer ${token}`)
      .send({ achievementId: achievement._id })
      .expect(201);

    await request(app)
      .post('/api/v1/achievements/award')
      .set('Authorization', `Bearer ${token}`)
      .send({ achievementId: achievement._id })
      .expect(400); // Bad Request because already unlocked
  });
});
