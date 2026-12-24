import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { createServer as createNetServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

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
let mongo,api,web,browser,browserPage;
const errors=[];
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
    REDIS_URL:'',SMTP_HOST:'',MAIL_FROM:'',FRONTEND_URL:'http://127.0.0.1:'+webPort,BASE_PATH:'/'});
  const {createApp}=await import('../../mission-emmaus-api/src/app.js');
  const {User}=await import('../../mission-emmaus-api/src/models/User.js');
  const {SiteSettings}=await import('../../mission-emmaus-api/src/models/SiteSettings.js');
  await mongoose.connect(uri,{autoCreate:false,autoIndex:false});
  for(const name of mongoose.modelNames())await mongoose.model(name).createCollection();
  await User.create({email:'ui@example.test',password:'ui-test-password-123',role:'superadmin'});
  await SiteSettings.create({siteName:'Emmaüs test'});
  const app=createApp();app.locals.missingCollections=[];
  api=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>api.once('listening',resolve));
  process.env.VITE_API_URL='http://127.0.0.1:'+api.address().port;
  web=await createServer({server:{host:'127.0.0.1',port:webPort,strictPort:true},clearScreen:false});
  await web.listen();
  const url='http://127.0.0.1:'+web.httpServer.address().port;
  browser=await chromium.launch({executablePath:chromePath,headless:true,args:['--disable-background-networking']});
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.route('**/*',route=>{
    const u=new URL(route.request().url());
    return ['127.0.0.1','localhost'].includes(u.hostname) || ['data:','blob:'].includes(u.protocol)
      ?route.continue():route.abort();
  });
  const page=browserPage=await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'/login');
  await page.locator('input[type=email]').fill('ui@example.test');
  await page.locator('input[type=password]').fill('ui-test-password-123');
  await page.locator('button[type=submit]').click();
  await page.waitForURL('**/admin',{waitUntil:'commit',timeout:15000});
  await page.getByRole('button',{name:'Ouvrir le menu'}).click();
  await page.getByRole('link',{name:'Contenus des pages'}).click();
  await page.getByRole('button',{name:'Gérer la bannière about',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Contenu de page'});
  await dialog.waitFor();
  await dialog.getByRole('button',{name:'EN',exact:true}).click();
  await dialog.getByLabel('title (en)',{exact:true}).fill('About our church');
  await dialog.getByRole('button',{name:'FR',exact:true}).click();
  await dialog.getByLabel('ctaLabel (fr)',{exact:true}).fill('Écrire à la mission');
  await dialog.getByLabel('ctaLink',{exact:true}).fill('/contact');
  await dialog.getByRole('button',{name:'Enregistrer'}).click();
  await dialog.waitFor({state:'hidden'});
  await page.getByRole('button',{name:'Ouvrir le menu'}).click();
  await page.getByRole('link',{name:/Galerie/}).click();
  await page.getByRole('button',{name:'+ Créer une galerie'}).click();
  const gallery=page.getByRole('dialog',{name:'Galerie'});
  await gallery.getByLabel('name (fr)').fill('Galerie de test');
  await gallery.getByRole('button',{name:'Enregistrer'}).click();
  await gallery.waitFor({state:'hidden'});
  await page.getByRole('button',{name:/Galerie de test/}).click();
  await page.getByText('Galerie de test · 0/10 photos').waitFor();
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
  await page.getByRole('button',{name:'Ouvrir le menu'}).click();
  await page.getByRole('link',{name:'Newsletter'}).click();
  await page.getByRole('button',{name:/subscriber@example.test/}).click();
  const subscriber=page.getByRole('dialog',{name:'Détails de l’abonné'});
  await subscriber.getByLabel('Nouvelle note').fill('Suivi newsletter');
  await subscriber.getByRole('button',{name:'Ajouter une note'}).click();
  await subscriber.getByText(/Suivi newsletter/).waitFor();
  await subscriber.getByRole('button',{name:'Fermer'}).click();
  await page.setViewportSize({width:1280,height:900});
  await page.getByRole('link',{name:'Contenus des pages'}).waitFor();
  await page.goto(url+'/about');
  await page.getByRole('heading',{name:/À propos|Emmaüs/}).first().waitFor();
  await page.getByRole('button',{name:'Accueil personnalisé',exact:true}).first().waitFor();
  const action=page.getByRole('link',{name:'Écrire à la mission'});
  await action.waitFor();
  assert.equal(await action.getAttribute('href'),'/contact');
  await action.click();
  await page.waitForURL('**/contact');
  assert.deepEqual(errors,[]);
  console.log('Interface vérifiée sur Chrome, en mobile et sur ordinateur.');
} catch(error) {
  if(browserPage) {
    console.error('Page :',browserPage.url());
    console.error('Texte :',(await browserPage.locator('body').innerText().catch(()=>'' )).slice(0,1500));
    console.error('Erreurs navigateur :',errors);
  }
  throw error;
} finally {
  if(browser){await browser.close();console.log('Chrome fermé.');}
  if(api){const closing=new Promise(resolve=>api.close(resolve));api.closeAllConnections();await closing;console.log('API locale fermée.');}
  if(web){await web.close();console.log('Vite fermé.');}
  await mongoose.disconnect();
  if(mongo){await mongo.stop();console.log('MongoDB local arrêté.');}
}
