require('node:fs').mkdirSync('checks', {recursive:true});
const fs=require('fs'), assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const site='http://127.0.0.1:5173';
const keys=fs.readFileSync(process.env.SAFEPATH_LOGIN_FILE || 'SafePath-Exam-Logins.txt','utf8').split(/\r?\n/).map(s=>s.trim());
const btn=(p,name)=>p.getByRole('button',{name}).first(), click=async(p,name)=>btn(p,name).click(), see=(p,t)=>p.getByText(t).first().waitFor();
const snap=async(p,n)=>p.screenshot({path:'checks/'+n+'.png',timeout:5000});
(async()=>{
const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--disable-gpu']});
const page=async(name,width=1366,height=768)=>{
const p=await b.newPage({viewport:{width,height}});p.setDefaultTimeout(18000);
p.on('pageerror',e=>console.log(name,'ERROR',e.message.slice(0,140)));
p.on('console',e=>{if(e.type()==='error' && !e.text().includes('Failed to load resource'))console.log(name,'console',e.text().slice(0,150))});
p.on('response',r=>{if(r.status()>=400 && r.url().startsWith(site)) console.log(name,r.status(),r.url().split('?')[0])});
return p};
const r=await page('passenger'),d=await page('driver',1060,825);
const login=async(p,n)=>{await p.goto(site+'/login');await p.locator('input[type=email]').fill(keys[n]);await p.locator('input[type=password]').fill(keys[n+1]);await p.locator('button[type=submit]').click();await p.waitForURL('**/'+(n===5?'map':'driver'));};
try{
await Promise.all([login(r,5),login(d,9)]);console.log('both signed in');
await d.getByRole('switch').waitFor(); await r.waitForTimeout(1200);
let online=async()=>{const sw=d.getByRole('switch');if(await sw.getAttribute('aria-checked')!=='true')await sw.click();await see(d,/Connected/)}
await online();
if(await btn(r,/Bengaluru/).isVisible()){
await snap(r,'planner');await click(r,/Hide sample risk/);await click(r,/Show sample risk/);
await click(r,/Bengaluru/); await click(r,/Calculate Safe Route/);
await btn(r,/Request Safe Ride/).waitFor();await r.waitForTimeout(1200);
console.log('routes',await r.locator('.sp-choice').count(),'tiles',await r.locator('.leaflet-tile-loaded').count());
if(await r.locator('.sp-choice').count()>1){await r.locator('.sp-choice').last().click();await r.locator('.sp-choice').first().click()}
await click(r,/comfort/i); await snap(r,'live');await click(r,/Request Safe Ride/);
}
if(await btn(r,/Cancel request/).isVisible() || !await r.locator('.sp-code b').count() && !(await btn(d,/Complete trip/).isVisible())){await click(d,/Accept Ride/);console.log('accepted')}
if(!await btn(d,/Complete trip/).isVisible()){
await r.locator('.sp-code b').waitFor();const pin=await r.locator('.sp-code b').innerText();assert.equal(pin.length,4);
await Promise.all([d.reload(),r.reload()]);await r.locator('.sp-code b').waitFor();assert.equal(await r.locator('.sp-code b').innerText(),pin);console.log('recovered on both sides');
await d.getByText(/Heading to pickup|Arrived at pickup/).first().waitFor();
if(await btn(d,/Simulate pickup/).isVisible())await click(d,/Simulate pickup/);
await r.locator('.custom-car-marker').waitFor();await snap(r,'approach');
await d.getByPlaceholder('4-digit code').fill(pin);await click(d,/Start trip/);console.log('arrived + code submitted')}
await click(d,/Simulate journey/);await r.waitForTimeout(2900);await snap(r,'trip');await snap(d,'driver');
await btn(d,/Complete trip/).click({timeout:35000});await click(r,/5 stars/);await see(r,/5\/5 saved/);console.log('completed, rated and saved');await snap(r,'receipt');assert.equal(await r.evaluate(()=>localStorage.getItem('demo_activeRoute')),null);await r.reload();await btn(r,/Bengaluru/).waitFor();assert.equal(await r.locator('.sp-code b').count(),0);console.log('completed booking cleared from storage and remains cleared after refresh')
}catch(e){console.log('FAIL',e.message.split('\n').slice(0,6).join(' ').slice(0,380));for(const [p,n] of [[r,'r'],[d,'d']]){await snap(p,n+'fail').catch(()=>{});console.log(n,p.url(),(await p.locator('body').innerText({timeout:2000}).catch(()=>'' )).replace(/\b\d{4}\b/g,'****').slice(0,500))};process.exitCode=1}finally{await b.close()}
})().catch(e=>{console.log(e.message.slice(0,220));process.exitCode=1})
