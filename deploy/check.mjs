// Use only against the disposable local stack in compose.check.yaml.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { io } from 'socket.io-client';

const base = 'http://127.0.0.1:18137';
const origin = 'https://exam.invalid';
const get = (path, options) => fetch(base + path, options);
const health = await get('/health');
assert.equal(health.status, 200);
assert.equal((await health.json()).status, 'ok');
for (const route of ['/', '/login', '/map', '/driver', '/ride-demo']) {
  const page = await get(route);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy'), /wss:\/\/exam\.invalid/);
  const html = await page.text();
  assert.doesNotMatch(html, /@vite\/client|src\/main\.tsx/);
  const script = html.match(/src="(\/assets\/[^"]+\.js)"/)[1];
  const js = await get(script);
  assert.equal(js.status, 200);
  assert.doesNotMatch(await js.text(), /https?:\/\/(localhost|127\.0\.0\.1):(?:5000|5173)/);
}
assert.equal((await get('/api/missing')).status, 404);
assert.equal((await get('/api-docs')).status, 404);
assert.equal((await get('/api/v1/users/profile')).status, 401);
assert.equal((await get('/api/v1/users/profile', {headers: {origin: 'https://other.invalid'}})).status, 403);
assert.equal((await get('/socket.io/?EIO=4&transport=polling', {headers: {origin: 'https://other.invalid'}})).status, 403);
console.log('Production SPA, health, API, origin and socket restrictions passed');

const identity = { firstName: 'Smoke', lastName: 'Test', email: randomUUID() + '@example.invalid', password: randomUUID() };
const headers = { origin, 'Content-Type': 'application/json' };
for (const action of ['register', 'login']) {
  const response = await get('/api/v1/auth/' + action, { method: 'POST', headers, body: JSON.stringify(identity) });
  assert.equal(response.status, action === 'register' ? 201 : 200);
  if (action === 'login') {
    const {accessToken} = await response.json();
    const socket = io(base, {transports:['websocket'], extraHeaders:{origin}, auth:{token:accessToken}, reconnection:false});
    try {
      await new Promise((resolve, reject) => socket.once('connect', resolve).once('connect_error', reject));
      const result = await socket.timeout(5000).emitWithAck('ride:resume');
      assert.equal(result.ok, true);
      assert.equal(result.ride, undefined);
      console.log('Registration, login and authenticated WebSocket ride recovery passed');
    } finally { socket.close(); }
  }
}
