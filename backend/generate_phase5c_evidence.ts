import mongoose from 'mongoose';
import { connectDB } from './src/database/connection';
import { redisClient, connectRedis } from './src/config/redis';
import { ObservationAdmissionService } from './src/modules/incidents/admission/observation-admission.service';
import { Incident, IncidentType } from './src/modules/incidents/incident.model';
import { User } from './src/modules/users/user.model';
import { env } from './src/config/env';

async function runEvidenceCollection() {
  console.log("=== PHASE 5C FINAL EVIDENCE COLLECTION ===");

  await connectDB();

  // Explicitly close Redis to prove FAIL CLOSED behavior
  if (redisClient.isOpen) {
    await redisClient.disconnect();
  }

  console.log("\n[TEST 1] Testing Fail-Closed on Redis Disconnect");
  const testObs1 = {
    reporterId: new mongoose.Types.ObjectId().toHexString(),
    type: IncidentType.HARASSMENT,
    longitude: -122.4194,
    latitude: 37.7749,
    description: 'Test observation with Redis down'
  };

  const result1 = await ObservationAdmissionService.evaluateAdmission(testObs1, 'key1');
  console.log("Expected fail-closed (HTTP 503). Result:", result1);

  // Now connect Redis
  console.log("\n[TEST 2] Connecting to Redis...");
  await connectRedis();

  if (!redisClient.isOpen) {
    console.error("FATAL: Redis not available. Cannot continue tests.");
    process.exit(1);
  }

  console.log("\n[TEST 3] Testing Idempotency (Duplicate Request)");
  
  // Clear keys for testing
  await redisClient.flushAll();
  await Incident.deleteMany({});
  await User.deleteMany({});

  const user = await User.create({
    firstName: 'Test',
    lastName: 'User',
    email: 'test5c@example.com',
    password: 'password123',
    role: 'user',
    isVerified: true
  });
  
  const testObs2 = {
    reporterId: user._id.toHexString(),
    type: IncidentType.HARASSMENT,
    longitude: -122.4194,
    latitude: 37.7749,
    description: 'First successful admission'
  };

  const result2a = await ObservationAdmissionService.evaluateAdmission(testObs2, 'key2');
  console.log("First request expected admitted (true). Result:", result2a.isAdmitted);

  // If admitted, normally controller would save it. We simulate saving it.
  if (result2a.isAdmitted) {
    await Incident.create({
      reporter: user._id,
      type: testObs2.type,
      description: testObs2.description,
      location: { type: 'Point', coordinates: [testObs2.longitude, testObs2.latitude] },
      confidenceScore: result2a.trustEvaluation!.trustScore,
      reliabilityFlags: result2a.trustEvaluation!.reliabilityFlags,
      moderationState: result2a.trustEvaluation!.moderationState
    });
    await ObservationAdmissionService.finalizeAdmission(user._id.toHexString(), 'key2', result2a.fingerprint!);
  }

  const result2b = await ObservationAdmissionService.evaluateAdmission(testObs2, 'key2');
  console.log("Second request expected rejected by idempotency replay (false, no code, just replay). Result:", result2b.isAdmitted, result2b.isIdempotentReplay);

  const result2c = await ObservationAdmissionService.evaluateAdmission({ ...testObs2, type: IncidentType.NO_CROWD }, 'key2');
  console.log("Third request expected rejected by idempotency conflict (false, 409). Result:", result2c.isAdmitted, result2c.rejectionCode);

  console.log("\n[TEST 4] Testing Trust Engine Duplicate Detection");
  // Change time bin by slightly modifying longitude or waiting, we will just use a different time bin by stubbing Date.now, but easier to use a different reporter for the same location
  const user2 = await User.create({
    firstName: 'Test2',
    lastName: 'User2',
    email: 'test5c2@example.com',
    password: 'password123',
    role: 'user',
    isVerified: false
  });

  const testObs3 = {
    reporterId: user2._id.toHexString(),
    type: IncidentType.HARASSMENT,
    longitude: -122.4194, // exact same location
    latitude: 37.7749,
    description: 'Second report of same incident by different user'
  };

  const result3 = await ObservationAdmissionService.evaluateAdmission(testObs3, 'key3');
  if (result3.isAdmitted) {
    await ObservationAdmissionService.finalizeAdmission(user2._id.toHexString(), 'key3', result3.fingerprint!);
  }
  console.log("Third request by different user expected admitted and corroborated (true). Result:", result3.isAdmitted);
  console.log("Trust Evaluation:", result3.trustEvaluation);

  console.log("\n[TEST 5] Testing Rate Limiting");
  // 1 requests already made by user2 (testObs3). We need 5 more to exceed max 5.
  for (let i = 0; i < 4; i++) {
    const obs = {
      reporterId: user2._id.toHexString(),
      type: IncidentType.POOR_LIGHTING,
      longitude: -122.4194 + (Math.random() * 0.01),
      latitude: 37.7749 + (Math.random() * 0.01),
      description: 'Spam'
    };
    await ObservationAdmissionService.evaluateAdmission(obs, `spam_key_${i}`);
  }

  // 6th request should fail rate limit
  const obsFail = {
    reporterId: user2._id.toHexString(),
    type: IncidentType.UNSAFE_AREA,
    longitude: -122.4000,
    latitude: 37.7700,
    description: 'Spam fail'
  };
  const resultRateLimit = await ObservationAdmissionService.evaluateAdmission(obsFail, 'fail_key');
  console.log("6th request expected rejected by rate limiter (false, 429). Result:", resultRateLimit.isAdmitted, resultRateLimit.rejectionCode);

  console.log("\n[TEST 6] Testing Database Fail Closed");
  await mongoose.disconnect();
  
  const obsNoDb = {
    reporterId: user._id.toHexString(),
    type: IncidentType.NO_CROWD,
    longitude: -122.3000,
    latitude: 37.7000,
    description: 'DB Down test'
  };
  const resultNoDb = await ObservationAdmissionService.evaluateAdmission(obsNoDb, 'nodb_key');
  console.log("DB Down expected rejected (false, 503). Result:", resultNoDb.isAdmitted, resultNoDb.rejectionCode);

  console.log("\n=== EVIDENCE COLLECTION COMPLETE ===");
  process.exit(0);
}

runEvidenceCollection().catch(console.error);
