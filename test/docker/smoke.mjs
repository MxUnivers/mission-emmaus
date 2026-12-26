import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const project='emmaus-verify-'+randomBytes(6).toString('hex');
const probe=createServer();
await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));
const port=probe.address().port;
await new Promise(resolve=>probe.close(resolve));
const base='http://127.0.0.1:'+port;
const env={...process.env,REDIS_PASSWORD:'0123456789abcdef0123456789abcdef',PUBLIC_SITE_URL:base,
  WEB_PORT:String(port),COMPOSE_TRUST_PROXY_HOPS:'1'};
const prefix=['compose','--env-file','test/docker/verify.env','-p',project,'-f','compose.yaml','-f','test/docker/compose.verify.yaml'];
function docker(args,capture=false){
  const result=spawnSync('docker',args,{cwd:root,env,encoding:'utf8',timeout:900000,
    stdio:capture?'pipe':'inherit',maxBuffer:8*1024*1024});
  if(result.error || result.status!==0)throw new Error('Commande Docker en échec : '+args.slice(0,3).join(' '));
  return result.stdout?.trim();
}
const compose=(args,capture=false)=>docker([...prefix,...args],capture);
const inApi=code=>compose(['exec','-T','--index','1','api','node','--input-type=module','-e',code],true);
async function request(route,{method='GET',body,token,status=200}={}){
  const response=await fetch(base+route,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),
    ...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});
  assert.equal(response.status,status,route);
  return response.json();
}
async function eventually(check){
  for(let i=0;i<30;i++){if(await check())return;await delay(1000);}
  throw new Error('Délai de vérification dépassé.');
}
let created=false;
try{
  // Refuser toute configuration qui pourrait utiliser les services de production.
  const endpoint=docker(['context','inspect','--format','{{.Endpoints.docker.Host}}'],true);
  for(const host of [endpoint,process.env.DOCKER_HOST].filter(Boolean))
    assert.match(host,/^(?:npipe|unix):\/\//,'Les essais nécessitent un moteur Docker local.');
  const config=JSON.parse(compose(['config','--format','json'],true));
  const a=config.services.api.environment;
  const allowed=new Set(['NODE_ENV','PORT','REDIS_URL','FRONTEND_URL','PUBLIC_SITE_URL','TRUST_PROXY_HOPS',
    'MONGO_URI','JWT_SECRET','IMAGEKIT_PUBLIC_KEY','IMAGEKIT_PRIVATE_KEY','IMAGEKIT_URL_ENDPOINT',
    'SMTP_HOST','SMTP_PORT','SMTP_SECURE','SMTP_USER','SMTP_PASSWORD','SMTP_PASS','MAIL_FROM','EXPECTED_MONGO_DB']);
  assert.ok(Object.keys(a).every(k=>allowed.has(k)),'Variables inattendues dans le conteneur API.');
  assert.equal(a.MONGO_URI,'mongodb://mongo:27017/emmaus_docker_verify');
  assert.equal(a.SMTP_HOST,'smtp');assert.equal(a.PUBLIC_SITE_URL,base);
  assert.ok(a.REDIS_URL.endsWith('@redis:6379/0'));
  assert.equal(config.services.web.ports[0].host_ip,'127.0.0.1');
  assert.equal(config.services.web.ports[0].published,String(port));
  console.log('Projet de test isolé : '+project);
  created=true;
  compose(['build','--quiet','api','web']);
  compose(['up','-d','--wait','--wait-timeout','180','mongo','redis','smtp']);
  compose(['run','--rm','--no-deps','api','npm','run','db:prepare']);
  compose(['up','-d','--wait','--wait-timeout','180','--scale','api=2','api','web']);
  await request('/api/ready');
  const html=await fetch(base+'/admin/pages').then(r=>r.text());
  assert.match(html,/id="root"/);
  inApi(`import mongoose from 'mongoose';import {User} from './src/models/User.js';
    if(process.env.MONGO_URI!=='mongodb://mongo:27017/emmaus_docker_verify')throw Error('Base inattendue');
    await mongoose.connect(process.env.MONGO_URI);await User.create({email:'admin@verify.test',password:'Verification-only-12345',role:'superadmin'});await mongoose.disconnect();`);
  const admin=await request('/api/auth/login',{method:'POST',body:{email:'admin@verify.test',password:'Verification-only-12345'}});
  const visitor=await request('/api/auth/register',{method:'POST',status:201,body:{email:'visitor@verify.test',password:'Verification-only-12345',name:'Visiteur'}});
  await request('/api/newsletter/subscribe',{method:'POST',status:202,body:{email:'visitor@verify.test',language:'en',consent:true}});
  const token=inApi(`import mongoose from 'mongoose';import {MailJob} from './src/models/MailJob.js';
    await mongoose.connect(process.env.MONGO_URI);const j=await MailJob.findOne({to:'visitor@verify.test',kind:'transactional'}).lean();
    console.log(new URL(j.text.match(/https?:\\/\\/\\S+/)[0]).searchParams.get('token'));await mongoose.disconnect();`);
  await request('/api/newsletter/confirm',{method:'POST',body:{token}});
  await eventually(async()=>Number(inApi(`const r=await fetch('http://smtp:2526/messages');console.log((await r.json()).received);`))>=1);
  const controller=new AbortController();
  const stream=await fetch(base+'/api/notifications/stream',{headers:{Authorization:'Bearer '+visitor.token},signal:controller.signal});
  assert.equal(stream.status,200);
  const reader=stream.body.getReader();await reader.read();
  try{
    const event=await request('/api/events',{method:'POST',status:201,token:admin.token,body:{title:{fr:'Culte'},date:'2030-04-01T10:00:00Z'}});
    const frame=await Promise.race([reader.read(),delay(10000,undefined,{ref:false}).then(()=>{throw Error('Flux de notification absent.');})]);
    assert.match(new TextDecoder().decode(frame.value),/event/);
    const folder=await request('/api/gallery/folders',{method:'POST',status:201,token:admin.token,body:{name:{fr:'Galerie'},event:event._id}});
    for(let i=0;i<=10;i++)await request('/api/gallery/images',{method:'POST',status:i<10?201:409,token:admin.token,
      body:{folder:folder._id,imageUrl:'https://example.test/photo-'+i+'.jpg'}});
  }finally{controller.abort();}
  const feed=await request('/api/notifications',{token:visitor.token});
  assert.ok(feed.data.some(n=>n.type==='event'));
  const subscriberId=inApi(`import mongoose from 'mongoose';import {NewsletterSubscriber} from './src/models/NewsletterSubscriber.js';
    await mongoose.connect(process.env.MONGO_URI);const s=await NewsletterSubscriber.create({email:'invited@verify.test',status:'active',language:'en'});
    console.log(String(s._id));await mongoose.disconnect();`);
  const invitation=await request('/api/newsletter/'+subscriberId+'/account',{method:'POST',status:201,token:admin.token});
  assert.ok(invitation.queued);
  const activationToken=inApi(`import mongoose from 'mongoose';import {MailJob} from './src/models/MailJob.js';
    await mongoose.connect(process.env.MONGO_URI);const j=await MailJob.findOne({kind:'invitation',user:'${invitation.user}'}).lean();
    console.log(new URL(j.text.match(/https?:\\/\\/\\S+/)[0]).searchParams.get('token'));await mongoose.disconnect();`);
  const activationPage=await fetch(base+'/activate-account?token='+encodeURIComponent(activationToken));
  assert.equal(activationPage.status,200);
  await activationPage.text();
  assert.ok(!compose(['logs','--no-color','web'],true).includes(activationToken),'Jeton présent dans les journaux Nginx.');
  await eventually(async()=>inApi(`import mongoose from 'mongoose';import {MailJob} from './src/models/MailJob.js';
    await mongoose.connect(process.env.MONGO_URI);const j=await MailJob.findOne({kind:'invitation',user:'${invitation.user}'}).lean();
    console.log(j.status);await mongoose.disconnect();`)==='sent');
  await request('/api/account/activate',{method:'POST',body:{token:activationToken,password:'Invited-test-password-123'}});
  const invited=await request('/api/auth/login',{method:'POST',body:{email:'invited@verify.test',password:'Invited-test-password-123'}});
  assert.equal(invited.user.invitationPending,false);
  // Deux processus API distincts doivent échanger les publications via Redis.
  const ids=compose(['ps','-q','api'],true).split(/\s+/);
  assert.equal(ids.length,2);
  const addresses=ids.map(id=>docker(['inspect','--format','{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}',id],true));
  assert.ok(addresses.every(ip=>/^\d+\.\d+\.\d+\.\d+$/.test(ip)));
  const cross=inApi(`import assert from 'node:assert/strict';
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),15000);
    try{
      const content=await fetch('http://${addresses[0]}:5000/api/content/stream',{signal:controller.signal});
      assert.equal(content.status,200);const contentReader=content.body.getReader();await contentReader.read();
      const stream=await fetch('http://${addresses[0]}:5000/api/notifications/stream',{
        headers:{Authorization:${JSON.stringify('Bearer '+visitor.token)}},signal:controller.signal});
      assert.equal(stream.status,200);const reader=stream.body.getReader();await reader.read();
      const response=await fetch('http://${addresses[1]}:5000/api/events',{method:'POST',
        headers:{'Content-Type':'application/json',Authorization:${JSON.stringify('Bearer '+admin.token)}},
        body:JSON.stringify({title:{fr:'Publication Redis'},date:'2030-05-01T10:00:00Z'})});
      assert.equal(response.status,201);const event=await response.json();
      const frame=await reader.read();assert.ok(new TextDecoder().decode(frame.value).includes(event._id));
      let text='';while(!text.includes('events')){const part=await contentReader.read();assert.equal(part.done,false);text+=new TextDecoder().decode(part.value);}
      assert.match(text,/"resource":"events"/);
      console.log('publication reçue');
    }finally{clearTimeout(timer);controller.abort();}`);
  assert.equal(cross,'publication reçue');
  const upload=await request('/api/uploads/upload-auth',{method:'POST',token:admin.token});
  assert.ok(upload.signature && upload.token && upload.publicKey==='test-public');
  const version=compose(['exec','-T','redis','sh','-c','REDISCLI_AUTH="$REDIS_PASSWORD" redis-cli GET emmaus:version'],true);
  assert.ok(Number(version)>0,'Invalidation Redis absente.');
  console.log('Compose vérifié avec MongoDB, Redis, SMTP local, Nginx et notifications.');
}finally{
  if(created)compose(['down','--volumes','--remove-orphans','--rmi','local']);
}
