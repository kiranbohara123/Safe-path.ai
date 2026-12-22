import bengaluru from '../../backend/src/modules/safety/data/bengaluru-osm-facilities.json';
import manhattan from '../../backend/src/modules/safety/data/manhattan-public-facilities.json';

type Point = [number, number];
export type RouteFacility = {
  id: string; name: string; kind: 'police' | 'hospital';
  coordinates: Point; distanceMeters: number; source: string; sourceUrl: string;
};
export const FACILITY_RADIUS_METERS = 650;
const snapshots = [
  { ...bengaluru, sourceUrl: bengaluru.licenseUrl },
  manhattan
];

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const lngScale = 111320 * Math.cos(p[0] * Math.PI / 180);
  const ax = (a[1] - p[1]) * lngScale, ay = (a[0] - p[0]) * 111320;
  const bx = (b[1] - p[1]) * lngScale, by = (b[0] - p[0]) * 111320;
  const dx = bx - ax, dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lengthSquared)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy);
}

export function getRouteFacilities(path: Point[] = []): RouteFacility[] {
  if (path.length < 2 || path.some(p => !Number.isFinite(p[0]) || !Number.isFinite(p[1]))) return [];
  const results: RouteFacility[] = [];
  for (const snapshot of snapshots) {
    const [south, west, north, east] = snapshot.queryBounds;
    if (!path.some(([lat, lng]) => lat >= south && lat <= north && lng >= west && lng <= east)) continue;
    snapshot.places.forEach((place, index) => {
      if (!place.name?.trim() || (place.kind !== 'police' && place.kind !== 'hospital')) return;
      const coordinates: Point = [place.lat, place.lng];
      if (!coordinates.every(Number.isFinite)) return;
      let distance = Infinity;
      for (let i = 1; i < path.length; i++) distance = Math.min(distance, distanceToSegment(coordinates, path[i - 1], path[i]));
      if (distance <= FACILITY_RADIUS_METERS) results.push({
        id: snapshot.source + ':' + index, name: place.name, kind: place.kind,
        coordinates, distanceMeters: Math.round(distance), source: snapshot.source,
        sourceUrl: snapshot.sourceUrl
      });
    });
  }
  // Keep intersections readable and retain both categories where available.
  const sorted = results.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return (['police', 'hospital'] as const).flatMap(kind => sorted.filter(p => p.kind === kind).slice(0, 8));
}
