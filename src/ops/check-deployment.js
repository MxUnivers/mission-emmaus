import 'dotenv/config';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import { createClient } from 'redis';
import '../app.js';
import { checkCollections } from '../config/db.js';
import { smtpConfigured, smtpOptions } from '../config/smtp.js';

// Contrôles en lecture seule. Aucun e-mail, fichier ou document n’est créé.
async function mongo(){
  if(!process.env.MONGO_URI)return [false,'MONGO_URI absent'];
  try{
    await mongoose.connect(process.env.MONGO_URI,{autoCreate:false,autoIndex:false,serverSelectionTimeoutMS:10000});
    if(process.env.EXPECTED_MONGO_DB && mongoose.connection.name!==process.env.EXPECTED_MONGO_DB)
      return [false,'base inattendue'];
    const missing=await checkCollections();
    return missing.length?[false,'collections absentes : '+missing.join(', ')]:[true,'collections présentes'];
  }finally{await mongoose.disconnect();}
}
async function redis(){
  if(!process.env.REDIS_URL)return [false,'REDIS_URL absent'];
  const client=createClient({url:process.env.REDIS_URL,socket:{connectTimeout:5000,reconnectStrategy:false}});
  client.on('error',()=>{});
  try{await client.connect();return (await client.ping())==='PONG'?[true,'PING réussi']:[false,'réponse inattendue'];}
  finally{if(client.isReady)await client.quit().catch(()=>client.destroy());else if(client.isOpen)client.destroy();}
}
async function smtp(){
  if(!smtpConfigured())return [false,'configuration SMTP incomplète'];
  const transport=nodemailer.createTransport(smtpOptions());
  try{await transport.verify();return [true,'connexion et authentification vérifiées'];}
  finally{transport.close();}
}
async function imagekit(){
  if(!process.env.IMAGEKIT_PUBLIC_KEY || !process.env.IMAGEKIT_PRIVATE_KEY || !process.env.IMAGEKIT_URL_ENDPOINT)
    return [false,'configuration ImageKit incomplète'];
  const response=await fetch('https://api.imagekit.io/v1/files?limit=1',{
    headers:{Authorization:'Basic '+Buffer.from(process.env.IMAGEKIT_PRIVATE_KEY+':').toString('base64')},signal:AbortSignal.timeout(10000)
  });
  await response.body?.cancel();
  return response.ok?[true,'accès API vérifié']:[false,'HTTP '+response.status];
}
const checks=[['MongoDB',mongo],['Redis',redis],['SMTP',smtp],['ImageKit',imagekit]];
const results=await Promise.all(checks.map(async([name,check])=>{
  try{const [ok,detail]=await check();return {name,ok,detail};}
  catch(error){return {name,ok:false,detail:'échec '+(error.code || error.name || 'inconnu')};}
}));
for(const {name,ok,detail} of results){
  console.log(`${name} : ${ok?'OK':'À corriger'} · ${detail}`);
  if(!ok)process.exitCode=1;
}
