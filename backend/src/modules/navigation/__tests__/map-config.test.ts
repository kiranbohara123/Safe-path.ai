import request from 'supertest';
import { app } from '../../../app';
import { env } from '../../../config/env';

const original = {token:env.MAPBOX_PUBLIC_TOKEN, satellite:env.MAPBOX_SATELLITE_ENABLED};
afterEach(() => {
  env.MAPBOX_PUBLIC_TOKEN=original.token;
  env.MAPBOX_SATELLITE_ENABLED=original.satellite;
});
it('keeps satellite off by default and exposes only a public map token', async () => {
  env.MAPBOX_PUBLIC_TOKEN='pk.test-only';
  env.MAPBOX_SATELLITE_ENABLED=false;
  const res=await request(app).get('/api/v1/map-config').expect(200);
  expect(res.body).toEqual({mapboxPublicToken:'pk.test-only',mapboxSatelliteEnabled:false});
  expect(res.headers['cache-control']).toBe('no-store');
});
it('allows satellite only when explicitly configured with a public token', async () => {
  env.MAPBOX_PUBLIC_TOKEN='pk.test-only';
  env.MAPBOX_SATELLITE_ENABLED=true;
  await request(app).get('/api/v1/map-config').expect(200,{mapboxPublicToken:'pk.test-only',mapboxSatelliteEnabled:true});
});
it('never returns a secret token or enables satellite without a public token', async () => {
  env.MAPBOX_PUBLIC_TOKEN='sk.test-only';
  env.MAPBOX_SATELLITE_ENABLED=true;
  await request(app).get('/api/v1/map-config').expect(200,{mapboxPublicToken:null,mapboxSatelliteEnabled:false});
});
