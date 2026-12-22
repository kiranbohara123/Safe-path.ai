import request from 'supertest';
import { app } from '../../../app';
import { User, Role } from '../../users/user.model';
import { Incident } from '../incident.model';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

jest.mock('../admission/observation-admission.service', () => ({
  ObservationAdmissionService: {
    evaluateAdmission: jest.fn().mockResolvedValue({
      isAdmitted: true,
      fingerprint: 'test-fingerprint',
      trustEvaluation: {
        trustScore: 0.5,
        reliabilityFlags: [],
        moderationState: 'pending',
      }
    }),
    finalizeAdmission: jest.fn().mockResolvedValue(undefined),
    rollbackAdmission: jest.fn().mockResolvedValue(undefined),
  }
}));

let mongoServer: MongoMemoryServer;
let token: string;
let adminToken: string;
let incidentId: string;
let userId: string;

describe('Incident Module', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(mongoServer.getUri());
    }

    await User.deleteMany({});
    await Incident.deleteMany({});

    // Normal User
    const res = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Test',
      lastName: 'User',
      email: 'testincident@example.com',
      password: 'Password123!',
      phoneNumber: '+1234567890',
    });
    token = res.body.accessToken;
    userId = res.body.data.user.id;

    // Admin User
    const adminUser = await User.create({
      firstName: 'Admin',
      lastName: 'User',
      email: 'adminincident@example.com',
      password: 'Password123!',
      role: Role.ADMIN,
    });
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'adminincident@example.com',
      password: 'Password123!',
    });
    adminToken = loginRes.body.accessToken;
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('should report a new incident', async () => {
    const res = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', 'test-incident-creation-key-123')
      .send({
        type: 'suspicious_activity',
        description: 'Someone is lurking around the corner.',
        longitude: -73.935242,
        latitude: 40.73061,
        address: '123 Test St',
        mediaUrls: ['https://cloudinary.com/test.jpg'],
      })
      .expect(201);

    expect(res.body.status).toBe('success');
    expect(res.body.data.incident).toHaveProperty('_id');
    expect(res.body.data.incident.status).toBe('active');
    
    incidentId = res.body.data.incident._id;
  });

  it('should add an upvote', async () => {
    const res = await request(app)
      .post(`/api/v1/incidents/${incidentId}/upvote`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.data.incident.upvotedBy.length).toBe(1);
    expect(res.body.data.incident.downvotedBy.length).toBe(0);
  });

  it('should toggle an upvote off', async () => {
    const res = await request(app)
      .post(`/api/v1/incidents/${incidentId}/upvote`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.data.incident.upvotedBy.length).toBe(0);
  });

  it('should add a downvote', async () => {
    const res = await request(app)
      .post(`/api/v1/incidents/${incidentId}/downvote`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.data.incident.upvotedBy.length).toBe(0);
    expect(res.body.data.incident.downvotedBy.length).toBe(1);
  });

  it('should swap downvote to upvote', async () => {
    const res = await request(app)
      .post(`/api/v1/incidents/${incidentId}/upvote`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.data.incident.upvotedBy.length).toBe(1);
    expect(res.body.data.incident.downvotedBy.length).toBe(0);
  });

  it('should add a comment', async () => {
    const res = await request(app)
      .post(`/api/v1/incidents/${incidentId}/comments`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        text: 'I saw this too! Stay safe.',
      })
      .expect(201);

    expect(res.body.data.incident.comments.length).toBe(1);
    expect(res.body.data.incident.comments[0].text).toBe('I saw this too! Stay safe.');
    expect(res.body.data.incident.comments[0].user).toHaveProperty('_id');
  });

  it('should fetch trending incidents', async () => {
    const res = await request(app)
      .get('/api/v1/incidents/trending')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.body.data.incidents.length).toBeGreaterThan(0);
    expect(res.body.data.incidents[0].upvoteCount).toBe(1); // 1 upvote from the previous test
  });

  it('admin should verify the incident', async () => {
    const res = await request(app)
      .patch(`/api/v1/incidents/${incidentId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isVerified: true })
      .expect(200);

    expect(res.body.data.incident.isVerified).toBe(true);
  });

  it('admin should moderate the incident to under_review', async () => {
    const res = await request(app)
      .patch(`/api/v1/incidents/${incidentId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'under_review' })
      .expect(200);

    expect(res.body.data.incident.status).toBe('under_review');
  });

  it('should hide under_review incidents from nearby query', async () => {
    const res = await request(app)
      .get('/api/v1/incidents/nearby?lng=-73.935242&lat=40.73061&distance=1000')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.body.data.incidents.length).toBe(0);
  });
});
