import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../../../app';
import { User, Role } from '../../users/user.model';
import { RefreshToken } from '../refresh-token.model';
import { Otp } from '../otp.model';

jest.setTimeout(600000); // 10 minutes for MongoDB download

let mongoServer: MongoMemoryServer;

describe('Auth Module Integration Tests', () => {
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
    await RefreshToken.deleteMany({});
    await Otp.deleteMany({});
  });

  const testUser = {
    firstName: 'John',
    lastName: 'Doe',
    email: 'john@example.com',
    password: 'Password123!',
  };

  describe('POST /api/v1/auth/register', () => {
    it('should register a new user successfully', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send(testUser)
        .expect(201);

      expect(res.body.status).toBe('success');
      expect(res.body.accessToken).toBeDefined();
      expect(res.body.refreshToken).toBeDefined();
      expect(res.body.data.user.email).toBe(testUser.email);
      expect(res.body.data.user.role).toBe(Role.USER);
    });

    it('should fail if email is already registered', async () => {
      await request(app).post('/api/v1/auth/register').send(testUser).expect(201);
      
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send(testUser)
        .expect(400);

      expect(res.body.status).toBe('error');
      expect(res.body.message).toMatch(/registered/i);
    });
  });

  describe('POST /api/v1/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/v1/auth/register').send(testUser);
    });

    it('should login successfully with correct credentials', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password,
        })
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.accessToken).toBeDefined();
    });

    it('should fail with incorrect password', async () => {
      await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: testUser.email,
          password: 'WrongPassword1!',
        })
        .expect(401);
    });
  });

  describe('POST /api/v1/auth/refresh-token', () => {
    let refreshToken = '';

    beforeEach(async () => {
      const res = await request(app).post('/api/v1/auth/register').send(testUser);
      refreshToken = res.body.refreshToken;
    });

    it('should issue a new access token and refresh token', async () => {
      const res = await request(app)
        .post('/api/v1/auth/refresh-token')
        .send({ token: refreshToken })
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.accessToken).toBeDefined();
      expect(res.body.refreshToken).toBeDefined();
      expect(res.body.refreshToken).not.toBe(refreshToken); // rotated
    });
  });

  describe('POST /api/v1/auth/send-otp', () => {
    beforeEach(async () => {
      await request(app).post('/api/v1/auth/register').send(testUser);
    });

    it('should create an OTP and send an email', async () => {
      const res = await request(app)
        .post('/api/v1/auth/send-otp')
        .send({ email: testUser.email })
        .expect(200);

      expect(res.body.status).toBe('success');
      
      const otpDoc = await Otp.findOne({ email: testUser.email });
      expect(otpDoc).toBeTruthy();
      expect(otpDoc?.otp).toBeDefined();
    });
  });
});
