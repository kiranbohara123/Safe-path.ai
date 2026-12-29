const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true});
  const baseUrl = process.argv[2] || 'https://safepath-ai-exam.onrender.com';
  try {
    for (const viewport of [{width: 1366, height: 768}, {width: 390, height: 844}]) {
      const page = await browser.newPage({viewport});
      page.setDefaultTimeout(45_000);
      await page.goto(`${baseUrl}/map`, {waitUntil: 'domcontentloaded'});
      await page.getByRole('button', {name: 'Bengaluru', exact: true}).click();
      await page.getByRole('button', {name: 'Calculate Safe Route'}).click();
      const pickup = page.getByRole('button', {name: 'Pickup: Cubbon Park, Bengaluru'});
      const destination = page.getByRole('button', {name: 'Destination: MG Road Metro, Bengaluru'});
      await pickup.waitFor();
      await destination.waitFor();
      assert(await pickup.isVisible());
      assert(await destination.isVisible());
      await pickup.click();
      assert.match(await page.locator('.sp-mapbox-endpoint-popup').innerText(), /Cubbon Park, Bengaluru/);
      await destination.click();
      assert.match(await page.locator('.sp-mapbox-endpoint-popup').innerText(), /MG Road Metro, Bengaluru/);
      console.log(`PASS endpoint badges and place details at ${viewport.width}px`);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => {console.error(error.message); process.exitCode = 1;});
