import ngeohash from 'ngeohash';
import { SafetyCell } from './safety-cell.model';

/** Expire derived cells near a changed report without deleting the source report. */
export async function invalidateCellsNear(latitude: number, longitude: number): Promise<void> {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    return;
  }
  const latitudeRadius = 200 / 111_000;
  const longitudeRadius = latitudeRadius / Math.max(0.1, Math.cos(latitude * Math.PI / 180));
  const hashes = ngeohash.bboxes(
    Math.max(-90, latitude - latitudeRadius), Math.max(-180, longitude - longitudeRadius),
    Math.min(90, latitude + latitudeRadius), Math.min(180, longitude + longitudeRadius), 7,
  );
  await SafetyCell.updateMany({geohash: {$in: hashes}}, {$set: {lastUpdated: new Date(0)}});
}
