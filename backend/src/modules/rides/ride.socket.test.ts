import { setupRideSockets } from './ride.socket';
import { Ride, RideStatus } from './ride.model';

jest.mock('../../core/logger', () => ({ logger: { error: jest.fn(), info: jest.fn(), warn: jest.fn() } }));
jest.mock('../../config/env', () => ({ env: { NODE_ENV: 'test' } }));
jest.mock('./ride.model', () => ({
  RideStatus: { REQUESTED: 'requested', ACCEPTED: 'accepted', ARRIVED: 'arrived', IN_PROGRESS: 'in_progress', COMPLETED: 'completed', CANCELLED: 'cancelled' },
  Ride: { findOne: jest.fn(), create: jest.fn(), findOneAndUpdate: jest.fn() }
}));

const id = '507f1f77bcf86cd799439011';
const rider = '507f1f77bcf86cd799439012';
const driver = '507f1f77bcf86cd799439013';
const sample = (status: RideStatus) => ({
  _id: id, status,
  pickupLocation: { type: 'Point', coordinates: [77.59, 12.97] },
  destinationLocation: { type: 'Point', coordinates: [77.6, 12.98] },
  aiSafeRouteGeometry: { type: 'LineString', coordinates: [[77.59, 12.97], [77.6, 12.98]] },
});
function harness(user: any) {
  const handlers: Record<string, Function> = {};
  const emit = jest.fn();
  const broadcast = jest.fn();
  const socket: any = {
    data: { user }, on: (event: string, handler: Function) => { handlers[event] = handler; },
    join: jest.fn(), leave: jest.fn(), to: jest.fn(() => ({ emit: broadcast })),
  };
  const io: any = { on: (_event: string, fn: Function) => fn(socket), to: jest.fn(() => ({ emit })) };
  setupRideSockets(io);
  return { handlers, emit, broadcast, socket, io };
}
const verified = { id: driver, isDriver: true, isVerified: true, firstName: 'Demo', lastName: 'Driver' };

describe('Ride lifecycle socket contract', () => {
  beforeEach(() => jest.clearAllMocks());

  it('creates a validated ride for the authenticated rider and acknowledges request', async () => {
    const h = harness({ id: rider }); const ack = jest.fn();
    (Ride.findOne as jest.Mock).mockResolvedValue(null);
    (Ride.create as jest.Mock).mockResolvedValue(sample(RideStatus.REQUESTED));
    await h.handlers['ride:request']({
      pickup: { lat: 12.97, lng: 77.59 }, destination: { lat: 12.98, lng: 77.6 },
      routeGeometry: sample(RideStatus.REQUESTED).aiSafeRouteGeometry, riderId: 'untrusted'
    }, ack);
    expect(Ride.create).toHaveBeenCalledWith(expect.objectContaining({ riderId: rider, status: RideStatus.REQUESTED }));
    expect(ack).toHaveBeenCalledWith(expect.objectContaining({ ok: true, ride: expect.objectContaining({ _id: id }) }));
    expect(h.socket.to).toHaveBeenCalledWith('rides:available_drivers');
  });

  it('rejects missing route data before database access', async () => {
    const h = harness({ id: rider }); const ack = jest.fn();
    await h.handlers['ride:request']({ pickup: { lat: 999, lng: 77 } }, ack);
    expect(Ride.create).not.toHaveBeenCalled();
    expect(ack).toHaveBeenCalledWith(expect.objectContaining({ ok: false }));
  });

  it('does not allow an unverified driver to join ride dispatch or accept', async () => {
    const h = harness({ id: driver, isDriver: true, isVerified: false }); const ack = jest.fn();
    h.handlers['ride:driver_online'](ack);
    await h.handlers['ride:accept']({ rideId: id }, ack);
    expect(h.socket.join).not.toHaveBeenCalled();
    expect(Ride.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('accepts only a requested ride and sends matching passenger contract', async () => {
    const h = harness(verified); const ack = jest.fn();
    (Ride.findOneAndUpdate as jest.Mock).mockResolvedValue(sample(RideStatus.ACCEPTED));
    await h.handlers['ride:accept']({ rideId: id }, ack);
    expect(Ride.findOneAndUpdate).toHaveBeenCalledWith(expect.objectContaining({ _id: id, status: RideStatus.REQUESTED }), expect.anything(), expect.anything());
    expect(h.emit).toHaveBeenCalledWith('ride:accepted', expect.objectContaining({ rideId: id, driver: expect.objectContaining({ name: 'Demo Driver' }) }));
  });

  it('does not create a second acceptance after another driver wins', async () => {
    const h = harness(verified); const ack = jest.fn();
    (Ride.findOneAndUpdate as jest.Mock).mockResolvedValue(null);
    await h.handlers['ride:accept']({ rideId: id }, ack);
    expect(ack).toHaveBeenCalledWith(expect.objectContaining({ ok: false }));
    expect(h.emit).not.toHaveBeenCalled();
  });

  it('marks pickup reached only when assigned driver enters pickup radius', async () => {
    const h = harness(verified); const ack = jest.fn();
    (Ride.findOne as jest.Mock).mockResolvedValue(sample(RideStatus.ACCEPTED));
    (Ride.findOneAndUpdate as jest.Mock).mockResolvedValue(sample(RideStatus.ARRIVED));
    await h.handlers['ride:telemetry']({ rideId: id, lat: 12.97, lng: 77.59, simulated: true }, ack);
    expect(Ride.findOne).toHaveBeenCalledWith(expect.objectContaining({ driverId: driver }));
    expect(Ride.findOneAndUpdate).toHaveBeenCalledWith(expect.objectContaining({ status: RideStatus.ACCEPTED }), { $set: expect.objectContaining({ status: RideStatus.ARRIVED }) }, { new: true });
    expect(h.emit).toHaveBeenCalledWith('ride:driver_location', expect.objectContaining({ rideId: id, status: RideStatus.ARRIVED, simulated: true }));
    expect(h.emit).not.toHaveBeenCalledWith('ride:auto_sos', expect.anything());
  });

  it('prevents pre-pickup start and completing a ride not in progress', async () => {
    const h = harness(verified); const ack = jest.fn();
    (Ride.findOneAndUpdate as jest.Mock).mockResolvedValue(null);
    await h.handlers['ride:start']({ rideId: id }, ack);
    await h.handlers['ride:complete']({ rideId: id }, ack);
    expect(Ride.findOneAndUpdate).toHaveBeenNthCalledWith(1, expect.objectContaining({ status: RideStatus.ARRIVED, driverId: driver }), expect.anything(), expect.anything());
    expect(Ride.findOneAndUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ status: RideStatus.IN_PROGRESS, driverId: driver }), expect.anything(), expect.anything());
    expect(ack).toHaveBeenCalledWith(expect.objectContaining({ ok: false }));
  });

  it('notifies the ride room when the trip starts and completes', async () => {
    const h = harness(verified); const ack = jest.fn();
    (Ride.findOneAndUpdate as jest.Mock).mockResolvedValueOnce(sample(RideStatus.IN_PROGRESS)).mockResolvedValueOnce(sample(RideStatus.COMPLETED));
    await h.handlers['ride:start']({ rideId: id }, ack);
    await h.handlers['ride:complete']({ rideId: id }, ack);
    expect(h.emit).toHaveBeenCalledWith('ride:status', expect.objectContaining({ ride: expect.objectContaining({ status: RideStatus.IN_PROGRESS }) }));
    expect(h.emit).toHaveBeenCalledWith('ride:status', expect.objectContaining({ ride: expect.objectContaining({ status: RideStatus.COMPLETED }) }));
  });
});
