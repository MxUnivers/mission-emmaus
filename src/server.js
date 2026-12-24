import { connectRedis } from './services/redis.js';
import { startMailWorker } from './services/mail.js';
import { env } from './config/env.js';
import { connectDB, checkCollections } from './config/db.js';
import { createApp } from './app.js';

const app=createApp();
connectDB(env.mongoUri).then(async()=>{
  const missing=await checkCollections();
  app.locals.missingCollections=missing;
  if(missing.length){
    const message='Collections manquantes : '+missing.join(', ')+'. Vérifiez le quota puis lancez npm run db:prepare.';
    if(process.env.ALLOW_PARTIAL_DATABASE!=='true')throw new Error(message);
    console.error('Mode partiel activé. '+message+' Le traitement des e-mails est suspendu.');
  }
  await connectRedis();
  if(!missing.length)startMailWorker();
  app.listen(env.port,()=>{
    console.log('API Emmaüs en écoute sur le port '+env.port);
  });
}).catch(e=>{
  console.error('Démarrage API impossible :',e.message);
  process.exit(1);
});
