import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Incident, IncidentType } from './src/modules/incidents/incident.model';

async function main() {
  console.log('--- STARTING MONGO UNIQUE INDEX VERIFICATION ---');
  let mongod: MongoMemoryServer | null = null;
  try {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await mongoose.connect(uri);

    // 1. Ensure indexes are built
    await Incident.init();

    // 2. Inspect real collection indexes
    const indexes = await Incident.collection.indexes();
    console.log('ACTUAL COLLECTION INDEXES:');
    console.log(JSON.stringify(indexes, null, 2));

    const fpIndex = indexes.find((idx: any) => idx.key && idx.key.fingerprint === 1);
    console.log('\nFINGERPRINT INDEX SPECIFICATION:');
    console.log('Found:', Boolean(fpIndex));
    console.log('Key:', JSON.stringify(fpIndex?.key));
    console.log('Unique:', fpIndex?.unique);
    console.log('Sparse:', fpIndex?.sparse);
    console.log('Name:', fpIndex?.name);

    if (!fpIndex || !fpIndex.unique || !fpIndex.sparse) {
      throw new Error('Fingerprint index verification failed!');
    }

    // 3. Test duplicate insertion behavior
    console.log('\n--- TESTING DUPLICATE INSERT BEHAVIOR ---');
    const dummyId = new mongoose.Types.ObjectId();
    const doc1 = {
      reporter: dummyId,
      type: IncidentType.HARASSMENT,
      description: 'First event',
      location: { type: 'Point', coordinates: [-122.4194, 37.7749] },
      fingerprint: 'test-hmac-fingerprint-unique-1234',
    };

    const inserted = await Incident.create(doc1);
    console.log('Initial document inserted successfully with _id:', inserted._id.toString());

    console.log('Attempting duplicate insert with identical fingerprint...');
    try {
      await Incident.create({
        ...doc1,
        description: 'Duplicate attempt',
      });
      console.error('FAILURE: Duplicate insert did NOT throw!');
      process.exitCode = 1;
    } catch (err: any) {
      console.log('SUCCESS: Caught duplicate key error:');
      console.log('Error Code:', err.code);
      console.log('Error Name:', err.name);
      console.log('Key Pattern:', JSON.stringify(err.keyPattern));
      console.log('Key Value:', JSON.stringify(err.keyValue));
      console.log('Message:', err.message);
    }

    // 4. Test sparse behavior: multiple docs without fingerprint should be permitted
    console.log('\n--- TESTING SPARSE BEHAVIOR ---');
    const docNoFp1 = await Incident.create({
      reporter: dummyId,
      type: IncidentType.POOR_LIGHTING,
      description: 'Doc without fp 1',
      location: { type: 'Point', coordinates: [-122.4194, 37.7749] },
    });
    const docNoFp2 = await Incident.create({
      reporter: dummyId,
      type: IncidentType.POOR_LIGHTING,
      description: 'Doc without fp 2',
      location: { type: 'Point', coordinates: [-122.4194, 37.7749] },
    });
    console.log('Sparse check passed: Two documents without fingerprint inserted successfully.');
    console.log('Doc 1 ID:', docNoFp1._id.toString());
    console.log('Doc 2 ID:', docNoFp2._id.toString());

  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    if (mongod) {
      await mongod.stop();
    }
    console.log('\n--- MONGO UNIQUE INDEX VERIFICATION COMPLETED ---');
  }
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
