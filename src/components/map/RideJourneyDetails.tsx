import React, { useMemo } from 'react';
import { LeafletMap } from './LeafletMap';
import type { RouteOption } from '../../types';

type GeoPoint = { coordinates: [number, number] };
export type RideJourney = {
  _id: string; status: string; simulated?: boolean;
  pickupLocation: GeoPoint; destinationLocation: GeoPoint;
  driverLiveLocation?: GeoPoint;
  aiSafeRouteGeometry: { coordinates: [number, number][] };
  pickupName?: string; destinationName?: string; riderName?: string;
  vehicleClass?: string; estimate?: number;
  routeDistanceMeters?: number; routeDurationMinutes?: number;
};
const formatCoordinate = (point: GeoPoint) => point.coordinates.slice().reverse().map(n => n.toFixed(4)).join(', ');
const latLng = (point: GeoPoint): [number, number] => [point.coordinates[1], point.coordinates[0]];
const validPoint = (point?: GeoPoint): point is GeoPoint =>
  Array.isArray(point?.coordinates) && point.coordinates.length === 2 && point.coordinates.every(Number.isFinite);
export function pointDistance(a?: GeoPoint, b?: GeoPoint): number | null {
  if (!validPoint(a) || !validPoint(b)) return null;
  const rad = Math.PI / 180;
  const [x,y]=a.coordinates, [u,v]=b.coordinates;
  if (![x,y,u,v].every(Number.isFinite)) return null;
  const h=Math.sin((v-y)*rad/2)**2+Math.cos(y*rad)*Math.cos(v*rad)*Math.sin((u-x)*rad/2)**2;
  return 6371000*2*Math.asin(Math.min(1,Math.sqrt(h)));
}
const distanceText = (m?: number | null) => typeof m==='number' && Number.isFinite(m)
  ? m<1000 ? Math.round(m)+' m' : (m/1000).toFixed(1)+' km' : 'Unavailable';
const labels: Record<string,string> = { requested:'Requested', accepted:'Driver approaching', arrived:'Pickup reached', in_progress:'Trip in progress', completed:'Completed', cancelled:'Cancelled' };

export function RideJourneyDetails({ ride, driverView=false }: { ride: RideJourney; driverView?: boolean }) {
  const remaining = pointDistance(ride.driverLiveLocation, ride.status==='in_progress' ? ride.destinationLocation : ride.pickupLocation);
  return <section aria-label="Shared ride details" className="rounded-xl border border-white/10 bg-slate-900/80 p-3 space-y-2 text-xs text-slate-200">
    <div className="flex justify-between items-center gap-2"><strong className="text-sm">Ride details</strong>{ride.simulated && <span className="rounded-full bg-amber-500/15 text-amber-200 px-2 py-1">Simulated trip</span>}</div>
    <p className="text-slate-300">{labels[ride.status] || ride.status}</p>
    {driverView && <p>Passenger: <b>{ride.riderName || 'Passenger'}</b></p>}
    <p>Pickup: <b>{ride.pickupName || formatCoordinate(ride.pickupLocation)}</b></p>
    <p>Destination: <b>{ride.destinationName || formatCoordinate(ride.destinationLocation)}</b></p>
    <div className="grid grid-cols-2 gap-2">
      <span className="rounded-lg bg-white/5 p-2">Route distance<br/><b>{distanceText(ride.routeDistanceMeters)}</b></span>
      <span className="rounded-lg bg-white/5 p-2">Route time estimate<br/><b>{ride.routeDurationMinutes ? Math.round(ride.routeDurationMinutes)+' min' : 'Unavailable'}</b></span>
      <span className="rounded-lg bg-white/5 p-2">Vehicle<br/><b className="capitalize">{ride.vehicleClass || 'Standard'}</b></span>
      <span className="rounded-lg bg-white/5 p-2">Indicative fare<br/><b>{typeof ride.estimate==='number' ? '₹'+ride.estimate : 'Unavailable'}</b></span>
    </div>
    {['accepted','arrived','in_progress'].includes(ride.status) && <p role="status" className="text-cyan-200">{ride.status==='in_progress' ? 'Distance to destination' : 'Distance to pickup'}: <b>{distanceText(remaining)}</b> {remaining!==null && <span>· Approx. {Math.max(1,Math.ceil(remaining/400))} min</span>}<br/><span className="text-slate-400">Straight-line estimate; not traffic-aware.</span></p>}
  </section>;
}

export function RideJourneyMap({ ride }: { ride: RideJourney }) {
  // Route geometry is static for a booked ride; don't re-fit for each telemetry event.
  const pickup = useMemo(()=>latLng(ride.pickupLocation),[ride._id]);
  const routes = useMemo<RouteOption[]>(()=>[{id:ride._id,name:'Booked route',type:'alternative',
    distance:distanceText(ride.routeDistanceMeters),duration:ride.routeDurationMinutes ? Math.round(ride.routeDurationMinutes)+' min' : 'Unavailable',
    safetyScore:null,confidenceScore:0,dataStatus:'UNAVAILABLE',
    coordinates:ride.aiSafeRouteGeometry.coordinates.map(([lng,lat])=>[lat,lng])}], [ride._id]);
  const car=validPoint(ride.driverLiveLocation) ? latLng(ride.driverLiveLocation) : undefined;
  const approach=ride.status==='accepted' && car ? [car,pickup] : undefined;
  return <section aria-label="Driver journey map" className="space-y-2">
    <div className="flex items-center justify-between text-sm text-slate-200"><strong>Ride map</strong><span>{ride.simulated ? 'Simulated location' : 'Driver-reported location'}</span></div>
    <div className="h-[420px] min-h-[300px]"><LeafletMap routes={routes} userLocation={pickup} selectedRouteId={ride._id}
      driverLocation={car} approachPath={approach} driverSimulated={!!ride.simulated} showRouteLegend={false} zoom={14} /></div>
    <p className="text-xs text-slate-400">Green = pickup, blue = destination, purple vehicle = driver. Dashed approach guide is straight-line, not navigation.</p>
  </section>;
}
