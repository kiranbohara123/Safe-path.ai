import { examRideIdentity } from './exam-ride-pair';

const ids = ['507f1f77bcf86cd799439101','507f1f77bcf86cd799439102','507f1f77bcf86cd799439103','507f1f77bcf86cd799439104'];
const keys = ['EXAM_RIDE_PASSENGER_ID','EXAM_RIDE_DRIVER_ID','EXAM_RIDE_TEST_PASSENGER_ID','EXAM_RIDE_TEST_DRIVER_ID','EXAM_RIDE_UNTIL','EXAM_RIDE_TEST_UNTIL'];
const original = Object.fromEntries(keys.map(key => [key, process.env[key]]));
beforeEach(() => {
  keys.slice(0,4).forEach((key,index) => process.env[key]=ids[index]);
  keys.slice(4).forEach(key => process.env[key]=new Date(Date.now()+60000).toISOString());
});
afterEach(() => keys.forEach(key => { if (original[key] === undefined) delete process.env[key]; else process.env[key]=original[key]; }));
it('preserves the original pair and isolates the new test pair', () => {
  expect(examRideIdentity(ids[0])).toEqual({role:'passenger',key:ids[0]+':'+ids[1]});
  expect(examRideIdentity(ids[1])).toEqual({role:'driver',key:ids[0]+':'+ids[1]});
  expect(examRideIdentity(ids[2])).toEqual({role:'passenger',key:ids[2]+':'+ids[3]});
  expect(examRideIdentity(ids[3])).toEqual({role:'driver',key:ids[2]+':'+ids[3]});
  expect(examRideIdentity('other')).toBeNull();
});
it('expires the test pair without affecting the original', () => {
  process.env.EXAM_RIDE_TEST_UNTIL = new Date(0).toISOString();
  expect(examRideIdentity(ids[2])).toBeNull();
  expect(examRideIdentity(ids[1])?.role).toBe('driver');
});
it('rejects ambiguous pair configuration', () => {
  process.env.EXAM_RIDE_TEST_DRIVER_ID=ids[1];
  expect(ids.slice(0,3).map(examRideIdentity)).toEqual([null,null,null]);
});
