import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const variables = ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'OBSERVATION_FINGERPRINT_SECRET'];
const settings = variables.map(name => name + '=' + randomBytes(32).toString('hex'));
try {
  writeFileSync(new URL('../.env', import.meta.url), settings.join('\n') + '\n', {
    flag: 'wx', mode: 0o600
  });
  console.log('Created local settings for Docker Compose.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('Keeping the existing .env file.');
}
