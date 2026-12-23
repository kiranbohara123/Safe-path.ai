import express from 'express';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import router, { VoiceAlert } from '../voice-alert.routes';

jest.mock('../../../middlewares/auth.middleware', () => ({ protect: (req:any,res:any,next:any) => {
  const id=req.get('Authorization'); if(!id) return res.sendStatus(401); req.user={id}; next();
}}));
const owner='507f1f77bcf86cd799439101', other='507f1f77bcf86cd799439102', outside='507f1f77bcf86cd799439105';
const app=express(); app.use(express.json()); app.use('/voice-alerts', router); app.use((err:any,_req:any,res:any,_next:any)=>res.status(err.code==='LIMIT_FILE_SIZE'?413:500).json({error:'request failed'}));
let mongo:MongoMemoryServer;
beforeAll(async()=>{
  process.env.EXAM_RIDE_PASSENGER_ID=owner;process.env.EXAM_RIDE_DRIVER_ID=other;process.env.EXAM_RIDE_UNTIL=new Date(Date.now()+120000).toISOString();
  mongo=await MongoMemoryServer.create();await mongoose.connect(mongo.getUri()); await VoiceAlert.init();
},60000);
afterAll(async()=>{await mongoose.disconnect();if(mongo)await mongo.stop();delete process.env.EXAM_RIDE_PASSENGER_ID;delete process.env.EXAM_RIDE_DRIVER_ID;delete process.env.EXAM_RIDE_UNTIL;});
it('requires authorization and consent, shares fresh mock GPS and bounded video, isolates owners, revokes links',async()=>{
 const base='/voice-alerts';
 expect((await request(app).post(base).send({consent:true})).status).toBe(401);
 expect((await request(app).post(base).set('Authorization',outside).send({consent:true})).status).toBe(403);
 expect((await request(app).post(base).set('Authorization',owner).send({consent:false})).status).toBe(400);
 const created=await request(app).post(base).set('Authorization',owner).send({consent:true});expect(created.status).toBe(201);
 const {id,shareToken}=created.body.data;const path=base+'/'+id;
 expect(created.body.data.status).toBe('armed');
 expect((await request(app).patch(path+'/activate').set('Authorization',other)).status).toBe(404);
 const location={latitude:12.9763,longitude:77.5929,accuracy:12,timestamp:Date.now()};
 expect((await request(app).put(path+'/location').set('Authorization',other).send(location)).status).toBe(404);
 expect((await request(app).put(path+'/location').set('Authorization',owner).send(location)).status).toBe(404);
 expect((await request(app).patch(path+'/activate').set('Authorization',owner)).status).toBe(204);
 expect((await request(app).put(path+'/location').set('Authorization',owner).send({...location,timestamp:0})).status).toBe(400);
 expect((await request(app).put(path+'/location').set('Authorization',owner).send(location)).status).toBe(204);
 expect((await request(app).get(base+'/view')).status).toBe(404);
 const view=await request(app).get(base+'/view').set('X-SafePath-Share',shareToken);expect(view.status).toBe(200);expect(view.body.data.location.latitude).toBe(location.latitude);expect(view.body.data.shareHash).toBeUndefined();
 expect((await request(app).put(path+'/media').set('Authorization',owner).attach('media',Buffer.from('invalid'),{filename:'fake.webm',contentType:'video/webm'})).status).toBe(400);
 const blob=Buffer.from([0x1a,0x45,0xdf,0xa3,1,2,3]);
 expect((await request(app).put(path+'/media').set('Authorization',other).attach('media',blob,{filename:'test.webm',contentType:'video/webm'})).status).toBe(404);
 expect((await request(app).patch(path+'/end').set('Authorization',owner)).status).toBe(204);
 expect((await request(app).put(path+'/location').set('Authorization',owner).send(location)).status).toBe(404);
 expect((await request(app).put(path+'/media').set('Authorization',owner).attach('media',blob,{filename:'test.webm',contentType:'video/webm'})).status).toBe(204);
 expect((await request(app).get(base+'/view/media').set('X-SafePath-Share',shareToken)).status).toBe(200);
 expect((await request(app).delete(path).set('Authorization',other)).status).toBe(404);
 expect((await request(app).delete(path).set('Authorization',owner)).status).toBe(204);
 expect((await request(app).get(base+'/view').set('X-SafePath-Share',shareToken)).status).toBe(404);
 expect((await request(app).get(base+'/view/media').set('X-SafePath-Share',shareToken)).status).toBe(404);
});
