import { randomInt } from 'node:crypto';
import { Server, Socket } from 'socket.io';
import { isValidObjectId } from 'mongoose';
import { Ride, RideStatus } from './ride.model';
import { logger } from '../../core/logger';
import { env } from '../../config/env';

const DRIVER_ROOM = 'rides:available_drivers';
const ACTIVE = [RideStatus.REQUESTED, RideStatus.ACCEPTED, RideStatus.ARRIVED, RideStatus.IN_PROGRESS];
const PICKUP_RADIUS_METERS = 75;
type Ack = (response: { driver?: unknown; pending?: unknown[]; pickupCode?: string; ok: boolean; error?: string; ride?: any }) => void;
const respond = (ack: unknown, response: Parameters<Ack>[0]) => {
  if (typeof ack === 'function') (ack as Ack)(response);
};
const point = (value: any): boolean =>
  Number.isFinite(value?.lat) && Number.isFinite(value?.lng) &&
  Math.abs(value.lat) <= 90 && Math.abs(value.lng) <= 180;
const validCoordinate = (value: any) =>
  Array.isArray(value) && value.length === 2 && point({ lng: value[0], lat: value[1] });

function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lng - a.lng) * rad / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}
function publicRide(ride: any) {
  return {
    _id: String(ride._id), status: ride.status,
    pickupLocation: ride.pickupLocation, destinationLocation: ride.destinationLocation,
    aiSafeRouteGeometry: ride.aiSafeRouteGeometry,
    driverLiveLocation: ride.driverLiveLocation, simulated: ride.simulated,
    vehicleClass: ride.vehicleClass, estimate: ride.estimate, createdAt: ride.createdAt,
  };
}
const room = (id: unknown) => `ride:${id}`;

export const setupRideSockets = (io: Server) => {
  io.on('connection', (socket: Socket) => {
    const user = socket.data?.user;
    if (!user?.id) return;
    const driver = () => user.isDriver === true && user.isVerified === true;
    const notify = (ride: any, extra: Record<string, unknown> = {}) =>
      io.to(room(ride._id)).emit('ride:status', { ride: publicRide(ride), ...extra });

    // Membership comes from the authenticated account, never from a client room ID.
    socket.on('ride:resume', async (ack) => {
      try {
        const current = await Ride.findOne({ riderId: user.id, status: { $in: ACTIVE } }).select('+pickupCode');
        if (!current) return respond(ack, { ok: true });
        await socket.join(room(current._id));
        respond(ack, { ok: true, ride: publicRide(current), driver: current.driverSummary,
          pickupCode: current.status !== RideStatus.IN_PROGRESS ? current.pickupCode : undefined });
      } catch { respond(ack, { ok: false, error: 'Could not recover booking.' }); }
    });

    socket.on('ride:driver_online', async (ack) => {
      if (!driver()) return respond(ack, { ok: false, error: 'Verified driver required.' });
      try {
        const assigned = await Ride.findOne({ driverId: user.id, status: { $in: ACTIVE } });
        if (assigned) {
          await socket.join(room(assigned._id));
          return respond(ack, { ok: true, ride: publicRide(assigned) });
        }
        await socket.join(DRIVER_ROOM);
        const pending = await Ride.find({ status: RideStatus.REQUESTED, riderId: { $ne: user.id } })
          .sort({ createdAt: -1 }).limit(10);
        respond(ack, { ok: true, pending: pending.map(publicRide) });
      } catch { respond(ack, { ok: false, error: 'Dispatch unavailable.' }); }
    });
    socket.on('ride:driver_offline', () => socket.leave(DRIVER_ROOM));

    socket.on('ride:request', async (data, ack) => {
      try {
        const { pickup, destination, routeGeometry } = data ?? {};
        if (!point(pickup) || !point(destination) ||
            routeGeometry?.type !== 'LineString' || !Array.isArray(routeGeometry.coordinates) ||
            routeGeometry.coordinates.length < 2 || routeGeometry.coordinates.length > 20000 ||
            !routeGeometry.coordinates.every(validCoordinate)) {
          return respond(ack, { ok: false, error: 'Select a valid pickup, destination and route.' });
        }
        const existing = await Ride.findOne({ riderId: user.id, status: { $in: ACTIVE } });
        if (existing) return respond(ack, { ok: false, error: 'You already have an active ride.' });
        const vehicleClass = ['standard', 'comfort', 'xl'].includes(data.vehicleClass) ? data.vehicleClass : 'standard';
        let meters = 0;
        const path = routeGeometry.coordinates;
        for (let i = 1; i < path.length; i++) {
          meters += distanceMeters({ lng: path[i-1][0], lat: path[i-1][1] }, { lng: path[i][0], lat: path[i][1] });
        }
        const estimate = Math.round((40 + 16 * meters / 1000) * (vehicleClass === 'xl' ? 1.6 : vehicleClass === 'comfort' ? 1.3 : 1));
        const pickupCode = String(randomInt(1000, 10000));
        const ride = await Ride.create({
          pickupCode, vehicleClass, estimate,
          riderId: user.id, status: RideStatus.REQUESTED,
          pickupLocation: { type: 'Point', coordinates: [pickup.lng, pickup.lat] },
          destinationLocation: { type: 'Point', coordinates: [destination.lng, destination.lat] },
          aiSafeRouteGeometry: { type: 'LineString', coordinates: routeGeometry.coordinates },
        });
        socket.join(room(ride._id));
        respond(ack, { ok: true, ride: publicRide(ride), pickupCode });
        socket.to(DRIVER_ROOM).emit('ride:new_request', { ride: publicRide(ride) });
      } catch {
        logger.error('Ride request failed');
        respond(ack, { ok: false, error: 'Ride request failed; please try again.' });
      }
    });

    socket.on('ride:accept', async (data, ack) => {
      try {
        if (!driver() || !isValidObjectId(data?.rideId)) return respond(ack, { ok: false, error: 'Verified driver required.' });
        const details = user.driverDetails ?? {};
        const driverInfo = {
          name: [user.firstName, user.lastName].filter(Boolean).join(' ') || 'SafePath driver',
          avatarUrl: user.avatarUrl, vehicleModel: [details.vehicleMake, details.vehicleModel].filter(Boolean).join(' '),
          vehicleColor: details.vehicleColor, licensePlate: details.licensePlate,
        };
        const ride = await Ride.findOneAndUpdate(
          { _id: data.rideId, status: RideStatus.REQUESTED, riderId: { $ne: user.id } },
          { $set: { status: RideStatus.ACCEPTED, driverId: user.id, driverSummary: driverInfo } },
          { new: true }
        );
        if (!ride) return respond(ack, { ok: false, error: 'Ride is no longer available.' });
        socket.join(room(ride._id));
        socket.leave(DRIVER_ROOM);
        respond(ack, { ok: true, ride: publicRide(ride) });
        io.to(room(ride._id)).emit('ride:accepted', { rideId: String(ride._id), ride: publicRide(ride), driver: driverInfo });
        io.to(DRIVER_ROOM).emit('ride:unavailable', { rideId: String(ride._id) });
      } catch {
        logger.error('Ride acceptance failed');
        respond(ack, { ok: false, error: 'Could not accept ride.' });
      }
    });

    socket.on('ride:telemetry', async (data, ack) => {
      try {
        if (!driver() || !isValidObjectId(data?.rideId) || !point(data)) return respond(ack, { ok: false, error: 'Invalid driver telemetry.' });
        const simulated = data.simulated === true;
        if (simulated && env.NODE_ENV === 'production') return respond(ack, { ok: false, error: 'Simulation is disabled in production.' });
        const ride = await Ride.findOne({ _id: data.rideId, driverId: user.id, status: { $in: [RideStatus.ACCEPTED, RideStatus.ARRIVED, RideStatus.IN_PROGRESS] } });
        if (!ride) return respond(ack, { ok: false, error: 'Ride is not assigned to this driver.' });
        const [lng, lat] = ride.pickupLocation.coordinates;
        const distance = distanceMeters(data, { lat, lng });
        const status = ride.status === RideStatus.ACCEPTED && distance <= PICKUP_RADIUS_METERS
          ? RideStatus.ARRIVED : ride.status;
        const updated = await Ride.findOneAndUpdate(
          { _id: ride._id, driverId: user.id, status: ride.status },
          { $set: { status, ...(simulated ? { simulated: true } : {}), driverLiveLocation: { type: 'Point', coordinates: [data.lng, data.lat] } } },
          { new: true }
        );
        if (!updated) return respond(ack, { ok: false, error: 'Ride state changed; refresh status.' });
        io.to(room(ride._id)).emit('ride:driver_location', {
          rideId: String(ride._id), lat: data.lat, lng: data.lng, distanceMeters: distance, status, simulated: updated.simulated || simulated,
        });
        if (status !== ride.status) notify(updated, { simulated });
        // Route safety sessions own SOS escalation. Pickup telemetry and
        // presentation simulation must never cause a real emergency alert.
        respond(ack, { ok: true, ride: publicRide(updated) });
      } catch {
        logger.error('Ride telemetry failed');
        respond(ack, { ok: false, error: 'Location update failed.' });
      }
    });

    const transition = async (data: any, ack: unknown, from: RideStatus, to: RideStatus) => {
      try {
        if (!driver() || !isValidObjectId(data?.rideId)) return respond(ack, { ok: false, error: 'Invalid driver or ride.' });
        const starting = to === RideStatus.IN_PROGRESS;
        const check = starting ? { pickupCode: String(data.pickupCode ?? ''), pinAttempts: { $lt: 5 } } : {};
        const updated = await Ride.findOneAndUpdate(
          { _id: data.rideId, driverId: user.id, status: from, ...check },
          { $set: { status: to }, ...(starting ? { $unset: { pickupCode: 1 } } : {}) },
          { new: true }
        );
        if (!updated && starting) {
          const attempt = await Ride.findOneAndUpdate(
            { _id: data.rideId, driverId: user.id, status: from, pinAttempts: { $lt: 5 } },
            { $inc: { pinAttempts: 1 } }, { new: true });
          return respond(ack, { ok: false, error: !attempt || attempt.pinAttempts >= 5
            ? 'Cannot start. Check arrival or cancel and rebook after five attempts.' : 'Incorrect pickup code. Ask the passenger.' });
        }
        if (!updated) return respond(ack, { ok: false, error: 'Ride is not in the required state.' });
        notify(updated);
        respond(ack, { ok: true, ride: publicRide(updated) });
      } catch {
        logger.error('Ride transition failed');
        respond(ack, { ok: false, error: 'Ride update failed.' });
      }
    };
    socket.on('ride:start', (data, ack) => transition(data, ack, RideStatus.ARRIVED, RideStatus.IN_PROGRESS));
    socket.on('ride:complete', (data, ack) => transition(data, ack, RideStatus.IN_PROGRESS, RideStatus.COMPLETED));

    socket.on('ride:cancel', async (data, ack) => {
      try {
        if (!isValidObjectId(data?.rideId)) return respond(ack, { ok: false, error: 'Invalid ride.' });
        const updated = await Ride.findOneAndUpdate(
          { _id: data.rideId, status: { $in: [RideStatus.REQUESTED, RideStatus.ACCEPTED, RideStatus.ARRIVED] },
            $or: [{ riderId: user.id }, { driverId: user.id }] },
          { $set: { status: RideStatus.CANCELLED } },
          { new: true }
        );
        if (!updated) return respond(ack, { ok: false, error: 'Ride cannot be cancelled.' });
        notify(updated);
        io.to(DRIVER_ROOM).emit('ride:unavailable', { rideId: String(updated._id) });
        respond(ack, { ok: true, ride: publicRide(updated) });
      } catch {
        logger.error('Ride cancellation failed');
        respond(ack, { ok: false, error: 'Ride cancellation failed.' });
      }
    });

    socket.on('ride:rate', async (data, ack) => {
      if (!isValidObjectId(data?.rideId) || !Number.isInteger(data.rating) || data.rating < 1 || data.rating > 5)
        return respond(ack, { ok: false, error: 'Choose a rating from 1 to 5.' });
      try {
        const saved = await Ride.findOneAndUpdate({ _id: data.rideId, riderId: user.id,
          status: RideStatus.COMPLETED, rating: { $exists: false } }, { $set: { rating: data.rating } });
        respond(ack, saved ? { ok: true } : { ok: false, error: 'Rating unavailable.' });
      } catch { respond(ack, { ok: false, error: 'Could not save rating.' }); }
    });

    socket.on('ride:media_stream', async (data) => {
      try {
        if (!isValidObjectId(data?.rideId) || !data?.chunk) return;
        const ride = await Ride.findOne({ _id: data.rideId, riderId: user.id, status: RideStatus.IN_PROGRESS }).select('_id');
        if (!ride) return;
        io.to(`user:${user.id}:guardians`).emit('sos:media_broadcast', {
          rideId: String(ride._id), chunk: data.chunk, mimeType: data.mimeType,
        });
      } catch { logger.error('Ride media stream rejected'); }
    });
  });
};
