import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

const app = createApp();

connectDB(env.mongoUri).then(() => {
  app.listen(env.port, () => {
    console.log(`API Emmaüs en écoute sur http://localhost:${env.port}`);
    console.log(`Santé : http://localhost:${env.port}/api/health`);
  });
}).catch((e) => {
  console.error('MongoDB connexion échouée :', e.message);
  process.exit(1);
});
