/**
 * SafetyProfile Controller Tests — Phase 3A
 *
 * Covers:
 *   - Ownership (self-access only)
 *   - Validation (enums, booleans, check-in interval, unknown fields)
 *   - Defaults (auto-created profile on first access)
 *   - Security (unauthenticated rejection, userId spoofing, mass assignment)
 *   - Consent architecture (profile prefs do NOT activate recording/SOS/sharing)
 */

import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { app } from '../../../app';
import { SafetyProfile, SAFETY_PROFILE_DEFAULTS, CHECKIN_MAX_INTERVAL_MINUTES } from '../safety-profile.model';
import { User } from '../../users/user.model';
import jwt from 'jsonwebtoken';

// ──────────────────────────────────────────────
// Test helpers
// ──────────────────────────────────────────────

let mongoServer: MongoMemoryServer;
let testUserId: string;
let testUser2Id: string;
let authToken: string;

const makeToken = (id: string) =>
  jwt.sign({ id, role: 'user' }, process.env.JWT_SECRET || 'test-secret', { expiresIn: '1h' });

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  // Create two test users
  const user1 = await User.create({
    firstName: 'Test',
    lastName: 'User',
    email: 'test@safepath.ai',
    password: 'Password123!',
    isVerified: true,
  });
  const user2 = await User.create({
    firstName: 'Other',
    lastName: 'User',
    email: 'other@safepath.ai',
    password: 'Password123!',
    isVerified: true,
  });

  testUserId = user1._id.toString();
  testUser2Id = user2._id.toString();
  authToken = makeToken(testUserId);
});

afterEach(async () => {
  await SafetyProfile.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

// ──────────────────────────────────────────────
// SECTION 1: Unauthenticated access rejection
// ──────────────────────────────────────────────

describe('Authentication Guard', () => {
  it('should reject GET /safety-profile without token', async () => {
    const res = await request(app).get('/api/v1/safety-profile');
    expect(res.status).toBe(401);
  });

  it('should reject PATCH /safety-profile without token', async () => {
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .send({ avoidIsolatedRoads: true });
    expect(res.status).toBe(401);
  });
});

// ──────────────────────────────────────────────
// SECTION 2: Defaults — auto-created profile
// ──────────────────────────────────────────────

describe('Default Profile Creation', () => {
  it('should auto-create profile with safe defaults on first GET', async () => {
    const res = await request(app)
      .get('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    const { profile } = res.body.data;

    // Verify all required defaults
    expect(profile.routeSafetyLevel).toBe(SAFETY_PROFILE_DEFAULTS.routeSafetyLevel);
    expect(profile.nightRouting).toBe(SAFETY_PROFILE_DEFAULTS.nightRouting);
    expect(profile.safeHavenPreference).toBe(SAFETY_PROFILE_DEFAULTS.safeHavenPreference);
    expect(profile.lightingPreference).toBe(SAFETY_PROFILE_DEFAULTS.lightingPreference);
    expect(profile.activityPreference).toBe(SAFETY_PROFILE_DEFAULTS.activityPreference);
    expect(profile.avoidIsolatedRoads).toBe(SAFETY_PROFILE_DEFAULTS.avoidIsolatedRoads);
    expect(profile.accessibility).toBe(SAFETY_PROFILE_DEFAULTS.accessibility);
    expect(profile.driverRelationships).toBe(SAFETY_PROFILE_DEFAULTS.driverRelationships);
    expect(profile.evidenceRecordingConsent).toBe(false); // MUST be false by default
    expect(profile.liveLocationSharingConsent).toBe(false); // MUST be false by default
    expect(profile.checkInDefaultIntervalMinutes).toBe(0); // Disabled by default
    expect(profile.privacySettings.shareDataAnonymously).toBe(false);
    expect(profile.privacySettings.retainHistory).toBe(true);
  });

  it('should only create ONE profile per user (idempotent GET)', async () => {
    await request(app).get('/api/v1/safety-profile').set('Authorization', `Bearer ${authToken}`);
    await request(app).get('/api/v1/safety-profile').set('Authorization', `Bearer ${authToken}`);

    const count = await SafetyProfile.countDocuments({ userId: testUserId });
    expect(count).toBe(1);
  });
});

// ──────────────────────────────────────────────
// SECTION 3: Ownership — self-access only
// ──────────────────────────────────────────────

describe('Profile Ownership', () => {
  it('should return the calling user\'s own profile', async () => {
    // Create profiles for both users
    await SafetyProfile.create({ userId: testUserId });
    await SafetyProfile.create({
      userId: testUser2Id,
      avoidIsolatedRoads: true,
    });

    const res = await request(app)
      .get('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    // Should be user1's profile, NOT user2's
    expect(res.body.data.profile.userId).toBe(testUserId);
    // Should NOT have user2's value
    expect(res.body.data.profile.avoidIsolatedRoads).toBe(false);
  });

  it('should reject client-supplied userId in body (mass assignment / spoofing)', async () => {
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        userId: testUser2Id,  // Attempting to spoof ownership
        avoidIsolatedRoads: true,
      });

    // userId is not a valid update field → strict schema rejects it
    expect(res.status).toBe(400);
  });

  it('should not allow user1 to update user2 profile via PATCH body', async () => {
    await SafetyProfile.create({ userId: testUser2Id, avoidIsolatedRoads: false });

    // Even if user1 sends userId in body, it's rejected
    await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ userId: testUser2Id, avoidIsolatedRoads: true });

    // User2's profile should be untouched
    const user2Profile = await SafetyProfile.findOne({ userId: testUser2Id });
    expect(user2Profile?.avoidIsolatedRoads).toBe(false);
  });
});

// ──────────────────────────────────────────────
// SECTION 4: Enum Validation
// ──────────────────────────────────────────────

describe('Enum Validation', () => {
  const validUpdates = [
    { field: 'routeSafetyLevel', valid: 'maximum_safety', invalid: 'extreme' },
    { field: 'nightRouting', valid: 'prefer_well_lit', invalid: 'no_lights' },
    { field: 'safeHavenPreference', valid: 'suggest_only', invalid: 'automatic' },
    { field: 'lightingPreference', valid: 'require_well_lit', invalid: 'bright_only' },
    { field: 'activityPreference', valid: 'walking', invalid: 'swimming' },
    { field: 'accessibility', valid: 'wheelchair_accessible', invalid: 'levitating' },
    { field: 'driverRelationships', valid: 'silent_ride', invalid: 'any_driver' },
  ];

  for (const { field, valid, invalid } of validUpdates) {
    it(`should accept valid ${field} value: ${valid}`, async () => {
      const res = await request(app)
        .patch('/api/v1/safety-profile')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ [field]: valid });
      expect(res.status).toBe(200);
      expect(res.body.data.profile[field]).toBe(valid);
    });

    it(`should reject invalid ${field} value: ${invalid}`, async () => {
      const res = await request(app)
        .patch('/api/v1/safety-profile')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ [field]: invalid });
      expect(res.status).toBe(400);
    });
  }
});

// ──────────────────────────────────────────────
// SECTION 5: Boolean Validation
// ──────────────────────────────────────────────

describe('Boolean Validation', () => {
  it('should accept valid boolean true for avoidIsolatedRoads', async () => {
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ avoidIsolatedRoads: true });
    expect(res.status).toBe(200);
    expect(res.body.data.profile.avoidIsolatedRoads).toBe(true);
  });

  it('should reject string "true" for a boolean field', async () => {
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ avoidIsolatedRoads: 'true' });
    expect(res.status).toBe(400);
  });

  it('should reject numeric 1 for a boolean field', async () => {
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ evidenceRecordingConsent: 1 });
    expect(res.status).toBe(400);
  });
});

// ──────────────────────────────────────────────
// SECTION 6: Check-in Interval Validation
// ──────────────────────────────────────────────

describe('Check-in Interval Validation', () => {
  it('should accept 0 (disabled)', async () => {
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ checkInDefaultIntervalMinutes: 0 });
    expect(res.status).toBe(200);
    expect(res.body.data.profile.checkInDefaultIntervalMinutes).toBe(0);
  });

  it('should accept a valid positive interval', async () => {
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ checkInDefaultIntervalMinutes: 30 });
    expect(res.status).toBe(200);
    expect(res.body.data.profile.checkInDefaultIntervalMinutes).toBe(30);
  });

  it('should reject negative values', async () => {
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ checkInDefaultIntervalMinutes: -5 });
    expect(res.status).toBe(400);
  });

  it('should reject values exceeding maximum', async () => {
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ checkInDefaultIntervalMinutes: CHECKIN_MAX_INTERVAL_MINUTES + 1 });
    expect(res.status).toBe(400);
  });

  it('should reject NaN', async () => {
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ checkInDefaultIntervalMinutes: null });
    // null should be coerced to fail number validation
    expect(res.status).toBe(400);
  });

  it('should reject non-integer floats', async () => {
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ checkInDefaultIntervalMinutes: 15.5 });
    expect(res.status).toBe(400);
  });

  it('should reject string values', async () => {
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ checkInDefaultIntervalMinutes: 'fifteen' });
    expect(res.status).toBe(400);
  });
});

// ──────────────────────────────────────────────
// SECTION 7: Unknown Fields (mass assignment)
// ──────────────────────────────────────────────

describe('Unknown Field Rejection', () => {
  it('should reject unknown top-level fields', async () => {
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ unknownField: 'hacked_value' });
    expect(res.status).toBe(400);
  });

  it('should reject unknown nested privacySettings fields', async () => {
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ privacySettings: { unknownPrivacyField: true } });
    expect(res.status).toBe(400);
  });

  it('should reject malformed privacySettings (not an object)', async () => {
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ privacySettings: 'enable_all' });
    expect(res.status).toBe(400);
  });
});

// ──────────────────────────────────────────────
// SECTION 8: Consent Architecture Verification
// ──────────────────────────────────────────────

describe('Consent Architecture', () => {
  it('setting evidenceRecordingConsent=true should NOT create an active recording session', async () => {
    // This test documents the architectural contract: the profile field is a preference
    // and does not create side effects in the safety session or recording infrastructure.
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ evidenceRecordingConsent: true });

    expect(res.status).toBe(200);
    // The profile should reflect the preference
    expect(res.body.data.profile.evidenceRecordingConsent).toBe(true);
    // But there must be no 'recording' key or active session info in the response
    expect(res.body.data.activeRecording).toBeUndefined();
    expect(res.body.data.recordingStarted).toBeUndefined();
  });

  it('setting liveLocationSharingConsent=true should NOT activate live location', async () => {
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ liveLocationSharingConsent: true });

    expect(res.status).toBe(200);
    expect(res.body.data.profile.liveLocationSharingConsent).toBe(true);
    // Must not carry any active sharing indicator
    expect(res.body.data.locationSharing).toBeUndefined();
    expect(res.body.data.activeSession).toBeUndefined();
  });
});

// ──────────────────────────────────────────────
// SECTION 9: Partial update
// ──────────────────────────────────────────────

describe('Partial Update (PATCH semantics)', () => {
  it('should only update provided fields, preserving others', async () => {
    // Establish initial profile
    await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ activityPreference: 'cycling', avoidIsolatedRoads: true });

    // Update only one field
    const res = await request(app)
      .patch('/api/v1/safety-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ routeSafetyLevel: 'maximum_safety' });

    expect(res.status).toBe(200);
    const { profile } = res.body.data;
    expect(profile.routeSafetyLevel).toBe('maximum_safety');
    // Verify other fields preserved
    expect(profile.activityPreference).toBe('cycling');
    expect(profile.avoidIsolatedRoads).toBe(true);
  });
});
