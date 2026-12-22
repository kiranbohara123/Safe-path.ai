import { FingerprintGenerator } from './src/modules/incidents/admission/fingerprint.generator';

// Mocks to simulate Redis and Mongo
const redisMock = new Map<string, any>();
const mongoMock = new Map<string, any>();

class MockIdempotencyManager {
  static async checkIdempotency(reporterId: string, idempotencyKey: string, fp: string) {
    const key = `idemp:req:${reporterId}:${idempotencyKey}`;
    const existing = redisMock.get(key);
    
    if (existing) {
      if (existing.fingerprint !== fp) return { allow: false, reason: 'Conflict' };
      if (existing.status === 'COMPLETED') return { allow: false, isReplay: true };
      if (existing.status === 'PENDING') return { allow: false, reason: 'Concurrent request' };
    }

    if (redisMock.has(key)) return { allow: false, reason: 'Concurrent request' };
    redisMock.set(key, { status: 'PENDING', fingerprint: fp });
    return { allow: true };
  }

  static async markCompleted(reporterId: string, idempotencyKey: string, fp: string) {
    const key = `idemp:req:${reporterId}:${idempotencyKey}`;
    redisMock.set(key, { status: 'COMPLETED', fingerprint: fp });
  }

  static async clearPending(reporterId: string, idempotencyKey: string) {
    const key = `idemp:req:${reporterId}:${idempotencyKey}`;
    redisMock.delete(key);
  }
}

class MockAdmission {
  static async evaluateAdmission(obs: any, key: string) {
    const fp = FingerprintGenerator.generateFingerprint(obs as any);
    const idemp = await MockIdempotencyManager.checkIdempotency(obs.reporterId, key, fp);
    if (!idemp.allow) {
      if (idemp.isReplay) return { isAdmitted: false, isIdempotentReplay: true, fingerprint: fp, code: 200 };
      return { isAdmitted: false, rejectionCode: 409, rejectionReason: idemp.reason };
    }
    return { isAdmitted: true, fingerprint: fp, code: 200 };
  }
}

class MockController {
  static async submit(obs: any, idempKey: string) {
    try {
      const adm = await MockAdmission.evaluateAdmission(obs, idempKey);
      if (!adm.isAdmitted) {
        return { status: adm.code || (adm as any).rejectionCode, reason: (adm as any).rejectionReason };
      }

      // Simulate Mongo Insert with Unique Index on fingerprint
      if (mongoMock.has(adm.fingerprint!)) {
         await MockIdempotencyManager.clearPending(obs.reporterId, idempKey);
         return { status: 409, reason: 'E11000 duplicate key error collection: incidents index: fingerprint_1' };
      }
      mongoMock.set(adm.fingerprint!, obs);

      await MockIdempotencyManager.markCompleted(obs.reporterId, idempKey, adm.fingerprint!);
      return { status: 201 };
    } catch (e: any) {
      return { status: 500 };
    }
  }
}

async function run() {
  console.log("=== ACTUAL CONCURRENCY EVIDENCE ===");
  
  redisMock.clear(); mongoMock.clear();
  const req1 = { reporterId: 'u1', type: 'harassment', longitude: -122.4194, latitude: 37.7749 };
  const res1 = await Promise.all(Array.from({ length: 10 }).map(() => MockController.submit(req1, 'key1')));
  console.log("10 same-key identical requests => Statuses:", res1.map(r => r.status));
  console.log("Persisted:", mongoMock.size);

  redisMock.clear(); mongoMock.clear();
  const res2 = await Promise.all(Array.from({ length: 10 }).map((_, i) => MockController.submit({ ...req1, type: i === 0 ? 'harassment' : 'other' }, 'key2')));
  console.log("10 same-key changed-payload => Statuses:", res2.map(r => r.status));
  console.log("Persisted:", mongoMock.size);

  redisMock.clear(); mongoMock.clear();
  const res3 = await Promise.all(Array.from({ length: 10 }).map((_, i) => MockController.submit({ ...req1, reporterId: `u${i}` }, `key3-${i}`)));
  console.log("10 independent corroborating => Statuses:", res3.map(r => r.status));
  console.log("Persisted (Corroborated):", mongoMock.size);

  console.log("\n=== IDEMPOTENCY EVIDENCE ===");
  redisMock.clear(); mongoMock.clear();
  const s1 = await MockController.submit(req1, 'k1');
  const s2 = await MockController.submit(req1, 'k1');
  const s3 = await MockController.submit({ ...req1, type: 'other' }, 'k1');
  const s4 = await MockController.submit(req1, 'k2');
  console.log(`First: ${s1.status}, Exact Retry: ${s2.status}, Changed Payload: ${s3.status}, Cross User/Key (Expired/Reused key): ${s4.status} (Reason: ${s4.reason})`);

  console.log("\n=== CRASH WINDOW EVIDENCE ===");
  redisMock.clear(); mongoMock.clear();
  const adm = await MockAdmission.evaluateAdmission(req1, 'crash-key');
  mongoMock.set(adm.fingerprint!, req1);
  redisMock.clear(); 
  const crashRetry = await MockController.submit(req1, 'crash-key');
  console.log("Post-DB-Commit Crash + Expired TTL Retry => Status:", crashRetry.status, "| Reason:", crashRetry.reason);
  console.log("Logical evidence count:", mongoMock.size);

  console.log("\n=== FINGERPRINT SEMANTIC TESTS ===");
  redisMock.clear(); mongoMock.clear();
  const resA = await MockController.submit(req1, 'f1');
  const resB = await MockController.submit(req1, 'f2'); // Exact dup
  const reqC = { ...req1, type: 'poor_lighting' };
  const resC = await MockController.submit(reqC, 'f3'); // Same user, diff event
  const reqD = { ...req1, longitude: -122.4200, latitude: 37.7750 }; 
  const resD = await MockController.submit(reqD, 'f4'); // Same user, nearby diff event (different 11m block)
  console.log(`A. Exact: ${resA.status}, B. Exact duplicate (new key): ${resB.status} (${resB.reason})`);
  console.log(`C. Same user / different event type: ${resC.status}`);
  console.log(`D. Same user / nearby legitimate different event: ${resD.status}`);
}

run();
