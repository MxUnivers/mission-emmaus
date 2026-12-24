import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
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
let mongo,api,web,browser;
try {
  mongo=await MongoMemoryServer.create({
    binary:{version:process.env.MONGOMS_VERSION || '8.0.12',
      downloadDir:fileURLToPath(new URL('../../mission-emmaus-api/node_modules/.cache/mongodb-memory-server',import.meta.url))},
    instance:{ip:'127.0.0.1',storageEngine:'wiredTiger'}
  });
  const uri=mongo.getUri('emmaus_ui_test');
  assert.equal(new URL(uri).hostname,'127.0.0.1');
  Object.assign(process.env,{NODE_ENV:'test',MONGO_URI:uri,JWT_SECRET:randomBytes(48).toString('hex'),
    REDIS_URL:'',SMTP_HOST:'',MAIL_FROM:'',FRONTEND_URL:'*',BASE_PATH:'/'});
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
  web=await createServer({server:{host:'127.0.0.1',port:0,strictPort:true},clearScreen:false});
  await web.listen();
  const url='http://127.0.0.1:'+web.httpServer.address().port;
  browser=await chromium.launch({executablePath:chromePath,headless:true,args:['--disable-background-networking']});
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.route('**/*',route=>{
    const u=new URL(route.request().url());
    return ['127.0.0.1','localhost'].includes(u.hostname) || ['data:','blob:'].includes(u.protocol)
      ?route.continue():route.abort();
  });
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'/login');
  await page.locator('input[type=email]').fill('ui@example.test');
  await page.locator('input[type=password]').fill('ui-test-password-123');
  await page.locator('button[type=submit]').click();
  await page.waitForURL('**/admin');
  await page.getByRole('button',{name:'Ouvrir le menu'}).click();
  await page.getByRole('link',{name:'Contenus des pages'}).click();
  await page.getByRole('button',{name:'Gérer la bannière about',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Contenu de page'});
  await dialog.waitFor();
  await dialog.getByRole('button',{name:'EN',exact:true}).click();
  await dialog.getByLabel('title (en)').fill('About our church');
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
  await page.setViewportSize({width:1280,height:900});
  await page.getByRole('link',{name:'Contenus des pages'}).waitFor();
  await page.goto(url+'/about');
  await page.getByRole('heading',{name:/À propos|Emmaüs/}).first().waitFor();
  assert.deepEqual(errors,[]);
  console.log('Interface vérifiée sur Chrome, en mobile et sur ordinateur.');
} finally {
  if(browser)await browser.close();
  if(web)await web.close();
  if(api){api.closeAllConnections();await new Promise(resolve=>api.close(resolve));}
  await mongoose.disconnect();
  if(mongo)await mongo.stop();
}
