import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createServer as createNetServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { preview as vitePreview } from 'vite';
import { makeSilentVideo } from './fixtures/silent-video.mjs';

// Les deux projets doivent être installés côte à côte. Aucun accès à la base de production.
const apiRequire=createRequire(new URL('../../mission-emmaus-api/package.json',import.meta.url));
const {MongoMemoryServer}=apiRequire('mongodb-memory-server-core');
const mongoose=apiRequire('mongoose');
const chromePath=process.env.CHROME_PATH || [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome','/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(existsSync);
if(!chromePath)throw new Error('Définissez CHROME_PATH vers Chrome ou Chromium.');
let mongo,api,web,browser,browserPage,testOutput;
const errors=[];
const failedRequests=[];
try {
  mongo=await MongoMemoryServer.create({
    binary:{version:process.env.MONGOMS_VERSION || '8.0.12',
      downloadDir:fileURLToPath(new URL('../../mission-emmaus-api/node_modules/.cache/mongodb-memory-server',import.meta.url))},
    instance:{ip:'127.0.0.1',storageEngine:'wiredTiger'}
  });
  const uri=mongo.getUri('emmaus_ui_test');
  assert.equal(new URL(uri).hostname,'127.0.0.1');
  const portProbe=createNetServer();
  await new Promise(resolve=>portProbe.listen(0,'127.0.0.1',resolve));
  const webPort=portProbe.address().port;
  await new Promise(resolve=>portProbe.close(resolve));
  Object.assign(process.env,{NODE_ENV:'test',MONGO_URI:uri,JWT_SECRET:randomBytes(48).toString('hex'),
    REDIS_URL:'',SMTP_HOST:'',MAIL_FROM:'',IMAGEKIT_PUBLIC_KEY:'test-public',IMAGEKIT_PRIVATE_KEY:'test-private',
    IMAGEKIT_URL_ENDPOINT:'https://example.test',FRONTEND_URL:'http://127.0.0.1:'+webPort,
    CORS_ORIGINS:'http://127.0.0.1:'+webPort,BASE_PATH:'/'});
  const {createApp}=await import('../../mission-emmaus-api/src/app.js');
  const {User}=await import('../../mission-emmaus-api/src/models/User.js');
  const {SiteSettings}=await import('../../mission-emmaus-api/src/models/SiteSettings.js');
  const {PageContent}=await import('../../mission-emmaus-api/src/models/PageContent.js');
  await mongoose.connect(uri,{autoCreate:false,autoIndex:false});
  for(const name of mongoose.modelNames())await mongoose.model(name).createCollection();
  await User.create({email:'ui@example.test',password:'ui-test-password-123',role:'superadmin'});
  await User.create({email:'visitor@example.test',password:'visitor-test-password-123',role:'visitor'});
  const staff=await User.create({email:'staff@example.test',password:'staff-test-password-123',role:'admin'});
  await SiteSettings.create({siteName:'Emmaüs test',vision:{fr:'Vision historique'},
    pastor:{name:'Pasteur Jean Dupont',title:{fr:'Pasteur principal'},message:{fr:'Bienvenue'}}});
  await PageContent.create({key:'about.pastor',page:'about',section:'pastor',
    content:{fr:'Pasteur Jean Dupont accueille la communauté.'}});
  const app=createApp();app.locals.missingCollections=[];
  api=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>api.once('listening',resolve));
  process.env.VITE_API_URL='http://127.0.0.1:'+api.address().port;
  testOutput=mkdtempSync(join(tmpdir(),'emmaus-ui-'));
  execFileSync(process.execPath,[
    fileURLToPath(new URL('../node_modules/vite/bin/vite.js',import.meta.url)),
    'build','--outDir',testOutput,'--emptyOutDir','--logLevel','error'
  ],{stdio:'inherit',env:process.env});
  web=await vitePreview({logLevel:'error',build:{outDir:testOutput},preview:{host:'127.0.0.1',port:webPort,strictPort:true}});
  const url='http://127.0.0.1:'+web.httpServer.address().port;
  browser=await chromium.launch({executablePath:chromePath,headless:true,args:['--disable-background-networking']});
  const context=await browser.newContext({viewport:{width:390,height:844}});
  context.on('requestfailed',request=>failedRequests.push(request.method()+' '+new URL(request.url()).pathname+' '+request.failure()?.errorText));
  let videoFixture,videoUploads=0,imageUploads=0;
  const imageFixture=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aX8AAAAASUVORK5CYII=','base64');
  await context.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='upload.imagekit.io' && u.pathname==='/api/v1/files/upload'){
      if(/filename="(?:program|page|gallery|logo)\.png"/.test(route.request().postDataBuffer()?.toString('latin1') || '')){
        imageUploads++;
        return route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({url:url+'/test-program.jpg'})});
      }
      videoUploads++;
      return route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},
        body:JSON.stringify({url:url+'/test-video.webm'})});
    }
    if(u.hostname==='127.0.0.1' && u.pathname==='/test-video.webm' && videoFixture)
      return route.fulfill({status:200,contentType:'video/webm',body:videoFixture});
    if(u.hostname==='127.0.0.1' && u.pathname==='/test-program.jpg')
      return route.fulfill({status:200,contentType:'image/png',body:imageFixture});
    return ['127.0.0.1','localhost'].includes(u.hostname) || ['data:','blob:'].includes(u.protocol)
      ?route.continue():route.abort();
  });
  const page=browserPage=await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'/');
  await page.getByRole('button',{name:'Ouvrir le menu de navigation'}).click();
  const navigation=page.getByRole('dialog',{name:'Navigation'});
  await navigation.getByRole('link',{name:'Contact',exact:true}).waitFor();
  await navigation.getByRole('link',{name:'Vidéos',exact:true}).click();
  await page.waitForURL('**/videos');
  await page.getByRole('button',{name:'Ouvrir le menu de navigation'}).click();
  await page.keyboard.press('Escape');await navigation.waitFor({state:'hidden'});
  const visitorContext=await browser.newContext();
  await visitorContext.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'
    ?route.continue():route.abort());
  const visitorPage=await visitorContext.newPage();
  await visitorPage.goto(url+'/login');
  await visitorPage.waitForFunction(()=>document.title==='Connexion · Emmaüs test');
  assert.equal(await visitorPage.getByText('Espace administrateur',{exact:true}).count(),0);
  await visitorPage.locator('input[type=email]').fill('visitor@example.test');
  await visitorPage.locator('input[type=password]').fill('visitor-test-password-123');
  await visitorPage.locator('button[type=submit]').click();
  await visitorPage.waitForURL('**/account');
  await visitorPage.getByRole('heading',{name:'Mon compte'}).waitFor();
  assert.equal(await visitorPage.getByRole('link',{name:'Accéder à mon espace de gestion'}).count(),0);
  await visitorPage.getByRole('button',{name:'Contenus publiés'}).click();
  await visitorPage.getByRole('link',{name:'Galeries'}).waitFor();
  await visitorPage.getByRole('button',{name:'Profil',exact:true}).click();
  await visitorPage.getByLabel('Prénom',{exact:true}).fill('Marie');
  await visitorPage.getByLabel('Nom de famille',{exact:true}).fill('Test');
  await visitorPage.getByLabel('Téléphone',{exact:true}).fill('0123456789');
  await visitorPage.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await visitorPage.getByRole('status').getByText('Profil enregistré.').waitFor();
  await visitorPage.reload();
  await visitorPage.getByLabel('Prénom',{exact:true}).waitFor();
  assert.equal(await visitorPage.getByLabel('Prénom',{exact:true}).inputValue(),'Marie');
  await visitorPage.goto(url+'/admin');
  await visitorPage.getByRole('heading',{name:'Accès refusé'}).waitFor();
  await visitorContext.close();
  await page.goto(url+'/login');
  await page.locator('input[type=email]').fill('ui@example.test');
  await page.locator('input[type=password]').fill('ui-test-password-123');
  const streamConnected=page.waitForResponse(r=>r.url().includes('/api/notifications/stream') && r.status()===200);
  await page.locator('button[type=submit]').click();
  await page.waitForURL('**/admin',{waitUntil:'commit',timeout:15000});
  await streamConnected;
  const adminToken=await page.evaluate(()=>localStorage.getItem('emmaus_token'));
  const staffContext=await browser.newContext();
  await staffContext.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'
    ?route.continue():route.abort());
  const staffPage=await staffContext.newPage();
  await staffPage.goto(url+'/login');
  await staffPage.locator('input[type=email]').fill('staff@example.test');
  await staffPage.locator('input[type=password]').fill('staff-test-password-123');
  const staffStream=staffPage.waitForResponse(r=>r.url().includes('/api/notifications/stream') && r.status()===200);
  await staffPage.locator('button[type=submit]').click();
  await staffPage.waitForURL('**/admin');
  await staffStream;
  async function changeStaff(body){
    const response=await fetch(process.env.VITE_API_URL+'/api/users/'+staff._id,{method:'PATCH',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+adminToken},body:JSON.stringify(body)});
    assert.equal(response.status,200);
  }
  await changeStaff({role:'visitor'});
  await staffPage.getByRole('heading',{name:'Accès refusé'}).waitFor({timeout:20000});
  const publicStaffStream=staffPage.waitForResponse(r=>r.url().includes('/api/notifications/stream') && r.status()===200);
  await staffPage.goto(url+'/');
  await publicStaffStream;
  await changeStaff({isActive:false});
  await staffPage.waitForFunction(()=>!localStorage.getItem('emmaus_token'),{},{timeout:20000});
  await staffContext.close();
  await page.goto(url+'/admin/programs');
  await page.getByRole('button',{name:'+ Ajouter un programme'}).click();
  const programDialog=page.getByRole('dialog',{name:'Programme'});
  await programDialog.getByLabel('Titre (fr)').fill('Programme illustré');
  await programDialog.getByRole('button',{name:'EN',exact:true}).click();
  await programDialog.getByLabel('Titre (en)').fill('Illustrated program');
  await programDialog.getByRole('button',{name:'FR',exact:true}).click();
  await programDialog.locator('input[type=file]').setInputFiles({name:'program.png',mimeType:'image/png',buffer:imageFixture});
  await programDialog.getByRole('img',{name:'Aperçu de l’image'}).waitFor();
  assert.equal(imageUploads,0);
  await programDialog.getByLabel('Crédit de l’image').fill('Auteur · CC0 1.0');
  await programDialog.getByLabel('Lien de la source').fill('https://commons.wikimedia.org/wiki/File:Example.jpg');
  await programDialog.getByLabel('Publié',{exact:true}).check();
  await programDialog.getByRole('button',{name:'Enregistrer'}).click();
  await programDialog.waitFor({state:'hidden'});
  assert.equal(imageUploads,1);
  await page.getByRole('button',{name:'Archiver'}).first().click();
  const archiveConfirmation=page.getByRole('dialog',{name:'Confirmer l’action'});
  await archiveConfirmation.getByText('Archiver ce programme ?').waitFor();
  await archiveConfirmation.getByRole('button',{name:'Annuler'}).click();
  await archiveConfirmation.waitFor({state:'hidden'});
  const programsPreview=await context.newPage();
  await programsPreview.goto(url+'/programs');
  await programsPreview.getByRole('heading',{name:'Programme illustré'}).first().waitFor();
  assert.equal(await programsPreview.getByRole('img',{name:'Programme illustré'}).count(),1);
  await programsPreview.getByRole('link',{name:/Illustration · Auteur/}).waitFor();
  await programsPreview.close();
  await page.goto(url+'/admin');
  const contactPage=await context.newPage();
  await contactPage.goto(url+'/contact');
  await contactPage.locator('[name=name]').fill('Contact de test');
  await contactPage.locator('[name=email]').fill('contact-ui@example.test');
  const subject=contactPage.getByRole('combobox');
  await subject.fill('Renseignement général');
  await subject.press('Enter');
  await contactPage.locator('[name=message]').fill('Message reçu en direct');
  const submitted=contactPage.waitForResponse(r=>r.url().includes('/api/messages') && r.request().method()==='POST' && r.status()===201);
  await contactPage.locator('form:has(textarea[name=message]) button[type=submit]').click();
  await submitted;
  await contactPage.close();
  await page.getByRole('button',{name:'Notifications',exact:true}).click();
  await page.locator('a[href^="/admin/messages?message="]').filter({hasText:'Renseignement général'}).click();
  const contactDialog=page.getByRole('dialog',{name:'Message de contact'});
  await contactDialog.getByText('Message reçu en direct',{exact:true}).waitFor();
  await contactDialog.getByRole('button',{name:'Fermer',exact:true}).first().click();
  await page.goto(url+'/admin');
  await page.getByRole('button',{name:'Ouvrir le menu'}).click();
  await page.getByRole('link',{name:'Contenus des pages'}).click();
  const pageTabs=page.getByRole('tablist',{name:'Pages du site'});
  await pageTabs.getByRole('tab',{name:'Accueil'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Modifier Vision',exact:true}).count(),0);
  await pageTabs.getByRole('tab',{name:'Accueil'}).press('ArrowRight');
  assert.equal(await pageTabs.getByRole('tab',{name:'À propos'}).getAttribute('aria-selected'),'true');
  await page.getByRole('button',{name:'Modifier l’identité du pasteur'}).click();
  const pastorDialog=page.getByRole('dialog',{name:'Identité du pasteur'});
  assert.equal(await pastorDialog.getByLabel('Nom affiché du pasteur').inputValue(),'Pasteur Jean Dupont');
  await pastorDialog.getByLabel('Nom affiché du pasteur').fill('Pasteur Marie Diallo');
  await pastorDialog.getByRole('button',{name:'Enregistrer'}).click();
  await pastorDialog.waitFor({state:'hidden'});
  await page.getByText('Profil du pasteur enregistré.').waitFor();
  await page.getByRole('button',{name:'Modifier Bannière',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Contenu de page'});
  await dialog.waitFor();
  await dialog.getByRole('button',{name:'EN',exact:true}).click();
  await dialog.getByLabel('Titre (en)',{exact:true}).fill('About our church');
  await dialog.getByRole('button',{name:'FR',exact:true}).click();
  await dialog.getByLabel('Libellé du premier bouton (fr)',{exact:true}).fill('Écrire à la mission');
  await dialog.getByLabel('Lien du premier bouton',{exact:true}).fill('/contact');
  await dialog.getByLabel('Choisir une image sur cet appareil').setInputFiles({name:'page.png',mimeType:'image/png',buffer:imageFixture});
  await dialog.getByRole('img',{name:'Aperçu de l’image'}).waitFor();
  assert.equal(imageUploads,1);
  await dialog.getByLabel('Troisième texte (fr)',{exact:true}).fill('Texte complémentaire de la bannière');
  await dialog.getByRole('button',{name:'Enregistrer'}).click();
  await dialog.waitFor({state:'hidden'});
  assert.equal(imageUploads,2);
  const publicContext=await browser.newContext();
  await publicContext.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'
    ?route.continue():route.abort());
  const livePreview=await publicContext.newPage();
  const publicStream=livePreview.waitForResponse(r=>r.url().includes('/api/content/stream') && r.status()===200);
  await livePreview.goto(url+'/about');
  await publicStream;
  await livePreview.getByText('Texte complémentaire de la bannière',{exact:true}).waitFor();
  await livePreview.getByText('Pasteur Marie Diallo accueille la communauté.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Modifier Vision',exact:true}).click();
  await dialog.getByLabel('Titre (fr)',{exact:true}).fill('Vision personnalisée');
  await dialog.getByLabel('Contenu (fr)',{exact:true}).fill('Notre vision');
  await dialog.getByLabel('Contenu complémentaire (fr)',{exact:true}).fill('Précision sur la vision');
  await dialog.getByLabel('URL de l’image',{exact:true}).fill('https://example.test/vision.png');
  await dialog.getByRole('button',{name:'Enregistrer'}).click();
  await dialog.waitFor({state:'hidden'});
  await livePreview.getByRole('heading',{name:'Vision personnalisée'}).waitFor();
  await livePreview.getByText('Précision sur la vision',{exact:true}).waitFor();
  await publicContext.close();
  await page.getByRole('button',{name:'Modifier Face-à-face',exact:true}).click();
  await dialog.getByLabel('Contenu (fr)',{exact:true}).fill('Rencontres de la communauté');
  await dialog.getByText('Éléments de liste et fichiers',{exact:true}).click();
  await dialog.getByRole('button',{name:'Ajouter un élément'}).click();
  await dialog.getByLabel('Titre de l’élément',{exact:true}).fill('Une rencontre');
  await dialog.getByLabel('Texte de l’élément',{exact:true}).fill('Questions et réponses');
  await dialog.getByRole('button',{name:'EN',exact:true}).click();
  await dialog.getByLabel('Contenu (en)',{exact:true}).fill('Community conversations');
  await dialog.getByRole('button',{name:'FR',exact:true}).click();
  await dialog.getByLabel('Publié',{exact:true}).check();
  await dialog.getByRole('button',{name:'Enregistrer'}).click();
  await dialog.waitFor({state:'hidden'});
  await page.getByRole('button',{name:'Modifier Valeur · Amour',exact:true}).click();
  await dialog.getByLabel('Titre (fr)',{exact:true}).fill('Valeur de test');
  await dialog.getByLabel('Contenu (fr)',{exact:true}).fill('Description de la valeur');
  await dialog.getByRole('button',{name:'Enregistrer'}).click();
  await dialog.waitFor({state:'hidden'});
  const preview=await context.newPage();
  await preview.goto(url+'/about');
  await preview.getByRole('heading',{name:'Valeur de test',exact:true}).waitFor();
  await preview.getByText('Texte complémentaire de la bannière',{exact:true}).waitFor();
  await preview.getByText('Précision sur la vision',{exact:true}).waitFor();
  assert.equal(await preview.locator('img[src="https://example.test/vision.png"]').count(),1);
  assert.ok(await preview.locator('#objectifs').getByRole('link').count()>0);
  await page.getByRole('button',{name:'Modifier Vision',exact:true}).click();
  await dialog.getByLabel('Contenu (fr)',{exact:true}).fill('');
  await dialog.getByRole('button',{name:'Enregistrer'}).click();
  await dialog.waitFor({state:'hidden'});
  await page.getByRole('button',{name:'Modifier Objectifs',exact:true}).click();
  await dialog.getByLabel('Utiliser uniquement les actions renseignées').check();
  await dialog.getByRole('button',{name:'Enregistrer'}).click();
  await dialog.waitFor({state:'hidden'});
  await preview.reload();
  await preview.getByRole('heading',{name:'Vision personnalisée'}).waitFor();
  assert.equal(await preview.getByText('Vision historique',{exact:true}).count(),0);
  assert.equal(await preview.locator('#objectifs').getByRole('link').count(),0);
  await preview.goto(url+'/about?locale=en');
  await preview.getByText('Community conversations',{exact:true}).waitFor();
  await preview.goto(url+'/about?locale=fr');
  await page.getByRole('button',{name:'Modifier Valeur · Amour',exact:true}).click();
  await dialog.getByLabel('Publié',{exact:true}).uncheck();
  await dialog.getByRole('button',{name:'Enregistrer'}).click();
  await dialog.waitFor({state:'hidden'});
  await preview.reload();
  await preview.getByRole('heading',{name:'Face-à-face',exact:true}).waitFor();
  assert.equal(await preview.getByRole('heading',{name:'Valeur de test',exact:true}).count(),0);
  await preview.close();
  await page.getByRole('button',{name:'Ouvrir le menu'}).click();
  await page.getByRole('link',{name:/Galerie/}).click();
  await page.getByRole('button',{name:'+ Créer une galerie'}).click();
  const gallery=page.getByRole('dialog',{name:'Galerie'});
  await gallery.getByLabel('name (fr)').fill('Galerie de test');
  await gallery.getByRole('button',{name:'Enregistrer'}).click();
  await gallery.waitFor({state:'hidden'});
  await page.getByRole('button',{name:/Galerie de test/}).click();
  await page.getByText('Galerie de test · 0/10 photos').waitFor();
  const galleryToken=await page.evaluate(()=>localStorage.getItem('emmaus_token'));
  const apiBase=process.env.VITE_API_URL;
  const galleryHeaders={'Content-Type':'application/json',Authorization:'Bearer '+galleryToken};
  const folderList=await (await fetch(apiBase+'/api/gallery/folders?lang=raw',{headers:galleryHeaders})).json();
  const folderId=folderList.data.find(f=>f.name.fr==='Galerie de test')._id;
  for(let i=0;i<2;i++){
    const response=await fetch(apiBase+'/api/gallery/images',{method:'POST',headers:galleryHeaders,
      body:JSON.stringify({folder:folderId,imageUrl:url+'/test-program.jpg?photo='+i,order:i})});
    assert.equal(response.status,201);
  }
  await page.goto(url+'/gallery/'+folderId);
  await page.getByRole('button',{name:'Galerie de test 1'}).click();
  const photoViewer=page.getByRole('dialog',{name:'Galerie de test'});
  await photoViewer.getByText('1 / 2').waitFor();
  await page.keyboard.press('ArrowRight');
  await photoViewer.getByText('2 / 2').waitFor();
  await photoViewer.getByRole('button',{name:/Précédent/}).click();
  await photoViewer.getByText('1 / 2').waitFor();
  await page.keyboard.press('Escape');
  await photoViewer.waitFor({state:'hidden'});
  await page.goto(url+'/admin/gallery');
  await page.getByRole('button',{name:/Galerie de test/}).click();
  await page.getByRole('button',{name:'Descendre la photo 1'}).click();
  await page.getByRole('button',{name:'Monter la photo 2'}).waitFor();
  await page.getByLabel('Choisir des photos sur cet appareil').setInputFiles({name:'gallery.png',mimeType:'image/png',buffer:imageFixture});
  await page.getByRole('img',{name:'Aperçu de gallery.png'}).waitFor();
  assert.equal(imageUploads,2);
  await page.getByRole('button',{name:'Envoyer les photos'}).click();
  await page.getByText('Galerie de test · 3/10 photos').waitFor();
  assert.equal(imageUploads,3);
  videoFixture=await makeSilentVideo(page);
  await page.getByRole('button',{name:'Ouvrir le menu'}).click();
  await page.getByRole('link',{name:'Vidéos',exact:true}).click();
  await page.getByRole('button',{name:'Ajouter',exact:true}).click();
  const videoDialog=page.getByRole('dialog',{name:'Vidéos'});
  await videoDialog.getByLabel('Titre (fr)').fill('Vidéo de test');
  await videoDialog.locator('input[type=date]').fill('2030-01-01');
  await videoDialog.getByLabel('Lien URL de la vidéo').fill(url+'/test-video.webm');
  await videoDialog.getByRole('button',{name:'Prévisualiser la vidéo'}).click();
  await videoDialog.getByRole('button',{name:'Masquer l’aperçu'}).click();
  assert.equal(videoUploads,0);
  await videoDialog.getByRole('button',{name:'Enregistrer'}).click();
  await videoDialog.waitFor({state:'hidden'});
  await page.goto(url+'/videos');
  await page.getByRole('button',{name:'Regarder',exact:true}).click();
  await page.waitForFunction(()=>{const v=document.querySelector('video');return v && v.readyState>=2;});
  assert.equal(await page.locator('video').getAttribute('src'),url+'/test-video.webm');
  await page.locator('video').evaluate(v=>{v.muted=true;return v.play();});
  await page.waitForFunction(()=>document.querySelector('video')?.currentTime>0.1);
  const eventResponse=await fetch(apiBase+'/api/events',{method:'POST',headers:galleryHeaders,
    body:JSON.stringify({title:{fr:'Événement prioritaire'},date:'2030-01-01',order:1})});
  assert.equal(eventResponse.status,201);
  await page.goto(url+'/');
  await page.locator('#galerie').waitFor();
  await page.locator('#videos').waitFor();
  await page.locator('#evenements').waitFor();
  const mediaIds=()=>page.locator('section[id]').evaluateAll(nodes=>nodes.map(n=>n.id).filter(id=>['galerie','videos','evenements'].includes(id)));
  assert.deepEqual(await mediaIds(),['galerie','videos','evenements']);
  await page.goto(url+'/admin/settings');
  const logoField=page.getByRole('group',{name:'Logo du site facultative'});
  const logoUploads=imageUploads;
  await logoField.locator('input[type=file]').setInputFiles({name:'logo.png',mimeType:'image/png',buffer:imageFixture});
  await logoField.getByRole('img',{name:'Aperçu de l’image'}).waitFor();
  assert.equal(imageUploads,logoUploads);
  await logoField.getByRole('button',{name:'Retirer la sélection'}).click();
  assert.equal(imageUploads,logoUploads);
  await page.locator('input[name=logo]').fill(url+'/test-program.jpg');
  const settingsEditorToken=await page.evaluate(()=>localStorage.getItem('emmaus_token'));
  const concurrentSettings=await fetch(process.env.VITE_API_URL+'/api/settings',{
    method:'PUT',headers:{Authorization:'Bearer '+settingsEditorToken,'Content-Type':'application/json'},
    body:JSON.stringify({copyright:'Modification concurrente'})});
  assert.equal(concurrentSettings.status,200);
  await page.getByRole('alert').getByText(/Les paramètres ont été modifiés ailleurs/).waitFor();
  await page.getByRole('button',{name:'Recharger les paramètres'}).click();
  await page.getByRole('dialog',{name:'Confirmer l’action'}).getByRole('button',{name:'Confirmer'}).click();
  await page.getByText('Paramètres rechargés.').waitFor();
  assert.equal(await page.locator('input[name=copyright]').inputValue(),'Modification concurrente');
  await logoField.locator('input[type=file]').setInputFiles({name:'logo.png',mimeType:'image/png',buffer:imageFixture});
  await logoField.getByRole('img',{name:'Aperçu de l’image'}).waitFor();
  assert.equal(imageUploads,logoUploads);
  await page.locator('input[name=siteName]').fill('Mission Emmaüs test');
  await page.getByRole('button',{name:'Monter Événements'}).click();
  await page.getByRole('button',{name:'Monter Événements'}).click();
  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await page.getByText('Paramètres enregistrés.').waitFor();
  assert.equal(imageUploads,logoUploads+1);
  await page.goto(url+'/');
  await page.waitForFunction(()=>document.title==='Mission Emmaüs test');
  await page.waitForFunction(expected=>document.querySelector('link[rel="icon"]')?.href===expected,url+'/test-program.jpg');
  await page.locator('#evenements').waitFor();
  await page.locator('#galerie').waitFor();
  await page.locator('#videos').waitFor();
  assert.deepEqual(await mediaIds(),['evenements','galerie','videos']);
  await page.goto(url+'/admin/gallery');
  await page.getByRole('button',{name:'Ouvrir le menu'}).click();
  await page.getByRole('link',{name:'Administrateurs'}).click();
  await page.getByRole('button',{name:/ui@example.test/}).click();
  const account=page.getByRole('dialog',{name:'Détails du compte'});
  await account.getByLabel('name',{exact:true}).fill('Administratrice');
  await account.getByRole('button',{name:'Enregistrer les informations'}).click();
  await account.locator('textarea').fill('Note de suivi');
  await account.getByRole('button',{name:'Ajouter une note'}).click();
  await account.getByText(/Note de suivi/).waitFor();
  await account.getByRole('button',{name:'Fermer',exact:true}).first().click();
  await page.getByRole('button',{name:'Ouvrir le menu'}).click();
  await page.getByRole('link',{name:'Traductions'}).click();
  await page.getByRole('button',{name:'Ajouter une traduction'}).click();
  const translation=page.getByRole('dialog',{name:'Traduction'});
  await translation.getByLabel('namespace',{exact:true}).fill('nav');
  await translation.getByLabel('key',{exact:true}).fill('home');
  await translation.getByLabel('Texte (fr)').fill('Accueil personnalisé');
  await translation.getByRole('button',{name:'EN',exact:true}).click();
  await translation.getByLabel('Texte (en)').fill('Custom home');
  await translation.getByRole('button',{name:'Enregistrer'}).click();
  await translation.waitFor({state:'hidden'});
  const subscription=await fetch(process.env.VITE_API_URL+'/api/newsletter/subscribe',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({email:'subscriber@example.test',name:'Abonné',community:'Jeunesse',consent:true})
  });
  assert.equal(subscription.status,202);
  const confirmationJob=await mongoose.model('MailJob').findOne({to:'subscriber@example.test',kind:'transactional'}).lean();
  const confirmationToken=new URL(confirmationJob.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token');
  const confirmed=await fetch(process.env.VITE_API_URL+'/api/newsletter/confirm',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:confirmationToken})
  });
  assert.equal(confirmed.status,200);
  await page.getByRole('button',{name:'Ouvrir le menu'}).click();
  await page.getByRole('link',{name:'Newsletter'}).click();
  await page.getByRole('button',{name:/subscriber@example.test/}).waitFor();
  const liveSubscription=await fetch(process.env.VITE_API_URL+'/api/newsletter/subscribe',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({email:'live-member@example.test',name:'Nouvel abonné',consent:true})
  });
  assert.equal(liveSubscription.status,202);
  await page.getByRole('button',{name:/live-member@example.test/}).waitFor();
  await page.getByRole('button',{name:/subscriber@example.test/}).click();
  const subscriber=page.getByRole('dialog',{name:'Détails de l’abonné'});
  await subscriber.getByLabel('Nouvelle note').fill('Suivi newsletter');
  await subscriber.getByRole('button',{name:'Ajouter une note'}).click();
  await subscriber.getByText(/Suivi newsletter/).waitFor();
  await subscriber.getByRole('button',{name:'Créer ou associer un compte'}).click();
  await page.getByRole('dialog',{name:'Confirmer l’action'}).getByRole('button',{name:'Confirmer'}).click();
  await subscriber.getByText('Invitation mise en file d’envoi.').waitFor();
  const invitation=await mongoose.model('MailJob').findOne({to:'subscriber@example.test',kind:'invitation'}).lean();
  assert.ok(invitation);
  const activationToken=new URL(invitation.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token');
  await subscriber.getByRole('button',{name:'Fermer'}).click();
  await page.setViewportSize({width:1280,height:900});
  await page.getByRole('link',{name:'Contenus des pages'}).waitFor();
  await page.goto(url+'/admin/settings');
  await page.locator('textarea[name=addresses]').fill('Adresse de test');
  await page.locator('textarea[name=whatsappNumbers]').fill('+225 01 23 45 67 89');
  await page.getByLabel('social.facebook',{exact:true}).fill('https://facebook.com/test');
  await Promise.all([page.waitForResponse(r=>r.url().includes('/api/settings') && r.request().method()==='PUT' && r.status()===200),
    page.getByRole('button',{name:'Enregistrer',exact:true}).click()]);
  const settingsToken=await page.evaluate(()=>localStorage.getItem('emmaus_token'));
  const putBlock=async(key,body)=>{
    const r=await fetch(process.env.VITE_API_URL+'/api/pages/'+key,{method:'PUT',headers:{
      Authorization:'Bearer '+settingsToken,'Content-Type':'application/json'},body:JSON.stringify(body)});
    assert.equal(r.status,200);
  };
  await putBlock('footer.notice',{key:'footer.notice',page:'footer',title:{fr:'Avis du pied de page'},
    content:{fr:'Information du pied de page'},attachments:[{label:{fr:'Document du pied de page'},url:'https://example.test/document.pdf'}],isPublished:true});
  await putBlock('legal.privacy',{key:'legal.privacy',page:'legal',title:{fr:'Confidentialité personnalisée'},
    content:{fr:'Texte de confidentialité'},attachments:[{label:{fr:'Document de confidentialité'},url:'https://example.test/privacy.pdf'}],isPublished:true});
  await page.goto(url+'/contact');
  await page.locator('footer').getByText('Adresse de test',{exact:true}).waitFor();
  await page.locator('footer').getByRole('link',{name:'Document du pied de page'}).waitFor();
  await page.goto(url+'/legal/privacy');
  await page.getByRole('heading',{name:'Confidentialité personnalisée'}).waitFor();
  await page.waitForFunction(()=>document.title==='Confidentialité personnalisée · Mission Emmaüs test');
  await page.getByRole('link',{name:'Document de confidentialité'}).waitFor();
  await page.goto(url+'/admin/settings');
  for(const selector of ['textarea[name=addresses]','textarea[name=whatsappNumbers]','input[name="social.facebook"]'])
    await page.locator(selector).fill('');
  await Promise.all([page.waitForResponse(r=>r.url().includes('/api/settings') && r.request().method()==='PUT' && r.status()===200),
    page.getByRole('button',{name:'Enregistrer',exact:true}).click()]);
  await page.goto(url+'/contact');
  await page.locator('textarea[name=message]').waitFor();
  assert.equal(await page.getByText('Adresse de test',{exact:true}).count(),0);
  assert.equal(await page.locator('footer a[href^="https://wa.me/"]').count(),0);
  assert.equal(await page.locator('footer a[href="https://facebook.com/test"]').count(),0);
  await page.goto(url+'/about');
  await page.getByRole('heading',{name:'Face-à-face',exact:true}).waitFor();
  await page.getByText('Rencontres de la communauté',{exact:true}).waitFor();
  await page.getByText('Questions et réponses',{exact:true}).waitFor();
  await page.getByRole('heading',{name:/À propos|Emmaüs/}).first().waitFor();
  await page.getByRole('button',{name:'Accueil personnalisé',exact:true}).first().waitFor();
  const action=page.getByRole('link',{name:'Écrire à la mission'});
  await action.waitFor();
  assert.equal(await action.getAttribute('href'),'/contact');
  await action.click();
  await page.waitForURL('**/contact');
  const token=await page.evaluate(()=>localStorage.getItem('emmaus_token'));
  const folders=await fetch(process.env.VITE_API_URL+'/api/gallery/folders?lang=raw',{headers:{Authorization:'Bearer '+token}}).then(r=>r.json());
  const folder=folders.data.find(f=>f.name?.fr==='Galerie de test');
  assert.ok(folder);
  await page.goto(url+'/gallery/'+folder._id);
  await page.getByLabel('Message',{exact:true}).fill('Commentaire de vérification');
  await page.getByRole('button',{name:'Envoyer',exact:true}).click();
  await page.getByRole('status').getByText('Votre commentaire sera visible après modération.').waitFor();
  await page.goto(url+'/admin/comments');
  await page.getByRole('button',{name:/Commentaire de vérification/}).click();
  const comment=page.getByRole('dialog',{name:'Commentaire'});
  await comment.getByLabel('Texte du commentaire').fill('Commentaire corrigé');
  await Promise.all([
    page.waitForResponse(r=>r.url().includes('/content') && r.request().method()==='PATCH' && r.status()===200),
    comment.getByRole('button',{name:'Enregistrer le texte'}).click()
  ]);
  await comment.getByRole('button',{name:'Approuvé'}).click();
  await comment.waitFor({state:'hidden'});
  await page.goto(url+'/gallery/'+folder._id);
  await page.getByText('Commentaire corrigé',{exact:true}).waitFor();
  await page.getByText('Modifié par la modération',{exact:true}).waitFor();
  await page.goto(url+'/account');
  await page.getByRole('button',{name:'Mes contributions'}).click();
  await page.getByText('Commentaire corrigé',{exact:true}).waitFor();
  await page.goto(url+'/admin/users');
  await page.getByRole('button',{name:/ui@example.test/}).click();
  const userDetails=page.getByRole('dialog',{name:'Détails du compte'});
  await userDetails.getByRole('button',{name:'Modifier cet écrit'}).click();
  await userDetails.getByLabel('Texte de l’écrit').fill('Écrit modifié depuis le compte');
  await userDetails.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await userDetails.getByText('Écrit modifié depuis le compte',{exact:true}).waitFor();
  await page.goto(url+'/gallery/'+folder._id);
  await page.getByText('Écrit modifié depuis le compte',{exact:true}).waitFor();
  await page.goto(url+'/activate-account?locale=en&token='+encodeURIComponent(activationToken));
  await page.waitForFunction(()=>!new URLSearchParams(location.search).has('token'));
  await page.getByLabel('Password',{exact:true}).fill('invited-password-12345');
  await page.getByLabel('Confirm password',{exact:true}).fill('invited-password-12345');
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await page.getByRole('status').getByText('Account activated. You can sign in.').waitFor();
  await page.goto(url+'/newsletter?token=invalid&action=confirm-subscription&locale=zh');
  await page.getByRole('button',{name:'确认订阅'}).click();
  await page.getByRole('status').getByText('链接无效或已过期。').waitFor();
  await page.goto(url+'/newsletter?locale=en');
  await page.getByText('I agree to receive news by email.').waitFor();
  await page.locator('footer').getByRole('button',{name:/de$/i}).click();
  await page.reload();
  await page.getByText('Ich möchte Neuigkeiten per E-Mail erhalten.').waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'),'de');
  assert.deepEqual(errors,[]);
  console.log('Interface vérifiée sur Chrome, en mobile et sur ordinateur.');
} catch(error) {
  if(browserPage) {
    console.error('Page :',browserPage.url());
    console.error('Texte :',(await browserPage.locator('body').innerText().catch(()=>'' )).slice(0,1500));
    console.error('Erreurs navigateur :',errors);
    console.error('Requêtes échouées :',failedRequests.slice(-15));
  }
  throw error;
} finally {
  if(browser){await browser.close();console.log('Chrome fermé.');}
  if(api){const closing=new Promise(resolve=>api.close(resolve));api.closeAllConnections();await closing;console.log('API locale fermée.');}
  if(web){await web.close();console.log('Vite fermé.');}
  if(testOutput)rmSync(testOutput,{recursive:true,force:true});
  await mongoose.disconnect();
  if(mongo){await mongo.stop();console.log('MongoDB local arrêté.');}
}
