import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { createApp } from '../../src/app.js';
import { checkCollections } from '../../src/config/db.js';
import { User } from '../../src/models/User.js';
import { PageContent } from '../../src/models/PageContent.js';
import { GalleryFolder, GalleryImage } from '../../src/models/Gallery.js';
import { NewsletterSubscriber } from '../../src/models/NewsletterSubscriber.js';
import { MailJob } from '../../src/models/MailJob.js';
import { processMail, stopMailWorker } from '../../src/services/mail.js';
import { auditContent } from '../../deploy/audit-production-content.mjs';

const run=promisify(execFile);
let mongo,server,smtp,base,admin,second,visitor,adminToken,visitorToken,requestNumber=0;
const delivered=[];

// Serveur SMTP local minimal, sans relais et sans connexion externe.
function createSmtp(){
 return net.createServer(socket=>{
   let buffer='',dataMode=false,message='';
   socket.setEncoding('utf8');socket.write('220 localhost ESMTP\r\n');
   socket.on('data',chunk=>{
     buffer+=chunk;
     let end;
     while((end=buffer.indexOf('\r\n'))!==-1){
       const line=buffer.slice(0,end);buffer=buffer.slice(end+2);
       if(dataMode){
         if(line==='.'){delivered.push(message);message='';dataMode=false;socket.write('250 Accepted\r\n');}
         else message+=line+'\n';
       }else if(/^EHLO|^HELO/i.test(line))socket.write('250 localhost\r\n');
       else if(/^DATA/i.test(line)){dataMode=true;socket.write('354 End with dot\r\n');}
       else if(/^QUIT/i.test(line)){socket.end('221 Bye\r\n');}
       else socket.write('250 OK\r\n');
     }
   });
 });
}
async function request(route,{method='GET',token,body}={}){
 const headers={'X-Forwarded-For':'198.51.100.'+(++requestNumber)};
 if(token)headers.Authorization='Bearer '+token;
 if(body!==undefined)headers['Content-Type']='application/json';
 const response=await fetch(base+route,{method,headers,...(body!==undefined?{body:JSON.stringify(body)}:{})});
 return {status:response.status,data:await response.json()};
}
async function ok(route,options,status=200){
 const result=await request(route,options);
 assert.equal(result.status,status,route+': '+JSON.stringify(result.data));
 return result.data;
}
async function command(script,uri,args=[],extraEnv={}){
 const parsed=new URL(uri);
 assert.equal(parsed.hostname,'127.0.0.1');
 return run(process.execPath,[script,...args],{cwd:process.cwd(),timeout:120000,env:{
   ...process.env,NODE_ENV:'test',MONGO_URI:uri,REDIS_URL:'',SMTP_HOST:'',
   EXPECTED_MONGO_DB:parsed.pathname.slice(1),
   SEED_ADMIN_EMAIL:'seed@example.test',SEED_ADMIN_PASSWORD:'isolated-seed-password-123',...extraEnv
 }});
}
before(async()=>{
 // Aucune URI de l'environnement ou du fichier .env n'est utilisée pour les écritures.
 mongo=await MongoMemoryServer.create({
   binary:{version:process.env.MONGOMS_VERSION || '8.0.12',downloadDir:path.resolve('node_modules/.cache/mongodb-memory-server')},
   instance:{ip:'127.0.0.1',storageEngine:'wiredTiger'}
 });
 const seedUri=mongo.getUri('emmaus_seed_test'),uri=mongo.getUri('emmaus_workflow_test');
 assert.equal(new URL(uri).hostname,'127.0.0.1');
 await assert.rejects(()=>command('src/seed/prepare-db.js',mongo.getUri('emmaus_guard_test'),[],{EXPECTED_MONGO_DB:'other'}));
 for(const script of ['seed.js','seed-existing.js','seed-banners.js'])
   await assert.rejects(()=>command('src/seed/'+script,mongo.getUri('emmaus_guard_test'),[],{EXPECTED_MONGO_DB:'other'}));
 const partialUri=mongo.getUri('emmaus_partial_test');
 const partial=await mongoose.createConnection(partialUri,{autoCreate:false,autoIndex:false}).asPromise();
 try{
   await partial.db.createCollection('contactmessages');
   await assert.rejects(()=>command('src/seed/prepare-db.js',partialUri,['--existing-only'],{EXPECTED_MONGO_DB:''}));
   await command('src/seed/prepare-db.js',partialUri,['--existing-only']);
   assert.deepEqual((await partial.db.listCollections({},{nameOnly:true}).toArray()).map(c=>c.name),['contactmessages']);
   assert.ok((await partial.db.collection('contactmessages').indexes()).some(i=>i.key.createdAt===-1));
 }finally{await partial.close();}
 const existingUri=mongo.getUri('emmaus_existing_seed_test');
 const existing=await mongoose.createConnection(existingUri,{autoCreate:false,autoIndex:false}).asPromise();
 try{
   for(const name of ['programs','communities','galleryfolders','galleryimages'])await existing.db.createCollection(name);
   await command('src/seed/seed-existing.js',existingUri);
   await command('src/seed/seed-existing.js',existingUri);
   for(const name of ['programs','communities','galleryfolders']){
     const collection=existing.db.collection(name);
     assert.ok(await collection.countDocuments({isPublished:false}),name+' doit rester masqué');
     assert.equal(await collection.countDocuments({isPublished:{$ne:false}}),0);
   }
 }finally{await existing.close();}
 await command('src/seed/prepare-db.js',seedUri);
 await command('src/seed/seed-banners.js',seedUri);
 await command('src/seed/seed-banners.js',seedUri);
 await command('src/seed/seed.js',seedUri);
 await command('src/seed/seed.js',seedUri);
 const seedClient=await mongoose.createConnection(seedUri,{autoCreate:false,autoIndex:false}).asPromise();
 try{
   for(const name of ['events','programs','communities','galleryfolders']){
     const collection=seedClient.db.collection(name);
     assert.ok(await collection.countDocuments({isPublished:false}),name+' doit contenir des exemples masqués');
     assert.equal(await collection.countDocuments({isPublished:{$ne:false}}),0,name+' ne doit rien publier');
   }
   const testimonials=seedClient.db.collection('testimonials');
   assert.ok(await testimonials.countDocuments({isActive:false}));
   assert.equal(await testimonials.countDocuments({isActive:{$ne:false}}),0);
   const collectionNames=async()=> (await seedClient.db.listCollections({},{nameOnly:true}).toArray()).map(c=>c.name).sort();
   const beforeInventory=await collectionNames();
   const inventory=await command('src/seed/inventory-db.js',seedUri);
   assert.ok(inventory.stdout.includes('## emmaus_seed_test'));
   assert.ok(inventory.stdout.includes('- `pagecontents`'));
   assert.deepEqual(await collectionNames(),beforeInventory);
   const pages=seedClient.collection('pagecontents');
   const faceKey={key:'about.face-to-face'};
   await pages.updateOne(faceKey,{$unset:{content:''}});
   await command('src/seed/seed-sections.js',seedUri);
   assert.ok((await pages.findOne(faceKey)).content.fr);
   await pages.updateOne(faceKey,{$set:{'content.fr':'Brouillon personnalisé'}});
   const editedDraft=await pages.findOne(faceKey);
   await command('src/seed/seed-sections.js',seedUri);
   assert.deepEqual(await pages.findOne(faceKey),editedDraft);
   assert.equal((await pages.findOne({key:'communities.cta'})).ctaLink,'/contact');
   assert.equal((await pages.findOne({key:'contact.map'})).title.en,'Our location');
   await pages.deleteOne({key:'contact.map'});
   await command('src/seed/seed-sections.js',seedUri);
   assert.equal((await pages.findOne({key:'contact.map'})).title.fr,'Notre emplacement');
   await pages.updateOne({key:'contact.map'},{$set:{'title.fr':'Lieu personnalisé'}});
   await command('src/seed/seed-sections.js',seedUri);
   assert.equal((await pages.findOne({key:'contact.map'})).title.fr,'Lieu personnalisé');
   assert.equal((await pages.findOne(faceKey)).isPublished,false);
   await pages.deleteOne(faceKey);
   await command('src/seed/seed-sections.js',seedUri);
   const draft=await pages.findOne(faceKey);
   assert.equal(draft.isPublished,false);
   assert.equal(draft.title.en,'Face to face');
   await pages.updateOne(faceKey,{$set:{'content.fr':'Texte personnalisé',isPublished:true}});
   const customizedSection=await pages.findOne(faceKey);
   await command('src/seed/seed-sections.js',seedUri);
   assert.deepEqual(await pages.findOne(faceKey),customizedSection);
   const translations=seedClient.collection('translations');
   await translations.updateOne({namespace:'nav',key:'home'},{$set:{'values.fr':'Accueil personnalisé'}});
   const customized=await translations.findOne({namespace:'nav',key:'home'});
   await translations.deleteOne({namespace:'comments',key:'title'});
   await translations.deleteOne({namespace:'engagement',key:'consent'});
   await command('src/seed/seed-translations.js',seedUri,['--namespace=engagement']);
   assert.ok(await translations.findOne({namespace:'engagement',key:'consent'}));
   assert.equal(await translations.findOne({namespace:'comments',key:'title'}),null);
   await command('src/seed/seed-translations.js',seedUri);
   const preserved=await translations.findOne({namespace:'nav',key:'home'});
   assert.deepEqual(preserved,customized);
   assert.ok(await translations.findOne({namespace:'comments',key:'title'}));
   assert.equal(await seedClient.collection('users').countDocuments({email:'seed@example.test'}),1);
   assert.ok(await seedClient.collection('programs').countDocuments()>0);
   assert.ok(await seedClient.collection('communities').countDocuments()>0);
   assert.ok(await seedClient.collection('galleryfolders').countDocuments()>0);
   assert.ok(await seedClient.collection('pagecontents').countDocuments()>0);
   assert.equal(await seedClient.collection('pagecontents').countDocuments({section:'hero'}),8);
 }finally{await seedClient.close();}
 await command('src/seed/prepare-db.js',uri);
 await mongoose.connect(uri,{autoCreate:false,autoIndex:false});
 assert.deepEqual(await checkCollections(),[]);
 const app=createApp();app.locals.missingCollections=[];
 app.set('trust proxy','loopback');
 server=app.listen(0,'127.0.0.1');
 await new Promise(resolve=>server.once('listening',resolve));
 base='http://127.0.0.1:'+server.address().port;
 process.env.IMAGEKIT_PUBLIC_KEY='test-public';
 process.env.IMAGEKIT_PRIVATE_KEY='test-private';
 process.env.IMAGEKIT_URL_ENDPOINT='https://example.invalid';
 process.env.PUBLIC_SITE_URL='http://127.0.0.1:5173';
 smtp=createSmtp();smtp.listen(0,'127.0.0.1');
 await new Promise(resolve=>smtp.once('listening',resolve));
 process.env.SMTP_HOST='127.0.0.1';process.env.SMTP_PORT=String(smtp.address().port);
 process.env.SMTP_SECURE='false';process.env.SMTP_USER='';process.env.SMTP_PASSWORD='';
 process.env.MAIL_FROM='notifications@example.test';
 admin=await User.create({email:'admin@example.test',password:'admin-password-123',role:'superadmin'});
 second=await User.create({email:'second@example.test',password:'second-password-123',role:'admin'});
 const login=await ok('/api/auth/login',{method:'POST',body:{email:admin.email,password:'admin-password-123'}});
 adminToken=login.token;
 const registration=await ok('/api/auth/register',{method:'POST',body:{name:'Visiteur',email:'visitor@example.test',password:'visitor-password-123'}},201);
 visitor=registration.user;visitorToken=registration.token;
}, {timeout:300000});
after(async()=>{
 stopMailWorker();
 if(server)await new Promise(resolve=>server.close(resolve));
 if(smtp)await new Promise(resolve=>smtp.close(resolve));
 await mongoose.disconnect();
 if(mongo)await mongo.stop();
});
test('parcours complets sur MongoDB et SMTP locaux',async t=>{
 await t.test('collections, comptes et accès privés',async()=>{
   assert.equal((await ok('/api/ready')).ready,true);
   process.env.REDIS_URL='redis://127.0.0.1:1';
   try{assert.equal((await request('/api/ready')).status,503);}
   finally{process.env.REDIS_URL='';}
   assert.equal((await request('/api/users')).status,401);
   assert.equal((await request('/api/users',{token:visitorToken})).status,403);
   const note=await ok('/api/users/'+visitor._id+'/notes',{method:'POST',token:adminToken,body:{text:'Note de suivi'}});
   assert.equal(note._id,visitor._id);assert.equal('notes' in note,false);
   await ok('/api/users/'+visitor._id+'/notes',{method:'POST',token:adminToken,body:{text:'Deuxième note'}});
   const notePage=await ok('/api/users/'+visitor._id+'/notes?page=2&limit=1',{token:adminToken});
   assert.equal(notePage.pagination.total,2);assert.equal(notePage.data[0].text,'Note de suivi');
   const users=await ok('/api/users?page=2&limit=1',{token:adminToken});
   assert.equal(users.data.length,1);assert.equal(users.pagination.total,3);
   const detail=await ok('/api/users/'+visitor._id,{token:adminToken});
   assert.equal('notes' in detail,false);assert.ok(users.data.every(u=>!('notes' in u)));
   const updated=await ok('/api/users/'+second._id,{method:'PATCH',token:adminToken,body:{emailNotifications:false}});
   assert.equal(updated.emailNotifications,false);
   const img=await ok('/api/uploads/upload-auth',{method:'POST',token:adminToken,body:{}});
   assert.ok(img.signature && img.expire && img.publicKey==='test-public');
   assert.equal((await request('/api/auth/promote',{method:'POST',token:adminToken,body:{userId:admin._id,role:'visitor'}})).status,400);
 });
 await t.test('les changements administratifs sont diffusés aux rôles autorisés',async()=>{
   const controller=new AbortController();
   const timeout=setTimeout(()=>controller.abort(),15000);
   async function open(token){
     const response=await fetch(base+'/api/notifications/stream',{
       headers:{Authorization:'Bearer '+token},signal:controller.signal});
     assert.equal(response.status,200);
     const reader=response.body.getReader();await reader.read();return reader;
   }
   async function throughEvent(reader,id){
     const decoder=new TextDecoder();let buffer='';const events=[];
     while(true){
       const {done,value}=await reader.read();assert.equal(done,false);
       buffer+=decoder.decode(value,{stream:true});
       let end;
       while((end=buffer.indexOf('\n\n'))>=0){
         const frame=buffer.slice(0,end);buffer=buffer.slice(end+2);
         const line=frame.split('\n').find(s=>s.startsWith('data:'));
         if(!line)continue;
         const event=JSON.parse(line.slice(5));events.push(event);
         if(event.type==='event' && event.id===id)return events;
       }
     }
   }
   try{
     const [adminStream,visitorStream]=await Promise.all([open(adminToken),open(visitorToken)]);
     await ok('/api/users/'+second._id,{method:'PATCH',token:adminToken,body:{name:'Compte actualisé'}});
     const event=await ok('/api/events',{method:'POST',token:adminToken,body:{title:{fr:'Diffusion de test'},date:'2032-01-01'}},201);
     const [adminEvents,visitorEvents]=await Promise.all([throughEvent(adminStream,event._id),throughEvent(visitorStream,event._id)]);
     assert.ok(adminEvents.some(e=>e.type==='state' && e.id==='users'));
     assert.ok(adminEvents.every(e=>e.type!=='state' || typeof e.id==='string'));
     assert.equal(visitorEvents.some(e=>e.type==='state'),false);
   }finally{clearTimeout(timeout);controller.abort();}
 });
 await t.test('le flux public actualise uniquement les ressources publiques',async()=>{
   const controller=new AbortController();
   const timeout=setTimeout(()=>controller.abort(),15000);
   try{
     const response=await fetch(base+'/api/content/stream',{signal:controller.signal});
     assert.equal(response.status,200);
     const reader=response.body.getReader(),decoder=new TextDecoder();
     let buffer='';
     async function next(){
       while(true){
         const end=buffer.indexOf('\n\n');
         if(end>=0){const frame=buffer.slice(0,end);buffer=buffer.slice(end+2);
           const line=frame.split('\n').find(s=>s.startsWith('data:'));
           if(line)return JSON.parse(line.slice(5));
           continue;
         }
         const {done,value}=await reader.read();assert.equal(done,false);
         buffer+=decoder.decode(value,{stream:true});
       }
     }
     assert.deepEqual(await next(),{resource:'*'});
     await ok('/api/users/'+second._id,{method:'PATCH',token:adminToken,body:{name:'Compte actualisé'}});
     await ok('/api/pages/live-test.hero',{method:'PUT',token:adminToken,
       body:{page:'live-test',title:{fr:'Contenu public'},isPublished:true}});
     assert.deepEqual(await next(),{resource:'pages'});
     await ok('/api/settings',{method:'PUT',token:adminToken,body:{email:'private@example.test'}});
     assert.deepEqual(await next(),{resource:'settings'});
   }finally{clearTimeout(timeout);controller.abort();}
 });
 await t.test('paramètres publics et modifications partielles',async()=>{
   const initial=await ok('/api/settings?lang=fr');
   assert.equal('email' in initial,false);
   assert.equal((await request('/api/settings?lang=raw')).status,401);
   await ok('/api/settings',{method:'PUT',token:adminToken,body:{email:'private@example.test',social:{facebook:'https://facebook.com/example'},pastor:{name:'Pasteur',title:{fr:'Titre',en:'Title'}}}});
   await ok('/api/settings',{method:'PUT',token:adminToken,body:{social:{youtube:'https://youtube.com/example'},pastor:{title:{en:'Senior pastor'}}}});
   const publicSettings=await ok('/api/settings?lang=en');
   assert.equal('email' in publicSettings,false);
   assert.equal(publicSettings.social.facebook,'https://facebook.com/example');
   assert.equal(publicSettings.social.youtube,'https://youtube.com/example');
   assert.equal(publicSettings.pastor.name,'Pasteur');
   assert.equal(publicSettings.pastor.title,'Senior pastor');
   const raw=await ok('/api/settings?lang=raw',{token:adminToken});
   assert.equal(raw.pastor.title.fr,'Titre');assert.equal(raw.email,'private@example.test');
   await ok('/api/settings',{method:'PUT',token:adminToken,body:{addresses:['Adresse A','Adresse B'],
     whatsappNumbers:['+225 01 23 45 67 89']}});
   let contacts=await ok('/api/settings?lang=fr');
   assert.deepEqual(contacts.addresses,['Adresse A','Adresse B']);assert.equal(contacts.address,'Adresse A');
   await ok('/api/settings',{method:'PUT',token:adminToken,body:{address:'Adresse C'}});
   contacts=await ok('/api/settings?lang=fr');assert.deepEqual(contacts.addresses,['Adresse C','Adresse B']);
   await ok('/api/settings',{method:'PUT',token:adminToken,body:{addresses:[],whatsappNumbers:[]}});
   contacts=await ok('/api/settings?lang=fr');
   assert.deepEqual(contacts.addresses,[]);assert.equal(contacts.address,'');assert.equal(contacts.whatsapp,'');
   assert.equal((await request('/api/settings',{method:'PUT',token:adminToken,body:{addresses:[{}]}})).status,400);
 });
 await t.test('un formulaire de paramètres périmé ne remplace pas les changements récents',async()=>{
   const before=await ok('/api/settings?lang=raw',{token:adminToken});
   await ok('/api/settings',{method:'PUT',token:adminToken,body:{copyright:'Version actuelle'}});
   const stale=await request('/api/settings',{method:'PUT',token:adminToken,
     body:{copyright:'Version périmée',expectedUpdatedAt:before.updatedAt}});
   assert.equal(stale.status,409);
   assert.equal((await ok('/api/settings')).copyright,'Version actuelle');
 });
 await t.test('traductions administrables et lecture localisée',async()=>{
   assert.equal((await request('/api/translations?flat=true&lang=raw')).status,401);
   assert.equal((await request('/api/translations',{method:'POST',token:adminToken,
     body:{namespace:'nav',key:'__proto__.bad',values:{fr:'Texte'}}})).status,400);
   const created=await ok('/api/translations',{method:'POST',token:adminToken,
     body:{namespace:'nav',key:'home',values:{fr:'Accueil',en:'Home'}}},201);
   await ok('/api/translations/'+created._id,{method:'PUT',token:adminToken,
     body:{namespace:'nav',key:'home',values:{fr:'Accueil modifié',en:'Edited home'}}});
   const localized=await ok('/api/translations?lang=en');
   assert.equal(localized.nav.home,'Edited home');
   const flat=await ok('/api/translations?flat=true&lang=raw&limit=1',{token:adminToken});
   assert.equal(flat.pagination.total,1);assert.equal(flat.data[0].values.fr,'Accueil modifié');
 });
 await t.test('pages, langues, pagination et brouillons',async()=>{
   for(let i=0;i<4;i++)await ok('/api/pages/'+encodeURIComponent('about.extra.'+i),{
     method:'PUT',token:adminToken,body:{key:'about.extra.'+i,page:'about',title:{fr:'Titre '+i,en:'Title '+i},content:{fr:'Contenu '+i},isPublished:i!==3}
   });
   await ok('/api/pages/home.hero',{method:'PUT',token:adminToken,body:{key:'home.hero',page:'home',title:{fr:'Accueil'}}});
   const page=await ok('/api/pages?page=2&limit=2&pageSlug=about&lang=raw',{token:adminToken});
   assert.equal(page.pagination.total,4);assert.equal(page.data.length,2);assert.equal(page.pagination.page,2);
   const publicPage=await ok('/api/pages?page=1&limit=2&pageSlug=about&lang=en');
   assert.equal(publicPage.pagination.total,3);assert.match(publicPage.data[0].title,/Title/);
   assert.equal((await request('/api/pages/about.extra.3')).status,404);
   assert.equal(await PageContent.countDocuments({page:'about'}),4);
 });
 await t.test('newsletter confirmée et liée au compte',async()=>{
   await ok('/api/newsletter/subscribe',{method:'POST',body:{email:visitor.email,name:'Visiteur',community:'Jeunesse',language:'zh',consent:true}},202);
   const job=await MailJob.findOne({to:visitor.email,subject:'确认您对以马忤斯的订阅'}).lean();
   const link=job.text.match(/https?:\/\/\S+/)[0];
   assert.equal(new URL(link).searchParams.get('locale'),'zh');
   await ok('/api/newsletter/confirm',{method:'POST',body:{token:new URL(link).searchParams.get('token')}});
   const sub=await NewsletterSubscriber.findOne({email:visitor.email}).lean();
   assert.equal(sub.status,'active');assert.equal(sub.language,'zh');assert.equal(String(sub.user),String(visitor._id));
   await ok('/api/newsletter/'+sub._id,{method:'PATCH',token:adminToken,body:{community:'Jeunesse',language:'en'}});
   await ok('/api/newsletter/'+sub._id+'/notes',{method:'POST',token:adminToken,body:{text:'Premier suivi'}});
   await ok('/api/newsletter/'+sub._id+'/notes',{method:'POST',token:adminToken,body:{text:'Second suivi'}});
   const notes=await ok('/api/newsletter/'+sub._id+'/notes?page=2&limit=1',{token:adminToken});
   assert.equal(notes.pagination.total,2);assert.equal(notes.data[0].text,'Premier suivi');
   const subscriberDetail=await ok('/api/newsletter/'+sub._id,{token:adminToken});
   const subscribers=await ok('/api/newsletter?limit=10',{token:adminToken});
   assert.equal('notes' in subscriberDetail,false);assert.ok(subscribers.data.every(s=>!('notes' in s)));
   assert.equal((await request('/api/newsletter/'+sub._id+'/notes')).status,401);
   assert.equal((await request('/api/newsletter/'+sub._id,{method:'PATCH',token:adminToken,body:{status:'active'}})).status,400);
 });
 await t.test('publication et notification en direct',async()=>{
   await delay(30);
   const controller=new AbortController();
   const stream=await fetch(base+'/api/notifications/stream',{headers:{Authorization:'Bearer '+visitorToken},signal:controller.signal});
   assert.equal(stream.status,200);
   const reader=stream.body.getReader();await reader.read();
   try{
     const event=await ok('/api/events',{method:'POST',token:adminToken,body:{title:{fr:'Culte'},date:'2030-04-01T10:00:00Z',isPublished:false}},201);
     const published=await ok('/api/events/'+event._id,{method:'PUT',token:adminToken,body:{isPublished:true}});
     assert.equal(published.isPublished,true);
     const frame=await Promise.race([reader.read(),delay(5000).then(()=>{throw Error('Notification en direct absente');})]);
     assert.match(new TextDecoder().decode(frame.value),/event/);
     const feed=await ok('/api/notifications',{token:visitorToken});
     assert.ok(feed.data.some(n=>n.type==='event' && n.id===event._id));
     assert.ok(await MailJob.exists({kind:'newsletter',subscriber:(await NewsletterSubscriber.findOne({email:visitor.email}))._id}));
     const video=await ok('/api/videos',{method:'POST',token:adminToken,body:{title:{fr:'Vidéo'},videoUrl:'https://example.invalid/sermon.mp4'}},201);
     assert.equal(video.isPublished,true);
   }finally{controller.abort();await reader.cancel().catch(()=>{});}
 });
 await t.test('limite de dix photos et liaison événement',async()=>{
   const event=await ok('/api/events?limit=1');
   const folder=await ok('/api/gallery/folders',{method:'POST',token:adminToken,body:{name:{fr:'Galerie'},event:event.data[0]._id}},201);
   for(let i=0;i<9;i++)await GalleryImage.create({folder:folder._id,imageUrl:'https://example.invalid/'+i+'.jpg'});
   await GalleryFolder.updateOne({_id:folder._id},{$set:{imageCount:9}});
   const results=await Promise.all([1,2].map(i=>request('/api/gallery/images',{method:'POST',token:adminToken,body:{folder:folder._id,imageUrl:'https://example.invalid/new'+i+'.jpg',caption:{fr:'Photo'}}})));
   assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
   const detail=await ok('/api/gallery/folders/'+folder._id);
   assert.equal(detail.images.length,10);
 });
 await t.test('priorités des médias et ordre des photos',async()=>{
   for(const resource of ['events','videos']){
     const baseBody=resource==='events'?{date:'2032-01-01'}:{videoUrl:'https://example.invalid/video.mp4'};
     const low=await ok('/api/'+resource,{method:'POST',token:adminToken,body:{...baseBody,title:{fr:'Priority test seconde'},order:80}},201);
     const high=await ok('/api/'+resource,{method:'POST',token:adminToken,body:{...baseBody,title:{fr:'Priority test première'},order:5}},201);
     const list=await ok('/api/'+resource+'?search=Priority&sort=order');
     assert.deepEqual(list.data.map(item=>item._id),[high._id,low._id]);
     assert.equal('notificationPending' in list.data[0],false);
     assert.equal((await request('/api/'+resource+'/'+high._id,{method:'PUT',token:adminToken,body:{order:-1}})).status,400);
   }
   const folder=await ok('/api/gallery/folders',{method:'POST',token:adminToken,body:{name:{fr:'Ordre'},order:2}},201);
   const photos=[];
   for(let i=0;i<2;i++)photos.push(await ok('/api/gallery/images',{method:'POST',token:adminToken,
     body:{folder:folder._id,imageUrl:'https://example.invalid/photo'+i+'.jpg',order:i}},201));
   const path='/api/gallery/folders/'+folder._id+'/image-order';
   const ids=photos.map(p=>p._id).reverse();
   assert.equal((await request(path,{method:'PUT',body:{ids}})).status,401);
   assert.equal((await request(path,{method:'PUT',token:adminToken,body:{ids:[ids[0],ids[0]]}})).status,400);
   assert.equal((await request(path,{method:'PUT',token:adminToken,body:{ids:[ids[0]]}})).status,409);
   await ok(path,{method:'PUT',token:adminToken,body:{ids}});
   const detail=await ok('/api/gallery/folders/'+folder._id);
   assert.deepEqual(detail.images.map(p=>p._id),ids);
   await ok('/api/settings',{method:'PUT',token:adminToken,body:{homeMediaOrder:['events','gallery','videos']}});
   assert.deepEqual((await ok('/api/settings')).homeMediaOrder,['events','gallery','videos']);
   assert.equal((await request('/api/settings',{method:'PUT',token:adminToken,body:{homeMediaOrder:['events','events','videos']}})).status,400);
   await ok('/api/settings',{method:'PUT',token:adminToken,body:{homeMediaOrder:['gallery','videos','events']}});
 });
 await t.test('écrits liés aux comptes, pagination et modération',async()=>{
   const video=(await ok('/api/videos?limit=1')).data[0];
   const body={resourceType:'video',resourceId:video._id,authorName:'Nom fourni',body:'Premier commentaire'};
   const first=await ok('/api/comments',{method:'POST',token:visitorToken,body},201);
   await ok('/api/comments',{method:'POST',token:visitorToken,body:{...body,body:'Second commentaire'}},201);
   const query='?resourceType=video&resourceId='+video._id;
   assert.equal((await ok('/api/comments'+query)).pagination.total,0);
   const mine=await ok('/api/comments/mine?page=2&limit=1',{token:visitorToken});
   assert.equal(mine.pagination.total,2);assert.equal(mine.data[0]._id,first.id);
   assert.equal((await request('/api/comments/author/'+visitor._id,{token:visitorToken})).status,403);
   const author=await ok('/api/comments/author/'+visitor._id+'?limit=1',{token:adminToken});
   assert.equal(author.pagination.total,2);assert.equal(author.data.length,1);
   assert.equal((await request('/api/comments/'+first.id+'/status',{method:'PATCH',token:visitorToken,body:{status:'approved'}})).status,403);
   assert.equal((await request('/api/comments/'+first.id+'/content',{method:'PATCH',token:visitorToken,body:{body:'Modification'}})).status,403);
   await ok('/api/comments/'+first.id+'/content',{method:'PATCH',token:adminToken,body:{body:'Commentaire corrigé'}});
   await ok('/api/comments/'+first.id+'/status',{method:'PATCH',token:adminToken,body:{status:'approved'}});
   const visible=await ok('/api/comments'+query);
   assert.equal(visible.pagination.total,1);
   assert.equal(visible.data[0].body,'Commentaire corrigé');assert.ok(visible.data[0].editedAt);
   assert.equal('author' in visible.data[0],false);assert.equal('authorEmail' in visible.data[0],false);
   assert.equal((await request('/api/comments',{method:'POST',body:{...body,resourceId:'000000000000000000000000'}})).status,404);
 });
 await t.test('désactivation des notifications et fermeture du flux',async()=>{
   const stream=await fetch(base+'/api/notifications/stream',{headers:{Authorization:'Bearer '+visitorToken}});
   const reader=stream.body.getReader();await reader.read();
   try{
     await ok('/api/users/'+visitor._id,{method:'PATCH',token:adminToken,body:{notificationsEnabled:false}});
     const end=await Promise.race([reader.read(),delay(5000).then(()=>{throw Error('Flux non fermé');})]);
     assert.equal(end.done,true);
     const feed=await ok('/api/notifications',{token:visitorToken});assert.equal(feed.unread,0);
     await ok('/api/users/'+second._id,{method:'PATCH',token:adminToken,body:{notificationsEnabled:false}});
     const message=await ok('/api/messages',{method:'POST',body:{name:'Contact',email:'optout@example.test',
       subject:'Renseignement général',message:'Bonjour'}},201);
     assert.equal(await MailJob.countDocuments({key:{$regex:'^contact:'+message.id+':'}}),1);
   }finally{
     await reader.cancel().catch(()=>{});
     await ok('/api/users/'+visitor._id,{method:'PATCH',token:adminToken,body:{notificationsEnabled:true}});
     await ok('/api/users/'+second._id,{method:'PATCH',token:adminToken,body:{notificationsEnabled:true}});
   }
 });
 await t.test('contacts distribués aux administrateurs autorisés et SMTP local',async()=>{
   await User.updateOne({_id:second._id},{$set:{emailNotifications:true}});
   const message=await ok('/api/messages',{method:'POST',body:{name:'Contact',email:'contact@example.test',subject:'Renseignement général',message:'Bonjour'}},201);
   const jobs=await MailJob.find({key:{$regex:'^contact:'+message.id+':'}}).lean();
   assert.equal(jobs.length,2);
   await User.updateOne({_id:second._id},{$set:{isActive:false}});
   await processMail();
   assert.ok(delivered.length>0);
   const states=await MailJob.find({key:{$regex:'^contact:'+message.id+':'}}).lean();
   assert.equal(states.filter(j=>j.status==='sent').length,1);
   assert.equal(states.filter(j=>j.status==='cancelled').length,1);
 });
 await t.test('contacts en direct et fil privé des responsables',async()=>{
   const controller=new AbortController();
   const open=async token=>{
     const response=await fetch(base+'/api/notifications/stream',{headers:{Authorization:'Bearer '+token},signal:controller.signal});
     assert.equal(response.status,200);const reader=response.body.getReader();await reader.read();return reader;
   };
   const adminStream=await open(adminToken),visitorStream=await open(visitorToken);
   const timeout=()=>delay(5000,undefined,{ref:false}).then(()=>{throw Error('Notification absente');});
   try{
     const contact=await ok('/api/messages',{method:'POST',body:{name:'Visiteur',email:'live@example.test',
       subject:'Demande de prière',message:'Message privé'}},201);
     const adminFrame=await Promise.race([adminStream.read(),timeout()]);
     assert.match(new TextDecoder().decode(adminFrame.value),new RegExp(contact.id));
     const adminFeed=await ok('/api/notifications',{token:adminToken});
     assert.ok(adminFeed.data.some(n=>n.type==='contact' && n.id===contact.id && n.url.includes(contact.id)));
     const visitorFeed=await ok('/api/notifications',{token:visitorToken});
     assert.ok(!visitorFeed.data.some(n=>n.type==='contact'));
     const event=await ok('/api/events',{method:'POST',token:adminToken,body:{title:{fr:'Événement de contrôle'},date:'2030-05-01'}},201);
     const visitorFrame=await Promise.race([visitorStream.read(),timeout()]);
     const payload=new TextDecoder().decode(visitorFrame.value);
     assert.match(payload,new RegExp(event._id));assert.ok(!payload.includes(contact.id));
     await ok('/api/notifications/read',{method:'POST',token:adminToken});
     assert.ok(!(await ok('/api/notifications',{token:adminToken})).data.some(n=>n.id===contact.id));
   }finally{controller.abort();await adminStream.cancel().catch(()=>{});await visitorStream.cancel().catch(()=>{});}
 });
 await t.test('mot de passe, révocation et relance des abonnés',async()=>{
   const changed=await ok('/api/account/password',{method:'POST',token:visitorToken,body:{currentPassword:'visitor-password-123',password:'new-visitor-password-123'}});
   assert.equal((await request('/api/auth/me',{token:visitorToken})).status,401);
   assert.equal((await request('/api/auth/me',{token:changed.token})).status,200);
   const broadcast=await ok('/api/newsletter/broadcast',{method:'POST',token:adminToken,body:{subject:'Nouvelles',text:'Bonjour à tous'}},202);
   assert.equal(broadcast.queued,1);
   await processMail();
   assert.ok(await MailJob.exists({kind:'newsletter',subject:'Nouvelles',status:'sent'}));
 });
 await t.test('invitation d’un abonné confirmé et activation unique du compte',async()=>{
   const subscriber=await NewsletterSubscriber.create({email:'invite@example.test',name:'Invité',language:'en',status:'pending'});
   const route='/api/newsletter/'+subscriber._id+'/account';
   assert.equal((await request(route,{method:'POST'})).status,401);
   assert.equal((await request(route,{method:'POST',token:adminToken})).status,409);
   await NewsletterSubscriber.updateOne({_id:subscriber._id},{$set:{status:'active',confirmedAt:new Date()}});
   const results=await Promise.all([1,2].map(()=>request(route,{method:'POST',token:adminToken})));
   assert.deepEqual(results.map(r=>r.status).sort(),[200,201]);
   assert.equal(results.filter(r=>r.data.queued).length,1);
   assert.equal(results[0].data.user,results[1].data.user);
   const user=await User.findOne({email:'invite@example.test'}).lean();
   assert.equal(user.invitationPending,true);assert.equal(user.role,'visitor');
   assert.equal(String((await NewsletterSubscriber.findById(subscriber._id)).user),String(user._id));
   const job=await MailJob.findOne({kind:'invitation',user:user._id}).lean();
   assert.ok(job);const link=new URL(job.text.match(/https?:\/\/\S+/)[0]);
   assert.equal(link.searchParams.get('locale'),'en');const token=link.searchParams.get('token');
   assert.equal((await request('/api/auth/login',{method:'POST',body:{email:user.email,password:'anything-12345'}})).status,401);
   assert.equal((await request('/api/account/reset',{method:'POST',body:{token,password:'new-password-12345'}})).status,400);
   await processMail();assert.ok(await MailJob.exists({_id:job._id,status:'sent'}));
   const activations=await Promise.all([1,2].map(()=>request('/api/account/activate',{method:'POST',body:{token,password:'new-password-12345'}})));
   assert.deepEqual(activations.map(r=>r.status).sort(),[200,400]);
   const login=await ok('/api/auth/login',{method:'POST',body:{email:user.email,password:'new-password-12345'}});
   assert.equal(login.user.invitationPending,false);
   const linked=await ok('/api/newsletter/'+subscriber._id,{token:adminToken});
   assert.equal(linked.accountInvitationPending,false);
   const existing=await ok(route,{method:'POST',token:adminToken});
   assert.equal(existing.created,false);assert.equal(existing.queued,false);
 });
 await t.test('création administrative et association à la newsletter existante',async()=>{
   const subscriber=await NewsletterSubscriber.create({email:'linked@example.test',status:'active'});
   const user=await ok('/api/users',{method:'POST',token:adminToken,body:{email:subscriber.email,password:'linked-password-12345'}},201);
   assert.equal(String((await NewsletterSubscriber.findById(subscriber._id)).user),user._id);
 });
 await t.test('seul un superadministrateur peut créer un autre superadministrateur',async()=>{
   await User.create({email:'ordinary-admin@example.test',password:'ordinary-password-123',role:'admin'});
   const login=await ok('/api/auth/login',{method:'POST',body:{email:'ordinary-admin@example.test',password:'ordinary-password-123'}});
   const body={email:'super@example.test',password:'super-password-12345',role:'superadmin'};
   assert.equal((await request('/api/users',{method:'POST',token:login.token,body})).status,400);
   const created=await ok('/api/users',{method:'POST',token:adminToken,body},201);
   assert.equal(created.role,'superadmin');assert.equal(created.password,undefined);
 });
});

test('audit des contenus en lecture seule et sans données personnelles',async()=>{
 const connection=await mongoose.createConnection(mongo.getUri('emmaus_audit_test'),{autoCreate:false,autoIndex:false}).asPromise();
 try{
   const db=connection.db,folder=new mongoose.Types.ObjectId(),orphan=new mongoose.Types.ObjectId();
   await db.collection('galleryfolders').insertOne({_id:folder,isPublished:true,coverImage:'https://example.test/cover.jpg'});
   await db.collection('galleryimages').insertMany([...Array.from({length:11},()=>({folder,imageUrl:'https://example.test/photo.jpg'})),{folder:orphan,imageUrl:''}]);
   await db.collection('pagecontents').insertOne({key:'about.hero',title:{fr:'À propos',en:'About'},isPublished:true});
   await db.collection('translations').insertOne({values:{fr:'À propos',de:'Über uns'}});
   await db.collection('events').insertOne({isPublished:true,order:-1,image:''});
   await db.collection('users').insertOne({email:'private@example.test',role:'superadmin',isActive:true,password:'private-value'});
   const names=async()=>(await db.listCollections({},{nameOnly:true}).toArray()).map(c=>c.name).sort();
   const before=await names(),report=await auditContent(db);
   assert.deepEqual(await names(),before);
   assert.equal(report.media.galleryImages.foldersOverLimit,1);
   assert.equal(report.media.galleryImages.orphanPhotos,1);
   assert.equal(report.media.galleryImages.missingUrl,1);
   assert.equal(report.media.events.invalidOrder,1);
   assert.equal(report.pages.missingTranslations.de,1);
   assert.equal(report.pages.exactMatchesForMissingTranslations.de,1);
   assert.equal(report.accounts.activeSuperadmins,1);
   assert.ok(report.missingCollections.includes('mailjobs'));
   assert.doesNotMatch(JSON.stringify(report),/private@example|private-value/);
 }finally{await connection.close();}
});
