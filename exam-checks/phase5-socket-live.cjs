const {readFileSync} = require('node:fs');
const assert = require('node:assert/strict');
const {io} = require('socket.io-client');

const site = process.argv[2] || 'https://safepath-ai-exam.onrender.com';
const rows = JSON.parse(readFileSync(process.env.SAFEPATH_CLOUD_LOGIN_FILE, 'utf8').replace(/^\uFEFF/, ''));
const passenger = rows.find(row => row.role === 'passenger');
assert(passenger, 'Private demo-account file has no passenger');

(async () => {
  const login = await fetch(site + '/api/v1/auth/login', {method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({email: passenger.email, password: passenger.password})});
  assert.equal(login.status, 200, 'Passenger login failed');
  const auth = await login.json();
  assert.equal(auth.status, 'success');
  assert(auth.accessToken);
  const socket = io(site, {path: '/socket.io', transports: ['websocket'], auth: {token: auth.accessToken}, autoConnect: false});
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Socket connection timed out')), 15_000);
      socket.once('connect', () => {clearTimeout(timer); resolve();});
      socket.once('connect_error', () => {clearTimeout(timer); reject(new Error('Authenticated socket connection failed'));});
      socket.connect();
    });
    const ack = await new Promise((resolve, reject) => {
      socket.timeout(10_000).emit('intelligence:watch', {minLat: 40.7125, minLng: -74.0065,
        maxLat: 40.7135, maxLng: -74.0055}, (error, result) => error ? reject(new Error('Viewport watch timed out')) : resolve(result));
    });
    assert.equal(ack.ok, true);
    const hint = await new Promise(resolve => {
      const timer = setTimeout(() => resolve(null), 35_000);
      socket.once('intelligence:refresh_hint', event => {clearTimeout(timer); resolve(event);});
    });
    if (hint) {
      assert.equal(hint.type, 'intelligence:refresh_hint');
      assert.equal(hint.contractVersion, '5B.2');
      assert(Number.isSafeInteger(hint.version));
      assert.deepEqual(Object.keys(hint).sort(), ['contractVersion', 'generatedAt', 'type', 'version']);
    }
    socket.emit('intelligence:unwatch');
    console.log(hint ? 'PASS: changed-view hint carried no location or evidence' :
      'PASS: authenticated viewport watched with no unchanged-view hint');
  } finally {socket.disconnect();}
})().catch(error => {console.error(error.message); process.exitCode = 1;});
