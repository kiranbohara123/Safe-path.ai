import request from 'supertest';
import { app } from './src/app'; // Assuming app is exported from src/app.ts
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

import { SafePlace } from './src/modules/safe-places/safe-place.model';
import { Incident } from './src/modules/incidents/incident.model';
import { SafetyCell } from './src/modules/safety-intelligence/safety-cell.model';

async function run() {
  const mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  // Seed Data
  await SafePlace.create({
    name: 'Safe Haven 1',
    type: 'police',
    address: '123 Fake St',
    location: { type: 'Point', coordinates: [-122.4194, 37.7749] },
    isVerified: true
  });
  
  await SafePlace.create({
    name: 'Unverified Spot',
    type: 'hospital',
    address: '456 Fake St',
    location: { type: 'Point', coordinates: [-122.4194, 37.7749] },
    isVerified: false
  });

  await Incident.create({
    type: 'suspicious_activity',
    description: 'Test Incident',
    location: { type: 'Point', coordinates: [-122.41945678, 37.77491234] },
    status: 'active'
  });

  await SafetyCell.create({
    geohash: '9q8yy', // SF geohash
    score: 85,
    confidence: 90,
    sampleSize: 15,
    lastUpdated: new Date()
  });

  // Payloads
  const payloads: any = {};

  // Heatmap
  const heatmapRes = await request(app).get('/api/v1/heatmap?minLat=37.7&maxLat=37.8&minLng=-122.5&maxLng=-122.3');
  payloads['heatmap'] = heatmapRes.body;

  // Safe places
  const safePlaceRes = await request(app).get('/api/v1/safe-places/nearby?lng=-122.4194&lat=37.7749&distance=5000');
  payloads['safe-places'] = safePlaceRes.body;

  // Incidents
  const incidentRes = await request(app).get('/api/v1/incidents/nearby?lng=-122.4194&lat=37.7749&distance=5000');
  payloads['incidents'] = incidentRes.body;

  // Route Intelligence
  const routeRes = await request(app).post('/api/v1/safety-intelligence/route').send({
    path: [
      { lat: 37.7749, lng: -122.4194 },
      { lat: 37.7750, lng: -122.4195 }
    ]
  });
  payloads['route-intelligence'] = routeRes.body;

  require('fs').writeFileSync('payloads.json', JSON.stringify(payloads, null, 2));
  
  await mongoose.disconnect();
  await mongoServer.stop();
  console.log('Payloads captured to payloads.json');
}

run().catch(console.error);
