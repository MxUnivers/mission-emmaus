// Import éditorial facultatif. --prepare télécharge les illustrations CC0.
// --apply utilise uniquement l'API locale d'administration sur le port 5501.
import 'dotenv/config';
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import mongoose from 'mongoose';
import { selectDatabase } from './target-mongo.mjs';

const directory = path.join(path.dirname(fileURLToPath(import.meta.url)), 'editorial-assets');
const target = process.env.PREVIEW_MONGO_DB || 'emmaus';
const port = Number(process.env.PREVIEW_PORT || 5501);
if (![5501, 5502].includes(port)) throw Error('Port de prévisualisation invalide.');
const api = 'http://127.0.0.1:' + port;
const sources = [
  { key: 'culte-rwanda', file: 'Worshiping God in Rwanda.jpg', author: 'Nibeza', program: 'Culte dominical', caption: 'Louange et musique' },
  { key: 'etude', file: 'Bible Study (Unsplash).jpg', author: 'Ben White', program: 'Étude biblique', caption: 'Étude de la Bible' },
  { key: 'priere', file: 'Reading Scripture (Unsplash).jpg', author: 'Aaron Burden', program: 'Prière intercession', caption: 'Lecture et méditation' },
  { key: 'chorale-seattle', file: 'The Total Experience Gospel Choir sings, "We Can Make It Together" (11876588155).jpg', author: 'Seattle City Council', program: 'Réunion chorale', caption: 'Chorale gospel' },
  { key: 'partage', file: 'Friends talking over tea (Unsplash).jpg', author: 'Matthew Henry', program: 'Évangélisation', caption: 'Rencontre et partage' },
].map(s => ({ ...s, source: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(s.file.replaceAll(' ', '_')), license: 'CC0 1.0' }));
const manifestPath = path.join(directory, 'manifest.json');
const mode = process.argv[2];

async function prepare() {
  await mkdir(directory, { recursive: true });
  let previous = [];
  try { previous = JSON.parse(await readFile(manifestPath, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const manifest = [];
  for (const source of sources) {
    const imagePath = path.join(directory, source.key + '.jpg');
    try { await access(imagePath); }
    catch {
      const url = new URL('https://commons.wikimedia.org/w/api.php');
      url.search = new URLSearchParams({ action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'url', iiurlwidth: '1280', titles: 'File:' + source.file });
      const response = await fetch(url, { headers: { 'User-Agent': 'MissionEmmausContentEditor/1.0' } });
      if (!response.ok) throw Error('Recherche Wikimedia impossible ' + response.status);
      const page = Object.values((await response.json()).query.pages)[0];
      const thumb = page.imageinfo?.[0]?.thumburl;
      if (!thumb || !['thumb.wikimedia.org','upload.wikimedia.org'].includes(new URL(thumb).hostname)) throw Error('Image Wikimedia introuvable.');
      const image = await fetch(thumb, { headers: { 'User-Agent': 'MissionEmmausContentEditor/1.0' } });
      if (!image.ok) throw Error('Téléchargement impossible ' + image.status + ' ' + source.key);
      const bytes = Buffer.from(await image.arrayBuffer());
      if (bytes.length > 8_000_000 || bytes[0] !== 255 || bytes[1] !== 216) throw Error('Fichier JPEG invalide.');
      await writeFile(imagePath, bytes, { flag: 'wx' });
    }
    const old = previous.find(s => s.key === source.key);
    manifest.push({ ...source, ...(old?.imagekitUrl ? { imagekitUrl: old.imagekitUrl } : {}) });
    console.log('Illustration préparée', source.key);
  }
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
}

async function apply() {
  if (!process.env.MONGO_URI || !process.env.SEED_ADMIN_EMAIL || !process.env.SEED_ADMIN_PASSWORD) throw Error('Configuration locale incomplète.');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  if (manifest.length !== sources.length || sources.some(s => !manifest.some(m => m.key === s.key && m.source === s.source))) throw Error('Manifeste inattendu.');
  await mongoose.connect(selectDatabase(process.env.MONGO_URI, target), { autoCreate: false, autoIndex: false });
  try {
    if (mongoose.connection.name !== target) throw Error('Base inattendue.');
    const db = mongoose.connection.db;
    const pending = await Promise.all(['contactmessages','events','videos','galleryimages'].map(n => db.collection(n).countDocuments({ notificationPending: true })));
    const login = await fetch(api + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD }) });
    if (!login.ok) throw Error('Connexion administrateur impossible.');
    const { token, user } = await login.json();
    if (!token || user?.role !== 'superadmin' || user.email?.toLowerCase() !== process.env.SEED_ADMIN_EMAIL.toLowerCase()) throw Error('Compte inattendu.');
    const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
    async function request(endpoint, method = 'GET', body) {
      const r = await fetch(api + endpoint, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      if (!r.ok) throw Error('API ' + method + ' ' + endpoint.split('?')[0] + ' HTTP ' + r.status);
      return r.json();
    }
    const programs = (await request('/api/programs?lang=raw&limit=100')).data;
    const settings = await request('/api/settings');
    const sunday = programs.find(p => p.title?.fr === 'Culte dominical' && !p.isDeleted);
    const sundayTime = [sunday?.startTime, sunday?.endTime].join(' - ').replace(/\s/g, '');
    const canPublishSunday = Boolean(sunday && !sunday.isPublished && sunday.day?.fr === 'Dimanche' && settings.address &&
      sundayTime === String(settings.serviceTimes?.sunday || '').replace(/\s/g, ''));

    async function upload(item) {
      if (item.imagekitUrl) return item.imagekitUrl;
      const bytes = await readFile(path.join(directory, item.key + '.jpg'));
      if (bytes[0] !== 255 || bytes[1] !== 216) throw Error('JPEG invalide.');
      const auth = await request('/api/uploads/upload-auth', 'POST');
      const form = new FormData();
      form.append('file', new Blob([bytes], { type: 'image/jpeg' }), item.key + '.jpg');
      form.append('fileName', 'illustration-' + item.key + '.jpg');
      form.append('folder', '/mission-emmaus/illustrations');
      for (const k of ['publicKey','token','expire','signature']) form.append(k, String(auth[k]));
      const r = await fetch('https://upload.imagekit.io/api/v1/files/upload', { method: 'POST', body: form });
      if (!r.ok) throw Error('Envoi ImageKit impossible ' + r.status);
      const result = await r.json();
      if (!result.url || new URL(result.url).protocol !== 'https:') throw Error('URL ImageKit invalide.');
      item.imagekitUrl = result.url;
      await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
      console.log('ImageKit', item.key);
      return result.url;
    }

    for (const item of manifest) {
      const program = programs.find(p => p.title?.fr === item.program && !p.isDeleted);
      if (!program) { console.log('Programme absent', item.key); continue; }
      const changes = {};
      if (!program.image) changes.image = await upload(item);
      if ((changes.image || program.image === item.imagekitUrl) && !program.imageCredit) {
        changes.imageCredit = item.author + ' · CC0 1.0';
        changes.imageSource = item.source;
      }
      if (program._id === sunday?._id && canPublishSunday) {
        changes.isPublished = true;
        changes.location = { ...program.location, fr: settings.address };
      }
      if (Object.keys(changes).length) {
        await request('/api/programs/' + program._id, 'PUT', changes);
        console.log('Programme mis à jour', item.key, changes.isPublished ? '(publié)' : '(statut conservé)');
      }
    }

    const time = String(settings.serviceTimes?.wednesday || '').match(/^(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})$/);
    if (time && settings.address && !programs.some(p => p.title?.fr === 'Culte du mercredi' && !p.isDeleted)) {
      await request('/api/programs', 'POST', {
        title: { fr: 'Culte du mercredi', en: 'Wednesday service' },
        description: { fr: 'Retrouvez la communauté pour le rendez-vous du mercredi. Contactez-nous pour toute précision.', en: 'Join the community for the Wednesday gathering. Contact us for details.' },
        day: { fr: 'Mercredi', en: 'Wednesday' }, location: { fr: settings.address },
        startTime: time[1], endTime: time[2], category: 'culte', image: await upload(manifest[0]),
        imageCredit: manifest[0].author + ' · CC0 1.0', imageSource: manifest[0].source, isPublished: true,
      });
      console.log('Culte du mercredi ajouté selon les horaires du site.');
    }
    const wednesday = programs.find(p => p.title?.fr === 'Culte du mercredi' && !p.isDeleted);
    if (wednesday?.image === manifest[0].imagekitUrl && !wednesday.imageCredit) {
      await request('/api/programs/' + wednesday._id, 'PUT', { imageCredit: manifest[0].author + ' · CC0 1.0', imageSource: manifest[0].source });
    }

    // L'ajout de photos déclenche le traitement des notifications en attente.
    // En présence d'autres notifications, laisser la galerie à créer manuellement.
    if (pending.some(Boolean)) { console.log('Galerie ignorée en présence de notifications en attente.'); return; }
    const folders = (await request('/api/gallery/folders?lang=raw&limit=100')).data;
    let folder = folders.find(f => f.name?.fr === 'Illustrations de la vie de l’Église' && !f.isDeleted);
    if (!folder) {
      folder = await request('/api/gallery/folders', 'POST', {
        name: { fr: 'Illustrations de la vie de l’Église', en: 'Church life illustrations' },
        description: { fr: 'Images d’illustration libres, sans lien avec des événements réels d’Emmaüs.', en: 'Free illustrative images, not photographs of Emmaüs events.' },
        coverImage: await upload(manifest[0]),
        isPublished: false,
      });
    }
    if (folder.isPublished) { console.log('Galerie déjà publiée, aucun ajout automatique.'); return; }
    const detail = await request('/api/gallery/folders/' + folder._id + '?lang=raw');
    for (const item of manifest) {
      const imageUrl = await upload(item);
      if ((detail.images || []).some(i => i.imageUrl === imageUrl)) continue;
      await request('/api/gallery/images', 'POST', {
        folder: folder._id, imageUrl, caption: { fr: 'Illustration — ' + item.caption },
        description: { fr: 'Photo ' + item.author + ' · CC0 1.0 · ' + item.source },
      });
      console.log('Photo ajoutée à la galerie en brouillon', item.key);
    }
    const otherPending = await Promise.all(['contactmessages','events','videos'].map(n => db.collection(n).countDocuments({ notificationPending: true })));
    const otherGalleryPending = await db.collection('galleryimages').countDocuments({ notificationPending: true, folder: { $ne: new mongoose.Types.ObjectId(folder._id) } });
    const subscribers = await db.collection('newslettersubscribers').countDocuments({ status: 'active' });
    if (!otherPending.some(Boolean) && !otherGalleryPending && !subscribers) {
      await request('/api/gallery/folders/' + folder._id, 'PUT', { isPublished: true });
      console.log('Galerie d’illustrations publiée.');
    } else console.log('Galerie conservée en brouillon pour éviter des notifications non demandées.');
  } finally { await mongoose.disconnect(); }
}

try {
  if (mode === '--prepare') await prepare();
  else if (mode === '--apply') await apply();
  else console.log('Utiliser --prepare pour préparer les images, puis --apply pour importer via l’API locale.');
} catch (error) {
  console.error('Import interrompu', error.message);
  process.exitCode = 1;
  await mongoose.disconnect().catch(() => {});
}
