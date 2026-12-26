import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config({path:fileURLToPath(new URL('../.env',import.meta.url)),quiet:true});
const site='https://mission-emmaus.org';
const api='https://emmaus.joyce-africa-shop.com';
const current=process.argv.includes('--current');
function check(condition,message){if(!condition)throw new Error(message);console.log(message+' · OK');}
try {
  for(const path of ['/api/health','/api/ready']){
    const response=await fetch(api+path,{signal:AbortSignal.timeout(15000)});
    check(response.ok,'API '+path);
  }
  const page=await fetch(site+'/login',{signal:AbortSignal.timeout(15000)});
  check(page.ok,'Page de connexion publique');
  const adminPage=await fetch(site+'/admin',{signal:AbortSignal.timeout(15000)});
  check(adminPage.ok,'Page d’administration publique');
  const localWeb=fileURLToPath(new URL('../../mission-emmaus-web/out/',import.meta.url));
  const localHtml=readFileSync(localWeb+'index.html','utf8');
  const asset=localHtml.match(/src="(\/assets\/index-[A-Za-z0-9_-]+\.js)"/)?.[1];
  check(Boolean(asset),'Fichier JavaScript local identifié');
  const publicHtml=await page.text();
  if(current){
    console.log('Compilation locale publiée · '+(publicHtml.includes(asset)?'oui':'non'));
  }else{
    check(publicHtml.includes(asset),'Version du site publiée');
    const response=await fetch(site+asset,{signal:AbortSignal.timeout(15000)});
    const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
    const localAsset=readFileSync(localWeb+asset.slice(1));
    check(response.ok && hash(Buffer.from(await response.arrayBuffer()))===hash(localAsset),'Empreinte du site publié');
  }
  for(const origin of [site,'https://www.mission-emmaus.org']){
    const preflight=await fetch(api+'/api/auth/login',{method:'OPTIONS',headers:{Origin:origin,
      'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'},signal:AbortSignal.timeout(15000)});
    check(preflight.ok && preflight.headers.get('access-control-allow-origin')===origin,'CORS '+origin);
  }
  check(Boolean(process.env.SEED_ADMIN_EMAIL && process.env.SEED_ADMIN_PASSWORD),'Accès local configuré');
  const login=await fetch(api+'/api/auth/login',{
    method:'POST',headers:{'Content-Type':'application/json',Origin:site},
    body:JSON.stringify({email:process.env.SEED_ADMIN_EMAIL,password:process.env.SEED_ADMIN_PASSWORD}),
    signal:AbortSignal.timeout(15000)
  });
  check(login.ok && login.headers.get('access-control-allow-origin')===site,'Connexion API et CORS');
  const data=await login.json();
  check(Boolean(data.token) && data.user?.role==='superadmin','Compte superadministrateur');
  for(const path of ['/api/users?limit=1','/api/gallery/folders?limit=1']){
    const response=await fetch(api+path,{headers:{Authorization:'Bearer '+data.token,Origin:site},signal:AbortSignal.timeout(15000)});
    check(response.ok,'Accès '+path.split('?')[0]);
  }
}catch(error){
  console.error('Vérification publique interrompue · '+(error.name==='Error'?error.message:error.name));
  process.exitCode=1;
}
