import mongoose from 'mongoose';
import ngeohash from 'ngeohash';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Incident, IncidentType } from '../incidents/incident.model';
import { SafetyIntelligenceService } from './intelligence.service';
import { SafetyCell } from './safety-cell.model';
import { invalidateCellsNear } from './cell-invalidation';
import { ProductionEnvironmentalProvider } from './providers/environmental-context.provider';
import { selectAdmittedCellObservations } from './cell-evidence-aggregator';

describe('published cell integration with isolated MongoDB', () => {
  let server: MongoMemoryServer;
  const latitude = 40.7128;
  const longitude = -74.006;
  const coordinates: [number, number][] = [[longitude, latitude]];

  beforeAll(async () => {
    server = await MongoMemoryServer.create();
    await mongoose.connect(server.getUri());
    await Incident.init();
    SafetyIntelligenceService.setEnvironmentalProvider(new ProductionEnvironmentalProvider());
  });
  afterAll(async () => {
    await mongoose.disconnect();
    await server.stop();
  });
  beforeEach(async () => {await Incident.deleteMany({}); await SafetyCell.deleteMany({});});

  it('recomputes from admitted reports and suppresses a cell when contributors are removed', async () => {
    const hash = ngeohash.encode(latitude, longitude, 7);
    const center = ngeohash.decode(hash);
    const ids: mongoose.Types.ObjectId[] = [];
    for (let index = 0; index < 3; index++) {
      const report = await Incident.create({reporter: new mongoose.Types.ObjectId(), type: IncidentType.POOR_LIGHTING,
        description: 'Synthetic isolated integration report', location: {type: 'Point', coordinates: [center.longitude, center.latitude]},
        status: 'active', moderationState: 'approved', confidenceScore: 0.8,
        createdAt: new Date(Date.now() - (index + 1) * 600_000)});
      ids.push(report._id as mongoose.Types.ObjectId);
    }
    expect(await Incident.countDocuments({status: 'active'})).toBe(3);
    const nearby = await Incident.find({status: 'active', createdAt: {$gte: new Date(Date.now() - 30 * 86_400_000)},
      location: {$nearSphere: {$geometry: {type: 'Point', coordinates: [center.longitude, center.latitude]}, $maxDistance: 200}}});
    expect(nearby).toHaveLength(3);
    expect(selectAdmittedCellObservations(nearby, Date.now())).toHaveLength(3);
    const published = await SafetyIntelligenceService.evaluateRoute(coordinates);
    const stored = await SafetyCell.findOne({geohash: hash});
    expect(stored?.sampleSize).toBe(3);
    expect(stored?.distinctContributors).toBe(3);
    expect(published.dataStatus).toBe('SUFFICIENT');
    expect(published.cells).toHaveLength(1);
    expect(published.cells[0].bounds).toHaveLength(4);
    expect(published.cells[0].safetyScore).not.toBeNull();
    expect(JSON.stringify(published.cells[0])).not.toMatch(/reporter|sourceComposition|location/);

    await Incident.findByIdAndUpdate(ids[0], {status: 'removed'});
    await invalidateCellsNear(center.latitude, center.longitude);
    const suppressed = await SafetyIntelligenceService.evaluateRoute(coordinates);
    expect(suppressed.dataStatus).toBe('INSUFFICIENT_DATA');
    expect(suppressed.cells).toEqual([]);
    expect(suppressed.routeQualityScore).toBe(0);
    expect(suppressed.explainableFactors.incidentDensity).toBe(0);
  });
});
