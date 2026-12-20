/**
 * AUDIT MÉDIAS (lecture seule) : photos/images/liens manquants ou mal formés.
 * - photo du pasteur, logo, images des pages
 * - vidéos : videoUrl (lien) + miniature
 * - images events / communautés / programmes / galerie / avatars
 * Usage : npm run audit:media
 */
import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { SiteSettings } from '../models/SiteSettings.js';
import { PageContent } from '../models/PageContent.js';
import { Video } from '../models/Video.js';
import { Event } from '../models/Event.js';
import { Program } from '../models/Program.js';
import { Community } from '../models/Community.js';
import { GalleryFolder, GalleryImage } from '../models/Gallery.js';
import { Testimonial } from '../models/Testimonial.js';
import { getYouTubeId } from '../utils/media.js';

let fail = 0, warn = 0, pass = 0;
const line = (s, d = '') => console.log(`${s}${d ? ' — ' + d : ''}`);
const PASS = (n, d) => { pass++; line('[PASS] ' + n, d); };
const WARN = (n, d) => { warn++; line('[WARN] ' + n, d); };
const FAIL = (n, d) => { fail++; line('[FAIL] ' + n, d); };
const isUrl = (v) => typeof v === 'string' && /^https?:\/\/.+/.test(v);
const tr = (v) => (v && typeof v === 'object' ? (v.fr || v.en || '') : (v || ''));

await mongoose.connect(env.mongoUri);
console.log('--- AUDIT MÉDIAS ---\n');

// 1. Pasteur + logo + contact visuel
const st = await SiteSettings.findOne().lean();
console.log('1. Pasteur / identité visuelle');
st?.pastor?.photo
  ? PASS('Photo du pasteur renseignée', st.pastor.photo.slice(0, 80))
  : FAIL('Photo du pasteur VIDE', 'settings.pastor.photo');
st?.pastor?.name ? PASS(`Pasteur : ${st.pastor.name}`) : WARN('Nom du pasteur vide');
isUrl(st?.logo) ? PASS('Logo renseigné', st.logo.slice(0, 80)) : FAIL('Logo VIDE ou invalide');

// 2. Images des blocs de pages
console.log('\n2. Images des pages');
const pages = await PageContent.find().select('key image').lean();
for (const p of pages) {
  if (['home.hero', 'home.pastor', 'about.history', 'about.pastor'].includes(p.key)) {
    p.image
      ? PASS(`Page ${p.key} : image OK`)
      : WARN(`Page ${p.key} : image VIDE`, 'bloc sans visuel côté public');
  }
}

// 3. Vidéos : liens + miniatures
console.log('\n3. Vidéos (liens YouTube + miniatures)');
const videos = await Video.find().lean();
for (const v of videos) {
  const id = getYouTubeId(v.videoUrl || '');
  line(`  • "${tr(v.title)}"`);
  v.videoUrl
    ? (id ? PASS('  lien vidéo YouTube valide', v.videoUrl) : WARN('  lien vidéo NON-YouTube', `${v.videoUrl} (lecteur/thumbnail frontend = YouTube)`))
    : FAIL('  lien vidéo VIDE');
  v.thumbnail
    ? PASS('  miniature renseignée')
    : (id ? WARN('  miniature vide (dérivable du lien YouTube)') : WARN('  miniature vide'));
}

// 4. Autres images
console.log('\n4. Autres images');
const checks = [
  ['Événements', await Event.find().select('title image').lean(), (e) => tr(e.title), (e) => e.image, false],
  ['Programmes', await Program.find().select('title image').lean(), (p) => tr(p.title), (p) => p.image, true],
  ['Communautés', await Community.find().select('name image').lean(), (c) => tr(c.name), (c) => c.image, false],
  ['Témoignages (avatars)', await Testimonial.find().select('name avatar').lean(), (t) => t.name, (t) => t.avatar, false],
  ['Dossiers galerie (couvertures)', await GalleryFolder.find().select('name coverImage').lean(), (f) => tr(f.name), (f) => f.coverImage, false],
];
for (const [label, items, nameOf, imgOf, optional] of checks) {
  const missing = items.filter((i) => !imgOf(i));
  if (!missing.length) PASS(`${label} : ${items.length}/${items.length} avec image`);
  else if (optional) PASS(`${label} : image optionnelle (affichage par icônes)`, `${missing.length} sans image — OK`);
  else WARN(`${label} : ${missing.length}/${items.length} sans image`, missing.map(nameOf).join(' | '));
}
const nImg = await GalleryImage.countDocuments();
PASS(`Photos galerie : ${nImg} avec URL (vérifié par l'audit global)`);

// 5. Réseaux sociaux (gérés depuis l'admin, affichés footer/contact/pasteur)
console.log('\n5. Réseaux sociaux');
const social = st?.social || {};
for (const f of ['facebook', 'instagram', 'youtube', 'twitter']) {
  if (!social[f]) WARN(`Réseau ${f} vide`, 'masqué côté public (footer en conditionnel)');
  else if (/^https?:\/\/[^\s/$.?#]+\.[^\s]*$/i.test(social[f])) PASS(`Réseau ${f} OK`, social[f].slice(0, 60));
  else FAIL(`Réseau ${f} mal formé`, social[f]);
}
if (!st?.whatsapp) WARN('WhatsApp vide', 'lien wa.me absent du footer/contact');
else PASS('WhatsApp renseigné', st.whatsapp);

console.log(`\n===== MÉDIAS : ${pass} PASS, ${warn} WARN, ${fail} FAIL =====`);
await mongoose.disconnect();
process.exit(fail ? 1 : 0);
