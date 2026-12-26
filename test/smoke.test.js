import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Event } from '../src/models/Event.js';
import { Video } from '../src/models/Video.js';
import { actionToken, verifyAction } from '../src/services/mail.js';
import { newsletterMessages, invitationMessages } from '../src/services/newsletterMessages.js';
import { SUPPORTED_LANGS } from '../src/models/helpers/i18n.js';
import { smtpConfigured, smtpOptions } from '../src/config/smtp.js';
import { parseTrustProxyHops } from '../src/config/env.js';
import { parseCorsOrigins } from '../src/config/cors.js';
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

test('CORS accepte plusieurs origines exactes et refuse les autres',async()=>{
  assert.deepEqual(parseCorsOrigins(' https://mission-emmaus.org/, https://www.mission-emmaus.org,https://mission-emmaus.org '),
    ['https://mission-emmaus.org','https://www.mission-emmaus.org']);
  for(const value of ['*','null','https://*.example.org','https://example.org/path','https://user:secret@example.org'])
    assert.throws(()=>parseCorsOrigins(value));
  for(const origin of ['https://mission-emmaus.org','https://www.mission-emmaus.org']){
    const r=await fetch(base+'/api/health',{method:'OPTIONS',headers:{Origin:origin,
      'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type,authorization'}});
    assert.equal(r.status,204);
    assert.equal(r.headers.get('access-control-allow-origin'),origin);
    assert.equal(r.headers.get('access-control-allow-credentials'),'true');
    assert.match(r.headers.get('vary'),/Origin/i);
  }
  const denied=await fetch(base+'/api/health',{headers:{Origin:'https://untrusted.example'}});
  assert.equal(denied.status,403);
  assert.equal(denied.headers.get('access-control-allow-origin'),null);
  assert.equal((await fetch(base+'/api/health')).status,200);
});
test('administrative mutations require authentication',async()=>{
  for(const path of ['/api/events','/api/videos','/api/gallery/folders','/api/uploads/upload-auth','/api/users']){
    assert.equal((await request(path,'POST',{})).status,401,path);
  }
});
test('raw page translations and private settings require authentication',async()=>{
  assert.equal((await request('/api/pages?lang=raw')).status,403);
  assert.equal((await request('/api/settings?lang=raw')).status,401);
  for(const path of ['/api/pages/about.hero?lang=raw','/api/events?lang=raw',
    '/api/videos/000000000000000000000000?lang=all','/api/gallery/folders?lang=raw',
    '/api/gallery/folders/000000000000000000000000?lang=raw','/api/gallery/images?lang=raw']){
    assert.equal((await request(path)).status,403,path);
  }
});
test('newsletter requires explicit consent',async()=>{
  assert.equal((await request('/api/newsletter/subscribe','POST',{email:'a@example.com',consent:false})).status,400);
  assert.equal((await request('/api/newsletter/subscribe','POST',{email:'a@example.com',consent:true,language:'invalid'})).status,400);
});
test('newsletter messages cover every supported language',()=>{
  for(const lang of SUPPORTED_LANGS){
    const labels=newsletterMessages(lang);
    for(const key of ['subject','confirm','unsubscribe'])assert.ok(labels[key],lang+':'+key);
    const invitation=invitationMessages(lang);
    assert.ok(invitation.subject && invitation.body);
  }
});
test('SMTP accepte le nom historique du mot de passe et privilégie SMTP_PASSWORD',()=>{
  const env={SMTP_HOST:'localhost',MAIL_FROM:'a@example.test',SMTP_USER:'user',SMTP_PASS:'legacy'};
  assert.equal(smtpConfigured(env),true);
  assert.equal(smtpOptions(env).auth.pass,'legacy');
  assert.equal(smtpOptions({...env,SMTP_PASSWORD:'current'}).auth.pass,'current');
  assert.equal(smtpConfigured({...env,SMTP_PASS:''}),false);
});
test('le nombre de mandataires de confiance est explicite et limité',()=>{
  assert.equal(parseTrustProxyHops(undefined),0);
  assert.equal(parseTrustProxyHops('2'),2);
  for(const value of ['true','-1','6','1.5'])assert.throws(()=>parseTrustProxyHops(value));
});
test('invalid action tokens are rejected',async()=>{
  assert.equal((await request('/api/account/reset','POST',{token:'bad',password:'longpassword'})).status,400);
  assert.equal((await request('/api/account/activate','POST',{token:'bad',password:'longpassword'})).status,400);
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
