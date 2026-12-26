// node deploy/run-verified-seed.mjs <emmaus|school_platform> <check|apply>
import 'dotenv/config';
import mongoose from 'mongoose';
import { spawn } from 'node:child_process';
import { selectDatabase } from './target-mongo.mjs';

async function run(script, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script], { env, stdio: 'pipe' });
    child.stdout.resume(); child.stderr.resume();
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolve() : reject(Error('Échec de ' + script + ' (code ' + code + ').')));
  });
}

async function main() {
  const [target, mode] = process.argv.slice(2);
  if (!['check','apply'].includes(mode)) throw Error('Mode invalide.');
  const uri = selectDatabase(process.env.MONGO_URI, target);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(process.env.SEED_ADMIN_EMAIL || '') ||
      (process.env.SEED_ADMIN_PASSWORD || '').length < 8 ||
      Buffer.byteLength(process.env.SEED_ADMIN_PASSWORD || '') > 72)
    throw Error('Identifiants de création administrateur manquants ou invalides.');
  const client = new mongoose.mongo.MongoClient(uri, { serverSelectionTimeoutMS: 15000 });
  try {
    await client.connect();
    if (client.db().databaseName !== target) throw Error('Base inattendue.');
    const collections = await client.db().listCollections({}, { nameOnly: true }).toArray();
    console.log('Cible vérifiée :', target, 'collections :', collections.length);
  } finally { await client.close(); }
  if (mode === 'check') return;
  const env = { ...process.env, MONGO_URI: uri, EXPECTED_MONGO_DB: target };
  delete env.ALLOW_DESTRUCTIVE_SEED;
  await run('src/seed/prepare-db.js', env);
  console.log('Collections préparées :', target);
  await run('src/seed/seed.js', env);
  console.log('Seeder Emmaüs terminé :', target);
}

main().catch(error => { console.error('Seeder interrompu :', error.message); process.exitCode = 1; });
