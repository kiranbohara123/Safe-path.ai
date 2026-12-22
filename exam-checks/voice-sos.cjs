const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

(async () => {
  const base = process.argv[2] || 'http://127.0.0.1:5173';
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  const emergencyRequests = [];
  await page.route('**/api/v1/sos**', async route => {
    emergencyRequests.push(route.request().url());
    await route.abort();
  });
  await page.addInitScript(() => {
    window.__voiceTest = { starts: 0, aborts: 0, current: null };
    class MockRecognition {
      processLocally = false;
      static available(options) {
        if (options.processLocally !== true) throw Error('Expected local recognition');
        return Promise.resolve('downloadable');
      }
      static install() { window.__voiceTest.installed = true; return Promise.resolve(true); }
      start() {
        window.__voiceTest.starts++;
        window.__voiceTest.current = this;
        queueMicrotask(() => this.onstart?.());
      }
      abort() { window.__voiceTest.aborts++; }
    }
    Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: MockRecognition });
    Object.defineProperty(window, 'webkitSpeechRecognition', { configurable: true, value: MockRecognition });
  });
  try {
    await page.goto(base + '/sos', { waitUntil: 'domcontentloaded' });
    const card = page.locator('div').filter({ has: page.getByRole('heading', { name: 'Voice Keyword SOS', exact: true }) })
      .filter({ has: page.getByRole('button', { name: 'Start listening', exact: true }) });
    await page.getByRole('heading', { name: 'Voice Keyword SOS', exact: true }).waitFor();
    assert.equal(await page.evaluate(() => window.__voiceTest.starts), 0);
    const status = page.getByRole('status').filter({ hasText: /Microphone off|Listening|Waiting|Speech recognition|permission|SOS activated|Could not/ });
    const start = () => page.getByRole('button', { name: 'Start listening', exact: true }).click();
    const emit = (transcript, isFinal = true) => page.evaluate(({ transcript, isFinal }) => {
      window.__voiceTest.current.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript }], { isFinal })] });
    }, { transcript, isFinal });
    await start();
    await page.getByText('Listening. Say', { exact: false }).waitFor();
    await emit('hello there');
    await emit('help safepath', false);
    assert.match(await status.innerText(), /Listening/);
    await emit('HELP SAFE PATH!');
    await page.getByText('Voice keyword detected. Simulated SOS activated; no alert was sent.', { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => window.__voiceTest.aborts), 1);
    await start();
    await page.getByRole('button', { name: 'Stop listening', exact: true }).click();
    await page.getByText('Listening stopped. Microphone off.', { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => window.__voiceTest.aborts), 2);
    await start();
    await page.evaluate(() => window.__voiceTest.current.onerror?.({ error: 'not-allowed' }));
    await page.getByText('Microphone or speech recognition permission was denied.', { exact: false }).waitFor();
    await page.getByRole('button', { name: 'Test sample keyword (no microphone)', exact: true }).click();
    await page.getByText('Sample keyword matched. Simulated SOS activated; no microphone or alert was used.', { exact: true }).waitFor();
    await start();
    const starts = await page.evaluate(() => window.__voiceTest.starts);
    await page.evaluate(() => window.__voiceTest.current.onend?.());
    await page.waitForFunction(previous => window.__voiceTest.starts > previous, starts);
    await page.getByText('Listening. Say', { exact: false }).waitFor();
    await page.getByRole('button', { name: 'Stop listening', exact: true }).click();
    await page.getByText('Listening stopped. Microphone off.', { exact: true }).waitFor();
    await start();
    await page.evaluate(() => window.__voiceTest.current.onerror?.({ error: 'network' }));
    await page.getByText('The browser speech service could not connect.', { exact: false }).waitFor();
    await page.getByRole('button', {name:'Set up on-device speech (language pack)', exact:true}).click();
    await page.getByText('English on-device speech is ready.', {exact:false}).waitFor();
    assert.equal(await page.evaluate(() => window.__voiceTest.installed), true);
    await page.getByRole('button', {name:'Start on-device listening',exact:true}).click();
    await page.getByText('Listening on device.', {exact:false}).waitFor();
    assert.equal(await page.evaluate(() => window.__voiceTest.current.processLocally), true);
    await emit('SAFE PATH HELP');
    await page.getByText('Voice keyword detected. Simulated SOS activated; no alert was sent.', {exact:true}).waitFor();
    // An armed listener survives an internal page navigation and recognizes HELP ME.
    await start();
    await page.getByText('Listening. Say', {exact:false}).waitFor();
    await page.getByRole('link',{name:'About Mission',exact:true}).click();
    await page.waitForURL('**/about');
    await page.getByLabel('Hands-free Voice SOS status',{exact:true}).waitFor();
    await emit('help me');
    await page.getByText('Simulated SOS triggered. No real alert sent.',{exact:true}).waitFor();
    await page.goto(base+'/sos');
    await page.getByRole('heading',{name:'Voice Keyword SOS',exact:true}).waitFor();
    await page.evaluate(() => {
      Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: undefined });
      Object.defineProperty(window, 'webkitSpeechRecognition', { configurable: true, value: undefined });
    });
    await start();
    await page.getByText('Speech recognition is unavailable in this browser.', { exact: false }).waitFor();
    assert.equal(emergencyRequests.length, 0);
    console.log('PASS: no auto-start, final keyword, unrelated/interim ignored, abort, denial, sample fallback, automatic restart, hands-free navigation, HELP ME, network failure, local setup, local listening and unsupported; no emergency requests.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
