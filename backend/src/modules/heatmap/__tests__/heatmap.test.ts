import request from 'supertest';
import { app } from '../../../app';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { User } from '../../users/user.model';
import { Incident } from '../../incidents/incident.model';
import { SosEvent } from '../../sos/sos.model';

let mongoServer: MongoMemoryServer;
let userToken: string;

describe('Heatmap Module', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(mongoServer.getUri());
    }

    await User.deleteMany({});
    await Incident.deleteMany({});
    await SosEvent.deleteMany({});

    // Create a mock user
    const reporter = await User.create({
      firstName: 'Test',
      lastName: 'User',
      email: 'heatmap@example.com',
      password: 'Password123!',
      phoneNumber: '+1234567890',
    });
    
    const jwt = require('jsonwebtoken');
    userToken = jwt.sign({ id: reporter._id }, process.env.JWT_SECRET || 'secret', {
      expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    });

    // Create incidents
    await Incident.create([
      {
        reporter: reporter._id,
        type: 'harassment',
        description: 'Crime incident',
        location: { type: 'Point', coordinates: [-122.4194, 37.7749] },
        status: 'active',
      },
      {
        reporter: reporter._id,
        type: 'poor_lighting',
        description: 'Lighting incident',
        location: { type: 'Point', coordinates: [-122.4195, 37.7750] },
        status: 'active',
      },
      {
        reporter: reporter._id,
        type: 'suspicious_activity',
        description: 'Removed incident',
        location: { type: 'Point', coordinates: [-122.4196, 37.7751] },
        status: 'removed', // Should be filtered out
      },
    ]);

    // Create SOS
    await SosEvent.create({
      user: reporter._id,
      location: { type: 'Point', coordinates: [-122.4197, 37.7752] },
      status: 'active',
    });
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('should fetch heatmap data points', async () => {
    const res = await request(app)
      .get('/api/v1/heatmap?minLat=37.774&maxLat=37.776&minLng=-122.420&maxLng=-122.418')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data).toHaveProperty('cells');
    expect(res.body.data.cells).toBeInstanceOf(Array);
  });

  it('should filter heatmap by type', async () => {
    const res = await request(app)
      .get('/api/v1/heatmap?minLat=37.774&maxLat=37.776&minLng=-122.420&maxLng=-122.418&filter=crime')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(res.body.status).toBe('success');
  });
});
