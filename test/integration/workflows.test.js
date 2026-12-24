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
async function command(script,uri,args=[]){
 const parsed=new URL(uri);
 assert.equal(parsed.hostname,'127.0.0.1');
 return run(process.execPath,[script,...args],{cwd:process.cwd(),timeout:120000,env:{
   ...process.env,NODE_ENV:'test',MONGO_URI:uri,REDIS_URL:'',SMTP_HOST:'',
   SEED_ADMIN_EMAIL:'seed@example.test',SEED_ADMIN_PASSWORD:'isolated-seed-password-123'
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
 await command('src/seed/prepare-db.js',seedUri);
 await command('src/seed/seed-banners.js',seedUri);
 await command('src/seed/seed-banners.js',seedUri);
 await command('src/seed/seed.js',seedUri);
 await command('src/seed/seed.js',seedUri);
 const seedClient=await mongoose.createConnection(seedUri,{autoCreate:false,autoIndex:false}).asPromise();
 try{
   const collectionNames=async()=> (await seedClient.db.listCollections({},{nameOnly:true}).toArray()).map(c=>c.name).sort();
   const beforeInventory=await collectionNames();
   const inventory=await command('src/seed/inventory-db.js',seedUri);
   assert.ok(inventory.stdout.includes('## emmaus_seed_test'));
   assert.ok(inventory.stdout.includes('- `pagecontents`'));
   assert.deepEqual(await collectionNames(),beforeInventory);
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
   assert.equal(note.notes.length,1);
   await ok('/api/users/'+visitor._id+'/notes',{method:'POST',token:adminToken,body:{text:'Deuxième note'}});
   const notePage=await ok('/api/users/'+visitor._id+'/notes?page=2&limit=1',{token:adminToken});
   assert.equal(notePage.pagination.total,2);assert.equal(notePage.data[0].text,'Note de suivi');
   const users=await ok('/api/users?page=2&limit=1',{token:adminToken});
   assert.equal(users.data.length,1);assert.equal(users.pagination.total,3);
   const updated=await ok('/api/users/'+second._id,{method:'PATCH',token:adminToken,body:{emailNotifications:false}});
   assert.equal(updated.emailNotifications,false);
   const img=await ok('/api/uploads/upload-auth',{method:'POST',token:adminToken,body:{}});
   assert.ok(img.signature && img.expire && img.publicKey==='test-public');
   assert.equal((await request('/api/auth/promote',{method:'POST',token:adminToken,body:{userId:admin._id,role:'visitor'}})).status,400);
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
 await t.test('mot de passe, révocation et relance des abonnés',async()=>{
   const changed=await ok('/api/account/password',{method:'POST',token:visitorToken,body:{currentPassword:'visitor-password-123',password:'new-visitor-password-123'}});
   assert.equal((await request('/api/auth/me',{token:visitorToken})).status,401);
   assert.equal((await request('/api/auth/me',{token:changed.token})).status,200);
   const broadcast=await ok('/api/newsletter/broadcast',{method:'POST',token:adminToken,body:{subject:'Nouvelles',text:'Bonjour à tous'}},202);
   assert.equal(broadcast.queued,1);
   await processMail();
   assert.ok(await MailJob.exists({kind:'newsletter',subject:'Nouvelles',status:'sent'}));
 });
});
