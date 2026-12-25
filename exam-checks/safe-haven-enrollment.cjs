// Fully isolated browser exercise: temporary MongoDB, real enrollment routes and signed test accounts.
const path=require('path'), assert=require('assert/strict'), fs=require('fs'), os=require('os');
const {createRequire}=require('module');
const backendRequire=createRequire(path.resolve(__dirname,'../backend/package.json'));
process.env.NODE_ENV='test';
process.env.TS_NODE_PROJECT=path.resolve(__dirname,'../backend/tsconfig.json');
backendRequire('ts-node/register/transpile-only');
const express=backendRequire('express'), mongoose=backendRequire('mongoose');
const {MongoMemoryServer}=backendRequire('mongodb-memory-server');
const {User,Role}=backendRequire('./src/modules/users/user.model.ts');
const {AuthService}=backendRequire('./src/modules/auth/auth.service.ts');
const {SafeHavenEnrollment}=backendRequire('./src/modules/safe-places/safe-haven-enrollment.model.ts');
const router=backendRequire('./src/modules/safe-places/safe-haven-enrollment.routes.ts').default;
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..');
async function test(){
 let mongo,server,browser;
 try {
   console.log('Starting isolated database');mongo=await MongoMemoryServer.create();await mongoose.connect(mongo.getUri());await SafeHavenEnrollment.init();
   console.log('Building frontend for isolated browser');
   const output=fs.mkdtempSync(path.join(os.tmpdir(),'safepath-enrollment-'));
   await (await import('vite')).build({root,build:{outDir:output,emptyOutDir:false}});
   const api=express();api.use(express.json());api.use('/api/v1/safe-haven-enrollments',router);
   api.use(express.static(output));api.get('/safe-haven-enrollment',(req,res)=>res.sendFile(path.join(output,'index.html')));
   api.use((err,req,res,next)=>res.status(err.statusCode||500).json({message:err.message}));
   server=await new Promise(resolve=>{const s=api.listen(0,'127.0.0.1',()=>resolve(s));});
   const url='http://127.0.0.1:'+server.address().port+'/safe-haven-enrollment';
   console.log('Opening browser');
   browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
   async function pageFor(role,email,viewport){
     const u=await User.create({firstName:'Synthetic',lastName:'Test',email,password:'Test-only-123456',role});
     const token=AuthService.generateAccessToken(u.id,role);
     const context=await browser.newContext({viewport});
     await context.addInitScript(({token,id,email})=>{localStorage.setItem('safepath_token',token);localStorage.setItem('safepath_user',JSON.stringify({id,name:'Test',email,isDriver:false}));},{token,id:u.id,email});
     const page=await context.newPage();await page.goto(url);return page;
   }
   const anon=await browser.newPage();await anon.goto(url);await anon.getByText('Sign in with your own account').waitFor();console.log('Anonymous prompt passed');
   const applicant=await pageFor(Role.USER,'rep@example.invalid',{width:390,height:844});
   await applicant.getByLabel('Facility name').fill('Synthetic Browser Hospital');
   await applicant.getByLabel('Public facility address').fill('Test road');
   await applicant.getByLabel('Latitude',{exact:true}).fill('12.97');
   await applicant.getByLabel('Longitude',{exact:true}).fill('77.59');
   await applicant.getByLabel('Official role').fill('Test representative');
   await applicant.getByLabel('Official work email').fill('test@example.invalid');
   await applicant.getByLabel('I am authorized').check();
   await applicant.getByLabel('I consent').check();
   await applicant.getByRole('button',{name:'Submit enrollment'}).click();
   await applicant.getByText(/pending.*Alerts disabled/,{exact:true}).waitFor();console.log('Applicant pending status passed');
   assert(await applicant.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'mobile overflow');
   const admin=await pageFor(Role.ADMIN,'reviewer@example.invalid',{width:1366,height:900});
   await admin.getByRole('heading',{name:'Administrator review'}).waitFor();console.log('Admin review page passed');
   await admin.getByText('Synthetic Browser Hospital',{exact:false}).waitFor();
   assert(await admin.getByRole('button',{name:'Approve enrollment'}).isDisabled());
   await admin.getByLabel('Review note').fill('Synthetic test verification only');
   await admin.getByLabel('Facility, representative authority and consent').check();
   await admin.getByRole('button',{name:'Approve enrollment'}).click();
   await admin.getByText(/approved.*Alerts disabled/,{exact:true}).waitFor();
   await applicant.reload();await applicant.getByText(/approved.*Alerts disabled/,{exact:true}).waitFor();
   applicant.once('dialog',dialog=>dialog.accept());
   await applicant.getByRole('button',{name:'Withdraw'}).click();
   await applicant.getByText(/withdrawn.*Alerts disabled/,{exact:true}).waitFor();
   await admin.reload();await admin.getByText(/withdrawn.*Alerts disabled/,{exact:true}).waitFor();
   assert.equal(await SafeHavenEnrollment.countDocuments({status:'withdrawn'}),1);
   console.log('PASS anonymous sign-in prompt, mobile representative enrollment, separate administrator review, explicit verification, approved status persisted, withdrawal, no dispatch');
 } catch(error) {console.error(error);throw error;} finally {
   if(browser)await browser.close();if(server)await new Promise(resolve=>server.close(resolve));await mongoose.disconnect();if(mongo)await mongo.stop();
 }
}
test().catch(e=>{console.error(e);process.exitCode=1;});
