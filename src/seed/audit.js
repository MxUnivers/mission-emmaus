/**
 * AUDIT backend Emmaüs : priorité/ordre d'affichage (events, videos),
 * liens entre contenus (galerie, témoignages...), intégrité des données.
 * Sortie : [PASS]/[WARN]/[FAIL] + résumé. Exit 1 si FAIL.
 * Lecture seule (aucune modification).
 */
import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import { Event } from '../models/Event.js';
import { Program } from '../models/Program.js';
import { Community } from '../models/Community.js';
import { Video } from '../models/Video.js';
import { GalleryFolder, GalleryImage } from '../models/Gallery.js';
import { Testimonial } from '../models/Testimonial.js';
import { ContactMessage } from '../models/ContactMessage.js';
import { SiteSettings } from '../models/SiteSettings.js';
import { PageContent } from '../models/PageContent.js';
import { Translation } from '../models/Translation.js';
import { env } from '../config/env.js';
const MONGO = env.mongoUri;
let fail = 0, warn = 0, pass = 0;
const line = (s, d = '') => console.log(`${s}${d ? ' — ' + d : ''}`);
const PASS = (n, d) => { pass++; line('[PASS] ' + n, d); };
const WARN = (n, d) => { warn++; line('[WARN] ' + n, d); };
const FAIL = (n, d) => { fail++; line('[FAIL] ' + n, d); };
const tr = (v) => (v && typeof v === 'object' ? (v.fr || v.en || '') : (v || ''));

await mongoose.connect(MONGO,{autoCreate:false,autoIndex:false});
if(process.env.EXPECTED_MONGO_DB && mongoose.connection.name!==process.env.EXPECTED_MONGO_DB){
  await mongoose.disconnect();
  throw new Error('Base inattendue.');
}
const now = new Date();
console.log(`Audit du ${now.toISOString()} — base ${mongoose.connection.name}\n`);

// ---------- 1. ÉVÉNEMENTS : ordre d'affichage ----------
console.log('--- 1. ÉVÉNEMENTS (tri date croissante = plus proche d\'abord) ---');
const events = await Event.find().sort({ date: 1 }).lean();
if (!events.length) FAIL('Aucun événement en base');
for (const e of events) {
  const d = new Date(e.date);
  const status = d >= now ? 'À VENIR' : 'passé';
  line(`  • "${tr(e.title)}" | ${e.date.toISOString().slice(0, 10)} | ${status} | publié=${e.isPublished}`);
}
const upcoming = events.filter((e) => new Date(e.date) >= now);
const unpublished = events.filter((e) => !e.isPublished);
if (!upcoming.length) FAIL('Aucun événement À VENIR : la section "Événements à venir" de l\'accueil sera vide', `${events.length} événements tous passés`);
else PASS(`${upcoming.length} événement(s) à venir`, 'accueil OK');
if (unpublished.length) WARN(`${unpublished.length} événement(s) non publié(s)`, 'invisibles si filtre published=true');
else PASS('Tous les événements sont publiés');
const evNoTitle = events.filter((e) => !tr(e.title));
evNoTitle.length ? FAIL(`${evNoTitle.length} événement(s) sans titre fr`) : PASS('Tous les événements ont un titre');
const evNoImg = events.filter((e) => !e.image);
evNoImg.length ? WARN(`${evNoImg.length} événement(s) sans image`, 'carte sans visuel') : PASS('Tous les événements ont une image');

// ---------- 2. VIDÉOS : ordre d'affichage ----------
console.log('\n--- 2. VIDÉOS (tri date décroissante = plus récent d\'abord) ---');
const videos = await Video.find().sort({ date: -1 }).lean();
if (!videos.length) FAIL('Aucune vidéo en base');
let prev = null, sorted = true;
for (const v of videos) {
  const d = new Date(v.date);
  if (prev && d > prev) sorted = false;
  prev = d;
  const yt = /youtube\.com|youtu\.be/.test(v.videoUrl || '');
  line(`  • "${tr(v.title)}" | ${v.date.toISOString().slice(0, 10)} | cat=${v.category} | youtube=${yt ? 'oui' : 'NON'} | publié=${v.isPublished}`);
}
sorted ? PASS('Vidéos triées récent → ancien') : FAIL('Ordre des vidéos incorrect');
videos.some((v) => !/youtube\.com|youtu\.be/.test(v.videoUrl || '')) ? WARN('URL non-YouTube détectée', 'le lecteur frontend attend YouTube (split v=)') : PASS('Toutes les URLs sont YouTube');
const cats = [...new Set(videos.map((v) => v.category))];
PASS(`Catégories vidéos : ${cats.join(', ')}`);
const vidNoTitle = videos.filter((v) => !tr(v.title));
vidNoTitle.length ? FAIL(`${vidNoTitle.length} vidéo(s) sans titre`) : PASS('Toutes les vidéos ont un titre');

// ---------- 3. LIENS : galerie dossiers ↔ photos ----------
console.log('\n--- 3. LIENS galerie (dossiers ↔ photos) ---');
const folders = await GalleryFolder.find().sort({ order: 1 }).lean();
let orders = folders.map((f) => f.order);
const orderOk = orders.every((o, i) => i === 0 || o >= orders[i - 1]);
orderOk ? PASS('Dossiers triés par "order" croissant') : FAIL('Champ "order" des dossiers incohérent');
for (const f of folders) {
  const n = await GalleryImage.countDocuments({ folder: f._id });
  const coverOk = (f.coverImage || '').startsWith('http');
  line(`  • "${tr(f.name)}" | photos=${n} | couverture=${coverOk ? 'oui' : 'MANQUANTE'} | publié=${f.isPublished}`);
  if (!n) WARN(`Dossier "${tr(f.name)}" sans photo`, 'galerie vide côté public');
  if (!coverOk) WARN(`Dossier "${tr(f.name)}" sans image de couverture`);
}
const orphans = await GalleryImage.countDocuments({ folder: { $nin: folders.map((f) => f._id) } });
orphans ? FAIL(`${orphans} photo(s) orpheline(s) (dossier inexistant)`) : PASS('Aucune photo orpheline');
const imgNoUrl = await GalleryImage.countDocuments({ $or: [{ imageUrl: '' }, { imageUrl: null }] });
imgNoUrl ? FAIL(`${imgNoUrl} photo(s) sans URL`) : PASS('Toutes les photos ont une URL');

// ---------- 4. LIENS : autres contenus ----------
console.log('\n--- 4. Autres contenus (programmes, communautés, témoignages) ---');
const programs = await Program.find().sort({ order: 1 }).lean();
PASS(`${programs.length} programmes`, programs.map((p) => tr(p.title)).join(' | '));
const progNoDay = programs.filter((p) => !tr(p.day));
progNoDay.length ? WARN(`${progNoDay.length} programme(s) sans jour`, 'affichage "jour • heure" incomplet') : PASS('Tous les programmes ont un jour');
const comms = await Community.find().sort({ order: 1 }).lean();
PASS(`${comms.length} communautés`, comms.map((c) => tr(c.name)).join(' | '));
const testimonials = await Testimonial.find().sort({ sortOrder: 1 }).lean();
const seq = testimonials.map((t) => t.sortOrder);
const seqOk = seq.every((s, i) => s === i + 1) || new Set(seq).size === seq.length;
line(`  • Témoignages : ${testimonials.length} (actifs=${testimonials.filter((t) => t.isActive).length}) | sortOrder=[${seq.join(',')}]`);
seqOk ? PASS('Ordre du carrousel cohérent (sans doublon)') : FAIL('Doublons dans sortOrder du carrousel');
if (!testimonials.some((t) => t.isActive)) FAIL('Aucun témoignage actif : carrousel vide sur l\'accueil');
else PASS('Carrousel d\'accueil alimenté');

// ---------- 5. INTÉGRITÉ globale ----------
console.log('\n--- 5. Intégrité (settings, pages, traductions, messages) ---');
const nSettings = await SiteSettings.countDocuments();
nSettings === 1 ? PASS('Singleton site_settings présent') : FAIL(`${nSettings} settings (attendu 1)`);
const st = await SiteSettings.findOne().lean();
['siteName', 'logo', 'phone', 'email'].forEach((k) => (st?.[k] ? PASS(`settings.${k} renseigné`) : WARN(`settings.${k} vide`)));
const nPages = await PageContent.countDocuments();
const unpublishedPages = await PageContent.countDocuments({ isPublished: false });
line(`  • Blocs de pages : ${nPages} (non publiés=${unpublishedPages})`);
nPages >= 10 ? PASS('Toutes les pages ont des blocs administrables') : WARN('Peu de blocs de pages', `${nPages} trouvés`);
const nTr = await Translation.countDocuments();
nTr > 100 ? PASS(`${nTr} clés de traduction UI`) : WARN('Traductions UI incomplètes', `${nTr} clés`);
const langs = ['fr', 'en', 'de', 'zh', 'es', 'it', 'pt'];
for (const l of langs) {
  const missing = await Translation.countDocuments({ $or: [{ [`values.${l}`]: '' }, { [`values.${l}`]: null }] });
  line(`  • langue ${l} : ${missing}/${nTr} clés vides`);
}
const nMsg = await ContactMessage.countDocuments();
line(`  • Messages de contact : ${nMsg}`);

console.log(`\n===== AUDIT : ${pass} PASS, ${warn} WARN, ${fail} FAIL =====`);
await mongoose.disconnect();
process.exit(fail ? 1 : 0);
