// Hosted paired-ride regression. SAFEPATH_CLOUD_LOGIN_FILE points to a private JSON file, never committed.
const {readFileSync}=require('node:fs'), assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const site=process.argv[2]||'https://safepath-ai-exam.onrender.com';
const rows=JSON.parse(readFileSync(process.env.SAFEPATH_CLOUD_LOGIN_FILE,'utf8').replace(/^\uFEFF/,''));
const credential=role=>rows.find(a=>a.role===role);
const button=(p,n)=>p.getByRole('button',{name:n,exact:true});
const details=p=>p.getByRole('region',{name:'Shared ride details'});
const waitText=(p,txt)=>p.getByText(txt,{exact:true}).first().waitFor();
(async()=>{
const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const r=await b.newPage({viewport:{width:1366,height:768}}),d=await b.newPage({viewport:{width:1100,height:850}});
for(const p of [r,d]) {p.setDefaultTimeout(25000); await p.route('**/api/v1/sos**',route=>route.abort());}
const login=async(p,role)=>{const c=credential(role);assert(c);await p.goto(site+'/login');await p.locator('input[type=email]').fill(c.email);await p.locator('input[type=password]').fill(c.password);await button(p,'Sign In').click();await p.waitForURL('**/'+(role==='driver'?'driver':'map'));assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('safepath_user')).isExamRideAccount),true);};
try {
await Promise.all([login(r,'passenger'),login(d,'driver')]);console.log('Both private paired accounts authenticated');
const sw=d.getByRole('switch',{name:'Driver online'});await sw.click();await d.getByText(/Connected/).first().waitFor();
// If the previous interrupted test left its own request pending, resume it.
await Promise.race([r.getByText('Requesting your ride',{exact:true}).waitFor(),button(r,'Bengaluru').waitFor()]);
if(!(await r.getByText('Requesting your ride',{exact:true}).isVisible())){
  await button(r,'Bengaluru').click();await button(r,'Calculate Safe Route').click();
  await r.getByRole('button',{name:/Request Safe Ride/}).first().click();
}
await waitText(d,'New Ride Request');await details(r).waitFor();await details(d).waitFor();
assert.match(await details(d).innerText(),/Cubbon Park, Bengaluru/);assert.match(await details(r).innerText(),/MG Road Metro, Bengaluru/);
await button(d,'Accept Ride').click();await waitText(r,'Driver on the way');await waitText(d,'Heading to pickup');console.log('Accepted and shared details confirmed');
await button(d,'Simulate pickup approach (demo)').click();
await Promise.all([r.locator('.custom-car-marker').first().waitFor(),d.locator('.custom-car-marker').first().waitFor()]);
await waitText(d,'Arrived at pickup');await waitText(r,'Driver arrived');
assert.match(await details(r).innerText(),/Pickup reached/);assert.match(await details(d).innerText(),/Pickup reached/);
const pin=await r.locator('.sp-code b').first().innerText();assert.match(pin,/^\d{4}$/);
await d.getByPlaceholder('4-digit code').fill(pin);await button(d,'Start trip').click();await waitText(r,'Trip in progress');console.log('Both moving driver markers and PIN pickup verified');
await button(d,'Simulate journey (demo)').click();
await button(d,'Complete trip').waitFor();
await r.waitForFunction(()=>document.querySelector('.custom-car-marker')!==null);
await d.waitForFunction(()=>[...document.querySelectorAll('button')].some(x=>x.textContent.trim()==='Complete trip'&&!x.disabled),{},{timeout:40000});
await button(d,'Complete trip').click();await r.getByRole('button',{name:'5 stars',exact:true}).waitFor();
await r.getByRole('button',{name:'5 stars',exact:true}).click();await r.getByText(/5\/5 saved/).waitFor();
console.log('PASS: real server request, isolated driver acceptance, synchronized simulated approach and trip, shared ride details, pickup PIN, destination completion and rating');
} finally {await b.close()}
})().catch(e=>{ console.error(e.message);process.exitCode=1 });
