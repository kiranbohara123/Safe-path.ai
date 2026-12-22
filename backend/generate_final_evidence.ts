import request from 'supertest';
import { app } from './src/app';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { User, Role } from './src/modules/users/user.model';
import { SafePlace } from './src/modules/safe-places/safe-place.model';
import { Incident } from './src/modules/incidents/incident.model';
import { SafetyCell } from './src/modules/safety-intelligence/safety-cell.model';
import jwt from 'jsonwebtoken';
import { NightSafetyService } from './src/modules/safety/night-safety.service';

async function run() {
  const mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  // 1. Create User & Token
  const reporter = await User.create({
    firstName: 'Test',
    lastName: 'User',
    email: 'evidence@example.com',
    password: 'Password123!',
    phoneNumber: '+1234567890',
  });
  const token = jwt.sign({ id: reporter._id }, process.env.JWT_SECRET || 'secret', {
    expiresIn: '1d',
  });

  const adminUser = await User.create({
    firstName: 'Admin',
    lastName: 'User',
    email: 'admin@example.com',
    password: 'Password123!',
    phoneNumber: '+1234567891',
    role: Role.ADMIN,
  });
  const adminToken = jwt.sign({ id: adminUser._id }, process.env.JWT_SECRET || 'secret', {
    expiresIn: '1d',
  });

  // 2. Insert Evidence Data
  await SafePlace.create({
    name: 'Verified Police Station',
    type: 'police',
    address: '123 Verified St',
    location: { type: 'Point', coordinates: [-122.4194, 37.7749] },
    isVerified: true
  });
  await SafePlace.create({
    name: 'Unverified Spot',
    type: 'hospital',
    address: 'Unverified',
    location: { type: 'Point', coordinates: [-122.4194, 37.7749] },
    isVerified: false
  });

  await Incident.create({
    reporter: reporter._id,
    type: 'suspicious_activity',
    description: 'Privacy test incident',
    // 8 decimals precision
    location: { type: 'Point', coordinates: [-122.41945678, 37.77491234] },
    status: 'active'
  });
  
  await SafetyCell.create({
    geohash: '9q8yyk8', // precision 7, inside San Francisco bounding box
    score: 85,
    confidence: 0.9,
    sampleSize: 50,
    dataStatus: 'SUFFICIENT',
    lastUpdated: new Date()
  });

  await SafetyCell.create({
    geohash: '9q8yyk9', // precision 7, inside San Francisco bounding box
    score: 60,
    confidence: 0.5,
    sampleSize: 2, // Low contributors - suppressed
    lastUpdated: new Date()
  });

  // 3. Make Requests
  const heatmapRes = await request(app)
    .get('/api/v1/heatmap?minLat=37.774&maxLat=37.776&minLng=-122.420&maxLng=-122.418')
    .set('Authorization', `Bearer ${token}`);

  const safePlacesRes = await request(app)
    .get('/api/v1/safe-places/nearby?lng=-122.4194&lat=37.7749&distance=5000')
    .set('Authorization', `Bearer ${token}`);

  const incidentsAdminRes = await request(app)
    .get('/api/v1/incidents/nearby?lng=-122.4194&lat=37.7749&distance=5000')
    .set('Authorization', `Bearer ${adminToken}`); // Admin token for operational data

  const incidentsUnauthRes = await request(app)
    .get('/api/v1/incidents/nearby?lng=-122.4194&lat=37.7749&distance=5000'); // Unauth

  const incidentsAuthRes = await request(app)
    .get('/api/v1/incidents/nearby?lng=-122.4194&lat=37.7749&distance=5000')
    .set('Authorization', `Bearer ${token}`); // Normal user

  const modUser = await User.create({
    firstName: 'Mod',
    lastName: 'User',
    email: 'mod@example.com',
    password: 'Password123!',
    phoneNumber: '+1234567892',
    role: Role.MODERATOR,
  });
  const modToken = jwt.sign({ id: modUser._id }, process.env.JWT_SECRET || 'secret', {
    expiresIn: '1d',
  });
  const incidentsModRes = await request(app)
    .get('/api/v1/incidents/nearby?lng=-122.4194&lat=37.7749&distance=5000')
    .set('Authorization', `Bearer ${modToken}`); // Moderator

  const routeIntelligenceRes = await request(app)
    .post('/api/v1/safety-intelligence/evaluate-route')
    .set('Authorization', `Bearer ${token}`)
    .send({
      coordinates: [
        [-122.4194, 37.7749],
        [-122.4200, 37.7750],
      ],
      timeOfDay: new Date('2023-06-21T12:00:00Z').toISOString(),
      nightSafetyEnabled: false
    });

  const evidence = {
    heatmap: heatmapRes.body,
    safePlaces: safePlacesRes.body,
    incidents: {
      admin: { status: incidentsAdminRes.status, body: incidentsAdminRes.body },
      moderator: { status: incidentsModRes.status, body: incidentsModRes.body },
      normalUser: { status: incidentsAuthRes.status, body: incidentsAuthRes.body },
      unauthenticated: { status: incidentsUnauthRes.status, body: incidentsUnauthRes.body }
    },
    routeIntelligence: routeIntelligenceRes.body
  };

  const fs = require('fs');
  fs.writeFileSync('final_evidence_payloads.json', JSON.stringify(evidence, null, 2));
  console.log('Evidence generated at final_evidence_payloads.json');

  await mongoose.disconnect();
  await mongoServer.stop();
  process.exit(0);
}

run().catch(console.error);
