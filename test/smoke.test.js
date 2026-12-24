import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Event } from '../src/models/Event.js';
import { Video } from '../src/models/Video.js';
import { actionToken, verifyAction } from '../src/services/mail.js';
let server,base;
before(async()=>{
  server=createApp().listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  base='http://127.0.0.1:'+server.address().port;
});
after(()=>new Promise(resolve=>server.close(resolve)));
async function request(path,method='GET',body){
  const r=await fetch(base+path,{method,headers:body?{'Content-Type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})});
  return {status:r.status,body:await r.json()};
}
test('health and languages',async()=>{
  assert.equal((await request('/api/health')).body.ok,true);
  assert.equal((await request('/api/langs')).body.langs.length,7);
});
test('administrative mutations require authentication',async()=>{
  for(const path of ['/api/events','/api/videos','/api/gallery/folders','/api/uploads/upload-auth','/api/users']){
    assert.equal((await request(path,'POST',{})).status,401,path);
  }
});
test('raw page translations and private settings require authentication',async()=>{
  assert.equal((await request('/api/pages?lang=raw')).status,403);
  assert.equal((await request('/api/settings?lang=raw')).status,401);
});
test('newsletter requires explicit consent',async()=>{
  assert.equal((await request('/api/newsletter/subscribe','POST',{email:'a@example.com',consent:false})).status,400);
});
test('invalid action tokens are rejected',async()=>{
  assert.equal((await request('/api/account/reset','POST',{token:'bad',password:'longpassword'})).status,400);
  assert.equal((await request('/api/newsletter/confirm','POST',{token:'bad'})).status,400);
});
test('action tokens are purpose-bound',()=>{
  const token=actionToken('507f1f77bcf86cd799439011','unsubscribe');
  assert.equal(verifyAction(token,'unsubscribe').sub,'507f1f77bcf86cd799439011');
  assert.throws(()=>verifyAction(token,'reset-password'));
});
test('models validate required data',async()=>{
  await assert.rejects(new User({email:'x@example.com',password:'123',role:'invalid'}).validate());
  await assert.rejects(new Event({}).validate());
  await assert.rejects(new Video({title:{fr:'Titre'},videoUrl:'javascript:alert(1)'}).validate());
});
