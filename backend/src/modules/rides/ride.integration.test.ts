import http from 'http';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Server } from 'socket.io';
import { io as connect, Socket as ClientSocket } from 'socket.io-client';
import { setupRideSockets } from './ride.socket';
import { Ride, RideStatus } from './ride.model';

jest.mock('../../core/logger', () => ({ logger: { error: jest.fn(), info: jest.fn(), warn: jest.fn() } }));
jest.mock('../../config/env', () => ({ env: { NODE_ENV: 'test' } }));
const accounts = {
  rider: { id: '507f1f77bcf86cd799439012', isDriver: false, isVerified: true },
  driver: { id: '507f1f77bcf86cd799439013', isDriver: true, isVerified: true, firstName: 'Test', lastName: 'Driver' },
  other: { id: '507f1f77bcf86cd799439014', isDriver: true, isVerified: true },
  examPassenger: { id: '507f1f77bcf86cd799439015', isDriver: false, isVerified: false, firstName: 'Exam Passenger' },
  examDriver: { id: '507f1f77bcf86cd799439016', isDriver: false, isVerified: false, firstName: 'Exam', lastName: 'Driver' },
};
const connectClient = (url: string, account: keyof typeof accounts) => new Promise<ClientSocket>((resolve, reject) => {
  const client = connect(url, { auth: { account }, transports: ['websocket'], forceNew: true, reconnection: false });
  client.once('connect', () => resolve(client)); client.once('connect_error', reject);
});
const request = (socket: ClientSocket, event: string, data?: object): Promise<any> => new Promise((resolve, reject) => {
  const ack = (err: Error | null, result: any) => err ? reject(err) : resolve(result);
  if (data === undefined) socket.timeout(5000).emit(event, ack);
  else socket.timeout(5000).emit(event, data, ack);
});
const nextEvent = (socket: ClientSocket, event: string) => new Promise<any>((resolve, reject) => {
  const timeout = setTimeout(() => { socket.off(event, handle); reject(Error('No event: ' + event)); }, 5000);
  const handle = (data: any) => { clearTimeout(timeout); socket.off(event, handle); resolve(data); };
  socket.on(event, handle);
});

describe('Ride lifecycle over real Socket.IO transport and ephemeral MongoDB', () => {
  let mongo: MongoMemoryServer;
  let io: Server;
  let server: http.Server;
  let passenger: ClientSocket, driver: ClientSocket, other: ClientSocket;
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    server = http.createServer();
    io = new Server(server);
    // Test-only identities. Production uses the existing JWT socket middleware.
    io.use((socket, next) => {
      const account = accounts[socket.handshake.auth.account as keyof typeof accounts];
      if (!account) return next(new Error('Invalid test identity'));
      socket.data.user = account; next();
    });
    setupRideSockets(io);
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw Error('Test server port unavailable');
    const url = 'http://127.0.0.1:' + address.port;
    [passenger, driver, other] = await Promise.all([connectClient(url,'rider'), connectClient(url,'driver'), connectClient(url,'other')]);
  }, 60000);
  afterAll(async () => {
    [passenger, driver, other].filter(Boolean).forEach(client => client.disconnect());
    if (io) await new Promise<void>(resolve => io.close(() => resolve()));
    if (mongoose.connection.readyState) await mongoose.disconnect();
    if (mongo) await mongo.stop();
  }, 30000);
  it('confirms pickup and trip states across rider and driver and blocks a competing driver', async () => {
    expect((await request(driver,'ride:driver_online')).ok).toBe(true);
    expect((await request(other,'ride:driver_online')).ok).toBe(true);
    const incoming = nextEvent(driver,'ride:new_request');
    const booking = await request(passenger,'ride:request',{
      pickup:{lat:12.97,lng:77.59},destination:{lat:12.98,lng:77.60},
      routeGeometry:{type:'LineString',coordinates:[[77.59,12.97],[77.60,12.98]]}
    });
    expect(booking.ok).toBe(true);
    expect(booking.ride.driverLiveLocation).toBeUndefined();
    const id = booking.ride._id;
    expect((await incoming).ride._id).toBe(id);
    const accepted = nextEvent(passenger,'ride:accepted');
    expect((await request(driver,'ride:accept',{rideId:id})).ok).toBe(true);
    expect((await accepted).rideId).toBe(id);
    expect((await request(other,'ride:accept',{rideId:id})).ok).toBe(false);
    expect((await request(other,'ride:telemetry',{rideId:id,lat:12.97,lng:77.59})).ok).toBe(false);
    expect((await request(driver,'ride:start',{rideId:id})).ok).toBe(false);
    const approach = nextEvent(passenger,'ride:driver_location');
    expect((await request(driver,'ride:telemetry',{rideId:id,lat:12.974,lng:77.594,simulated:true})).ride.status).toBe(RideStatus.ACCEPTED);
    expect((await approach).status).toBe(RideStatus.ACCEPTED);
    const arrival = nextEvent(passenger,'ride:status');
    expect((await request(driver,'ride:telemetry',{rideId:id,lat:12.97,lng:77.59,simulated:true})).ride.status).toBe(RideStatus.ARRIVED);
    expect((await arrival).ride.status).toBe(RideStatus.ARRIVED);
    expect(booking.pickupCode).toMatch(/^\d{4}$/);
    const restored = await request(passenger,'ride:resume');
    expect(restored.pickupCode).toBe(booking.pickupCode);
    expect(restored.ride.simulated).toBe(true);
    expect((await request(driver,'ride:driver_online')).pickupCode).toBeUndefined();
    expect((await request(driver,'ride:start',{rideId:id,pickupCode:'0000'})).ok).toBe(false);
    const start=nextEvent(passenger,'ride:status');
    expect((await request(driver,'ride:start',{rideId:id,pickupCode:booking.pickupCode})).ok).toBe(true);
    expect((await start).ride.status).toBe(RideStatus.IN_PROGRESS);
    const finish=nextEvent(passenger,'ride:status');
    expect((await request(driver,'ride:complete',{rideId:id})).ok).toBe(true);
    expect((await finish).ride.status).toBe(RideStatus.COMPLETED);
    expect((await request(other,'ride:rate',{rideId:id,rating:5})).ok).toBe(false);
    expect((await request(passenger,'ride:rate',{rideId:id,rating:4})).ok).toBe(true);
    expect((await request(passenger,'ride:rate',{rideId:id,rating:1})).ok).toBe(false);
    expect((await Ride.findById(id))?.status).toBe(RideStatus.COMPLETED);
  },30000);

  it('isolates the expiring exam pair, shares telemetry, and requires arrival at destination', async () => {
    process.env.EXAM_RIDE_PASSENGER_ID = accounts.examPassenger.id;
    process.env.EXAM_RIDE_DRIVER_ID = accounts.examDriver.id;
    process.env.EXAM_RIDE_UNTIL = new Date(Date.now()+60_000).toISOString();
    const address=server.address();
    if (!address || typeof address==='string') throw Error('Test server unavailable');
    const url='http://127.0.0.1:'+address.port;
    const [demoRider,demoDriver]=await Promise.all([connectClient(url,'examPassenger'), connectClient(url,'examDriver')]);
    try {
      expect((await request(demoDriver,'ride:driver_online')).ok).toBe(true);
      const incoming=nextEvent(demoDriver,'ride:new_request');
      const booking=await request(demoRider,'ride:request',{
        pickup:{lat:12.97,lng:77.59},destination:{lat:12.98,lng:77.60},
        pickupName:'Public exam pickup',destinationName:'Public exam drop-off',routeDurationMinutes:7,
        routeGeometry:{type:'LineString',coordinates:[[77.59,12.97],[77.60,12.98]]},
      });
      expect(booking.ok).toBe(true);
      const id=booking.ride._id;
      expect(booking.ride.simulated).toBe(true);
      expect((await incoming).ride.pickupName).toBe('Public exam pickup');
      // A real driver's queue and acceptance endpoints must not expose the exam passenger.
      const normalQueue=await request(other,'ride:driver_online');
      expect(normalQueue.pending?.some((r:any)=>r._id===id)).toBeFalsy();
      expect((await request(other,'ride:accept',{rideId:id})).ok).toBe(false);
      const accepted=nextEvent(demoRider,'ride:accepted');
      expect((await request(demoDriver,'ride:accept',{rideId:id})).ok).toBe(true);
      expect((await accepted).ride.simulated).toBe(true);
      expect((await request(demoDriver,'ride:telemetry',{rideId:id,lat:12.97,lng:77.59,simulated:false})).ok).toBe(false);
      const approach=nextEvent(demoRider,'ride:driver_location');
      const location=await request(demoDriver,'ride:telemetry',{rideId:id,lat:12.973,lng:77.593,simulated:true});
      expect(location.ride.driverLiveLocation.coordinates).toEqual([77.593,12.973]);
      expect(await approach).toMatchObject({lat:12.973,lng:77.593,simulated:true});
      await request(demoDriver,'ride:telemetry',{rideId:id,lat:12.97,lng:77.59,simulated:true});
      expect((await request(demoDriver,'ride:start',{rideId:id,pickupCode:booking.pickupCode})).ok).toBe(true);
      expect((await request(demoDriver,'ride:complete',{rideId:id})).ok).toBe(false);
      const travel=nextEvent(demoRider,'ride:driver_location');
      expect((await request(demoDriver,'ride:telemetry',{rideId:id,lat:12.98,lng:77.60,simulated:true})).ok).toBe(true);
      expect(await travel).toMatchObject({destinationDistanceMeters:0,simulated:true});
      const finished=nextEvent(demoRider,'ride:status');
      expect((await request(demoDriver,'ride:complete',{rideId:id})).ok).toBe(true);
      expect((await finished).ride.status).toBe(RideStatus.COMPLETED);
      expect((await request(demoRider,'ride:rate',{rideId:id,rating:5})).ok).toBe(true);
    } finally {
      demoRider.disconnect(); demoDriver.disconnect();
      delete process.env.EXAM_RIDE_PASSENGER_ID;
      delete process.env.EXAM_RIDE_DRIVER_ID;
      delete process.env.EXAM_RIDE_UNTIL;
    }
  },30000);
});
