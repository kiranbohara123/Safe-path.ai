import { aiService } from './src/services/ai/ai.service';

async function test() {
  const res = await aiService.predictCrimeRisk({lat: 40.7128, lng: -74.0060}, 1000);
  console.log('RESPONSE:', JSON.stringify(res, null, 2));
}

test().catch(console.error);
