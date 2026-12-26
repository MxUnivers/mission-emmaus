// Sauvegarde chiffrée de school_platform, liée au compte Windows courant.
// Modes create, verify <fichier>, drop <fichier> --confirm-school-platform,
// restore <fichier> --confirm-restore-school-platform (base absente ou vide).
import 'dotenv/config';
import mongoose from 'mongoose';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { gzipSync, gunzipSync } from 'node:zlib';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = resolve(dirname(fileURLToPath(import.meta.url)), 'local-backups');
const target = 'school_platform';
const { EJSON } = mongoose.mongo.BSON;
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

function dpapi(bytes, action) {
  const method = action === 'protect' ? 'Protect' : 'Unprotect';
  const command = 'Add-Type -AssemblyName System.Security; ' +
    '$b=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim()); ' +
    '[Console]::Write([Convert]::ToBase64String([System.Security.Cryptography.ProtectedData]::' +
    method + '($b,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser)))';
  const result = spawnSync('powershell.exe', ['-NoProfile','-NonInteractive','-Command',command],
    { input: bytes.toString('base64'), encoding: 'utf8', windowsHide: true, timeout: 15000 });
  if (result.status !== 0 || !result.stdout?.trim()) throw Error('Protection DPAPI indisponible.');
  return Buffer.from(result.stdout.trim(), 'base64');
}

function backupPath(name) {
  if (!name || basename(name) !== name) throw Error('Indiquez le nom du fichier de sauvegarde.');
  return resolve(directory, name);
}

async function snapshot(db) {
  const definitions = (await db.listCollections({}, { nameOnly: false }).toArray())
    .sort((a,b) => a.name.localeCompare(b.name));
  const collections = [];
  for (const definition of definitions) {
    if (definition.type !== 'collection' || definition.name.startsWith('system.'))
      throw Error('Type de collection non pris en charge, aucune suppression.');
    const collection = db.collection(definition.name);
    const indexes = (await collection.listIndexes().toArray()).sort((a,b) => a.name.localeCompare(b.name));
    const documents = await collection.find({}, { promoteValues: false }).sort({ _id: 1 }).toArray();
    collections.push({ name: definition.name, options: definition.options || {}, indexes, documents });
  }
  return Buffer.from(EJSON.stringify({ database: target, collections }, null, 0, { relaxed: false }));
}

async function unpack(name) {
  const envelope = JSON.parse(await readFile(backupPath(name), 'utf8'));
  if (envelope.format !== 1 || envelope.database !== target) throw Error('Format de sauvegarde inattendu.');
  const key = dpapi(Buffer.from(envelope.key, 'base64'), 'unprotect');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(envelope.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
  const bytes = gunzipSync(Buffer.concat([decipher.update(Buffer.from(envelope.data, 'base64')), decipher.final()]));
  key.fill(0);
  if (digest(bytes) !== envelope.sha256) throw Error('Somme de contrôle invalide.');
  const data = EJSON.parse(bytes.toString('utf8'), { relaxed: false });
  if (data.database !== target || !Array.isArray(data.collections)) throw Error('Contenu inattendu.');
  return { bytes, data };
}

async function main() {
  const [mode, name, confirmation] = process.argv.slice(2);
  if (!['create','verify','drop','restore'].includes(mode)) throw Error('Mode invalide.');
  if (mode === 'drop' && confirmation !== '--confirm-school-platform') throw Error('Confirmation de suppression requise.');
  if (mode === 'restore' && confirmation !== '--confirm-restore-school-platform') throw Error('Confirmation de restauration requise.');
  if (mode === 'verify') {
    const { data } = await unpack(name);
    console.log('Sauvegarde vérifiée, collections :', data.collections.length);
    return;
  }
  if (!process.env.MONGO_URI || new URL(process.env.MONGO_URI).pathname !== '/emmaus')
    throw Error('Connexion de référence inattendue.');
  const client = new mongoose.mongo.MongoClient(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
  try {
    await client.connect();
    const db = client.db(target);
    if (mode === 'create') {
      const bytes = await snapshot(db);
      const data = EJSON.parse(bytes.toString('utf8'), { relaxed: false });
      if (!data.collections.length) throw Error('Base vide, sauvegarde interrompue.');
      const key = randomBytes(32), iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key, iv);
      const encrypted = Buffer.concat([cipher.update(gzipSync(bytes)), cipher.final()]);
      const protectedKey = dpapi(key, 'protect');
      if (!dpapi(protectedKey, 'unprotect').equals(key)) throw Error('Vérification DPAPI impossible.');
      key.fill(0);
      const envelope = { format: 1, database: target, sha256: digest(bytes),
        key: protectedKey.toString('base64'), iv: iv.toString('base64'),
        tag: cipher.getAuthTag().toString('base64'), data: encrypted.toString('base64') };
      await mkdir(directory, { recursive: true, mode: 0o700 });
      const file = 'school-platform-' + new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomBytes(4).toString('hex') + '.json';
      await writeFile(backupPath(file), JSON.stringify(envelope), { flag: 'wx', mode: 0o600 });
      const verified = await unpack(file);
      if (!verified.bytes.equals(bytes)) throw Error('Vérification de sauvegarde impossible.');
      console.log('Sauvegarde chiffrée vérifiée :', file, 'collections :', data.collections.length);
    } else if (mode === 'drop') {
      const { bytes, data } = await unpack(name);
      const current = await snapshot(db);
      if (!current.equals(bytes)) throw Error('La base a changé depuis la sauvegarde. Nouvelle sauvegarde requise.');
      if (!data.collections.length) throw Error('Base vide, suppression interrompue.');
      await db.dropDatabase();
      const remaining = await db.listCollections({}, { nameOnly: true }).toArray();
      if (remaining.length) throw Error('Des collections subsistent après suppression.');
      console.log('Base school_platform supprimée. Collections restantes :', remaining.length);
    } else {
      const { data } = await unpack(name);
      if ((await db.listCollections({}, { nameOnly: true }).toArray()).length)
        throw Error('La base cible doit être vide avant restauration.');
      for (const item of data.collections) {
        if (!item.name || item.name.startsWith('system.')) throw Error('Nom de collection invalide.');
        await db.createCollection(item.name, item.options);
        const collection = db.collection(item.name);
        if (item.documents.length) await collection.insertMany(item.documents);
        for (const index of item.indexes.filter(i => i.name !== '_id_')) {
          const { key, v, ns, ...options } = index;
          const spec = Object.fromEntries(Object.entries(key).map(([k,val]) =>
            [k, typeof val === 'object' ? Number(val) : val]));
          await collection.createIndex(spec, options);
        }
      }
      console.log('Restauration terminée, collections :', data.collections.length);
    }
  } finally { await client.close(); }
}

main().catch(error => { console.error('Opération interrompue :', error.message); process.exitCode = 1; });
