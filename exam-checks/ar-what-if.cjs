// Regression test: no physical camera, microphone, GPS or alert is accessed.
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const origin=process.argv[2]||'https://safepath-ai-exam.onrender.com';
const backend=process.env.SAFEPATH_TEST_API||origin;
(async()=>{
const b=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
try{
const p=await b.newPage({viewport:{width:1366,height:820}});p.setDefaultTimeout(30000);
let errors=[],scenarioPosts=[],fail=false,emergencyRequests=0;
p.on('pageerror',e=>errors.push(e.message));
await p.route('**/api/v1/sos**',r=>{emergencyRequests++;return r.abort();});
await p.route('**/api/v1/navigation/**',async r=>{
 const request=r.request();const path=new URL(request.url()).pathname;
 if(path.endsWith('/simulate')){scenarioPosts.push(request.postDataJSON());if(fail)return r.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'Simulation temporarily unavailable'})});}
 if(backend===origin)return r.continue();
 const res=await fetch(backend+path,{method:request.method(),headers:{'Content-Type':'application/json'},body:request.postData()||undefined});
 return r.fulfill({status:res.status,contentType:'application/json',body:await res.text()});
});
await p.addInitScript(()=>{
 const t=window.__arTest={calls:0,stops:0,mode:'allow',pending:null};
 Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async opts=>{
  t.calls++;if(opts.audio!==false)throw new Error('AR tried to access microphone');
  if(t.mode==='deny')throw new DOMException('Permission denied','NotAllowedError');
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=240;
  const ctx=canvas.getContext('2d');let i=0;const paint=()=>{ctx.fillStyle=i++%2?'#087':'#075';ctx.fillRect(0,0,320,240);};paint();
  const timer=setInterval(paint,100),stream=canvas.captureStream(10);
  for(const track of stream.getTracks()){const stop=track.stop.bind(track);track.stop=()=>{t.stops++;clearInterval(timer);stop();};}
  if(t.mode==='pending')return new Promise(resolve=>{t.pending=()=>resolve(stream);});
  return stream;
 }});
});
await p.goto(origin+'/map');
await p.getByRole('button',{name:'Tools',exact:true}).click();
const ar=p.getByRole('button',{name:'AR Safe-Walk',exact:true});
await ar.click();await p.getByText('Camera live',{exact:true}).waitFor();
await p.waitForTimeout(1200);assert.equal(await p.evaluate(()=>window.__arTest.calls),1);
await p.getByRole('button',{name:'Close AR Safe-Walk'}).click();
assert.equal(await p.evaluate(()=>window.__arTest.stops),1);
await p.evaluate(()=>window.__arTest.mode='deny');await ar.click();await p.getByText('Camera unavailable',{exact:true}).waitFor();
assert.equal(await p.evaluate(()=>window.__arTest.calls),2);
await p.evaluate(()=>window.__arTest.mode='allow');await p.getByRole('button',{name:'Retry camera',exact:true}).click();await p.getByText('Camera live',{exact:true}).waitFor();assert.equal(await p.evaluate(()=>window.__arTest.calls),3);await p.keyboard.press('Escape');
assert.equal(await p.evaluate(()=>window.__arTest.stops),2);
await p.evaluate(()=>window.__arTest.mode='pending');await ar.click();await p.waitForFunction(()=>!!window.__arTest.pending);await p.keyboard.press('Escape');await p.evaluate(()=>window.__arTest.pending());await p.waitForFunction(()=>window.__arTest.stops===3);
console.log('PASS: single camera request, denied/retry, late permission cleanup, escape and no real camera or audio');
await p.getByRole('button',{name:'Bengaluru',exact:true}).click();
await p.getByRole('button',{name:'Calculate Safe Route',exact:true}).click();
await p.waitForFunction(()=>document.querySelectorAll('.sp-route').length===3);
await p.getByRole('button',{name:'What if?',exact:true}).click();
const dialog=p.getByRole('dialog',{name:'What if?'});
await dialog.waitFor();await dialog.getByText('Route Comparison',{exact:true}).waitFor();
assert.match(await dialog.innerText(),/Hypothetical/i);assert.match(await dialog.innerText(),/Evidence score/);assert.match(await dialog.innerText(),/100%/);
assert.equal(scenarioPosts.length,1);
await dialog.locator('#sim-time').fill('07:15');await dialog.locator('#sim-pref').selectOption('maximum_safety');
await dialog.getByRole('button',{name:'Simulate scenario',exact:true}).click();await dialog.getByText('Route Comparison',{exact:true}).waitFor();
const req=scenarioPosts.at(-1);assert.equal(req.scenario.routePreference,'maximum_safety');assert.equal(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(req.scenario.departureTime)),'07:15');
await dialog.getByRole('button',{name:'Keep scenario preview on map'}).click();await p.getByText(/Hypothetical scenario shown in purple/).waitFor();await p.getByRole('button',{name:'Clear preview'}).click();
assert.equal(await p.getByText(/Hypothetical scenario shown in purple/).count(),0);
fail=true;await p.getByRole('button',{name:'What if?',exact:true}).click();await dialog.getByText('Simulation Failed',{exact:true}).waitFor();await dialog.getByRole('button',{name:'Close simulator'}).click();
assert.equal(emergencyRequests,0);assert.deepEqual(errors,[]);
console.log('PASS: simulator opens immediately, result and preferences share one state, route-local time, preview/clear, visible failure and no runtime errors.');
}finally{await b.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
