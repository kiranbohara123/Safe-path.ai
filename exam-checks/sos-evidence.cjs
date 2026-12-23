const { chromium } = require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.argv[2]||'http://127.0.0.1:5179';
const live=base.startsWith('https://');
(async()=>{
 const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 const ctx=await b.newContext({viewport:{width:1366,height:768},geolocation:{latitude:12.9763,longitude:77.5929,accuracy:12},permissions:['camera','microphone','geolocation']});
 const gctx=await b.newContext({viewport:{width:390,height:844}});
 const p=await ctx.newPage(),g=await gctx.newPage();p.setDefaultTimeout(30000);g.setDefaultTimeout(30000);
 const forbidden=[]; const errors=[];p.on('pageerror',e=>errors.push(e.message));g.on('pageerror',e=>errors.push(e.message));
 let mock=null;
 for(const c of [ctx,gctx]){
  await c.route('**/api/v1/sos**',route=>{forbidden.push(route.request().url());return route.abort();});
  if(!live)await c.route('**/api/v1/voice-alerts**',async route=>{
   const req=route.request(),path=new URL(req.url()).pathname,method=req.method();let status=204,body=''; if(!live&&method!=='GET')console.log('Mock request',method,path.split('/').at(-1));
   if(method==='POST'){mock={id:'test-alert',shareToken:'a'.repeat(64),status:'armed',mediaBytes:0,expiresAt:new Date(Date.now()+86400000).toISOString()};status=201;body=JSON.stringify({data:mock});}
   else if(path.endsWith('/activate'))mock.status='active';
   else if(path.endsWith('/location'))mock.location=req.postDataJSON();
   else if(path.endsWith('/media')&&method==='PUT')mock.mediaBytes=100;
   else if(path.endsWith('/end'))mock.status='ended';
   else if(method==='DELETE')mock=null;
   else if(path.endsWith('/view')){status=mock?200:404;body=JSON.stringify({data:mock});}
   else if(path.endsWith('/view/media')) {status=mock?200:404;body=Buffer.from([0x1a,0x45,0xdf,0xa3]);}
   await route.fulfill({status,body,contentType:path.endsWith('/view/media')?'video/webm':'application/json'});
  });
 }
 await ctx.addInitScript(({live})=>{
  if(!live){localStorage.setItem('safepath_token','synthetic-token');localStorage.setItem('safepath_user',JSON.stringify({id:'test-profile',name:'Test passenger',email:'test@example.invalid',isDriver:false,isExamRideAccount:true}));}
  window.__test={spoken:[],cancel:0,recognizer:null,recordingStarts:0};
  const fixed=()=>({coords:{latitude:12.9763,longitude:77.5929,accuracy:12},timestamp:Date.now()});Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(callback){queueMicrotask(()=>callback(fixed()));},watchPosition(callback){queueMicrotask(()=>callback(fixed()));return setInterval(()=>callback(fixed()),5000);},clearWatch(id){clearInterval(id);}}});
  Object.defineProperty(window,'DeviceMotionEvent',{configurable:true,value:class extends Event {static requestPermission(){return Promise.resolve('granted')}}});
  const voices=[{name:'Microsoft David',lang:'en-US'},{name:'Microsoft Zira',lang:'en-US'}];
  Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>voices,addEventListener(){},removeEventListener(){},cancel(){window.__test.cancel++},speak(u){window.__test.spoken.push({voice:u.voice.name,text:u.text});u.onstart?.();}}});
  Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class{constructor(text){this.text=text;}}});
  class Recognition{start(){window.__test.recognizer=this;queueMicrotask(()=>this.onstart?.());}abort(){}}
  Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:Recognition});Object.defineProperty(window,'webkitSpeechRecognition',{configurable:true,value:Recognition});
  const orig=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=(opts)=>{window.__test.recordingStarts++;return orig(opts);};
 },{live});
 try{
  if(live){const rows=JSON.parse(fs.readFileSync(process.env.SAFEPATH_CLOUD_LOGIN_FILE,'utf8').replace(/^\uFEFF/,''));const a=rows.find(r=>r.role==='passenger');await p.goto(base+'/login',{timeout:100000});await p.locator('input[type=email]').fill(a.email);await p.locator('input[type=password]').fill(a.password);await p.getByRole('button',{name:'Sign In',exact:true}).click();await p.waitForURL('**/map');}
  await p.goto(base+'/sos',{waitUntil:'domcontentloaded',timeout:60000});await p.getByRole('heading',{name:'Voice Keyword SOS',exact:true}).waitFor();
  await p.getByRole('button',{name:'Trigger Fake Call Now'}).click();await p.getByRole('button',{name:'Accept',exact:true}).click();await p.getByText('Simulated caller speaking',{exact:true}).waitFor();
  assert.equal(await p.evaluate(()=>document.querySelector('audio').paused),false);assert.ok(await p.evaluate(()=>document.querySelector('audio').duration)>2);await p.getByRole('button',{name:'Mute voice'}).click();await p.getByText('Voice muted.',{exact:false}).waitFor();await p.getByLabel('Caller voice').selectOption('Microsoft Zira');await p.getByRole('button',{name:'Replay voice'}).click();assert.equal(await p.evaluate(()=>window.__test.spoken[0].voice),'Microsoft Zira');await p.getByRole('button',{name:'End fake call'}).click();console.log('PASS fake call: female voice selection, accept/replay/mute/end');
  const hold=p.getByRole('button',{name:/SOS/i}).filter({hasText:/HOLD/i}).first();await hold.scrollIntoViewIfNeeded();const rect=await hold.boundingBox();assert(rect);await p.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await p.mouse.down();await p.waitForTimeout(300);await p.mouse.up();await p.waitForTimeout(3200);assert.equal(await p.getByText('SOS PREVIEW ACTIVE',{exact:true}).count(),0);
  await hold.focus(); await p.keyboard.down('Space'); await p.waitForTimeout(3200); await p.keyboard.up('Space'); await p.getByText('SOS PREVIEW ACTIVE',{exact:true}).waitFor();await p.getByPlaceholder('Enter 4-digit PIN').fill('1234');await p.getByRole('button',{name:'Verify',exact:true}).click();await p.getByText('SOS PREVIEW ACTIVE',{exact:true}).waitFor({state:'hidden'});
  const motion=()=>p.evaluate(()=>{const e=new Event('devicemotion');Object.defineProperty(e,'acceleration',{value:{x:20,y:0,z:0}});window.dispatchEvent(e);});
  for(let i=0;i<3;i++){await motion();await p.waitForTimeout(300);}assert.equal(await p.getByText('SOS PREVIEW ACTIVE',{exact:true}).count(),0);
  await p.getByRole('checkbox',{name:'Enable shake SOS'}).click();await p.waitForFunction(()=>document.querySelector('input[aria-label="Enable shake SOS"]').checked);for(let i=0;i<3;i++){await motion();await p.waitForTimeout(300);}await p.getByText('SOS PREVIEW ACTIVE',{exact:true}).waitFor();await p.getByPlaceholder('Enter 4-digit PIN').fill('1234');await p.getByRole('button',{name:'Verify',exact:true}).click();await p.getByText('SOS PREVIEW ACTIVE',{exact:true}).waitFor({state:'hidden'});await p.getByRole('checkbox',{name:'Enable shake SOS'}).uncheck();console.log('PASS early release, three-second hold, opt-in shake and local SOS deactivation');
  await p.getByRole('checkbox',{name:/Prepare private guardian link/}).check();await p.getByRole('button',{name:'Enable keyword video + audio recording'}).click();await p.getByText('Ready. A spoken SOS keyword',{exact:false}).waitFor();const link=p.getByRole('textbox',{name:'Private guardian link'}).first();await link.waitFor();const privateUrl=await link.inputValue();assert(privateUrl.startsWith(base+'/voice-alert#'));await g.goto(privateUrl,{waitUntil:'domcontentloaded',timeout:60000});await g.getByText(/Armed.*waiting for the SOS keyword/).waitFor();await g.getByText('GPS unavailable. No location has been received.',{exact:true}).waitFor();await p.bringToFront();
  const starts=await p.evaluate(()=>window.__test.recordingStarts);await p.getByRole('button',{name:'Test sample keyword (no microphone)'}).click();assert.equal(await p.evaluate(()=>window.__test.recordingStarts),starts);await p.getByRole('button',{name:'Dismiss preview'}).click();
  await p.getByRole('button',{name:'Start listening',exact:true}).click();await p.getByText('Listening. Say',{exact:false}).waitFor();await p.evaluate(()=>window.__test.recognizer.onresult({resultIndex:0,results:[Object.assign([{transcript:'HELP ME'}],{isFinal:true})]}));
  await p.getByText('Recording camera and microphone',{exact:false}).first().waitFor();await p.getByText(/SOS session activated/).first().waitFor();await p.getByText(/GPS shared at/).first().waitFor();await g.getByText('Recent GPS fix',{exact:true}).waitFor();await p.waitForTimeout(2000);await p.getByRole('button',{name:'Stop recording',exact:true}).first().click();
  await p.getByText('Recording saved in backend storage.',{exact:false}).first().waitFor();await p.getByRole('link',{name:'Download recording'}).first().waitFor();await g.getByRole('button',{name:'Load recording'}).waitFor();await g.getByRole('button',{name:'Load recording'}).click();await g.getByLabel('Guardian SOS recording').waitFor();if(live)await g.waitForFunction(()=>document.querySelector('video')?.readyState>=1);
  await p.getByRole('button',{name:'Delete backend evidence and revoke link'}).first().click();await p.getByText('Backend recording deleted and guardian link revoked.',{exact:true}).first().waitFor();await g.getByRole('alert').filter({hasText:/Cannot refresh/}).waitFor();assert.equal(await g.getByLabel('Guardian SOS recording').count(),0);console.log('PASS keyword -> synthetic media and GPS -> private guardian view -> recording -> revoke');
  assert.deepEqual(forbidden,[]);assert.deepEqual(errors,[]);console.log('PASS no real emergency REST requests or runtime errors');
 }finally{if(live){try{const del=p.getByRole('button',{name:'Delete backend evidence and revoke link'}).first();if(await del.isVisible())await del.click({timeout:3000});}catch{}}await b.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
