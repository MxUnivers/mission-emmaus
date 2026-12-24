/**
 * Seed Emmaüs — remplit MongoDB avec :
 *  - 1 admin (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD)
 *  - site_settings (depuis le frontend config/settings.js si dispo)
 *  - translations (depuis le frontend config/translations.js si dispo, sinon jeu minimal)
 *  - page_contents (toutes les pages administrables)
 *  - events, programs, communities, videos, gallery, testimonials (depuis mocks si dispo)
 *
 * Usage : npm run seed  |  npm run seed:destroy (--destroy vide tout)
 */
import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import path from 'path';
import { pathToFileURL } from 'url';
import { env } from '../config/env.js';
import { checkCollections } from '../config/db.js';
import '../app.js';
import { SUPPORTED_LANGS } from '../models/helpers/i18n.js';
import { User } from '../models/User.js';
import { SiteSettings } from '../models/SiteSettings.js';
import { Translation } from '../models/Translation.js';
import { PageContent } from '../models/PageContent.js';
import { Event } from '../models/Event.js';
import { Program } from '../models/Program.js';
import { Community } from '../models/Community.js';
import { Video } from '../models/Video.js';
import { GalleryFolder, GalleryImage } from '../models/Gallery.js';
import { Testimonial } from '../models/Testimonial.js';

const WEB = path.resolve(process.cwd(), '../mission-emmaus-web/src');

async function tryImport(rel) {
  try {
    const mod = await import(pathToFileURL(path.join(WEB, rel)).href);
    return mod;
  } catch (e) {
    console.log(`(seed) ${rel} introuvable, fallback intégré.`);
    return null;
  }
}

const L = (fr, en = '', de = '', zh = '', es = '', it = '', pt = '') => ({ fr, en, de, zh, es, it, pt });
const asL = (v) => (typeof v === 'string' ? { fr: v } : v || {});

/** Aplatit { nav: { home: {fr,en} }, about: { goalsList: [...] } } -> [{namespace,key,values}] */
function flattenTranslations(translations) {
  const out = [];
  for (const [lang, namespaces] of Object.entries(translations)) {
    for (const [ns, obj] of Object.entries(namespaces || {})) {
      walk(obj, `${ns}`, (key, leaf) => {
        let entry = out.find((e) => e.namespace === ns && e.key === key);
        if (!entry) {
          entry = { namespace: ns, key, values: {} };
          out.push(entry);
        }
        if (typeof leaf === 'string') entry.values[lang] = leaf;
      });
    }
  }
  // retire le préfixe namespace dupliqué (walk construit "nav.home", on veut key="home")
  for (const e of out) {
    const prefix = e.namespace + '.';
    if (e.key.startsWith(prefix)) e.key = e.key.slice(prefix.length);
  }
  return out;

  function walk(node, prefix, cb) {
    if (typeof node === 'string') return cb(prefix, node);
    if (Array.isArray(node)) {
      node.forEach((v, i) => walk(v, `${prefix}.${i}`, cb));
      return;
    }
    if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) walk(v, `${prefix}.${k}`, cb);
    }
  }
}

const MIN_TRANSLATIONS = {
  fr: { nav: { home: 'Accueil', about: 'À propos' }, hero: { welcome: 'Bienvenue à Emmaüs' } },
  en: { nav: { home: 'Home', about: 'About' }, hero: { welcome: 'Welcome to Emmaüs' } },
};

function pageBlocks() {
  return [
    { key: 'home.hero', page: 'home', section: 'hero', title: L('Bienvenue à Emmaüs', 'Welcome to Emmaüs', 'Willkommen bei Emmaüs'), subtitle: L('Une église, une famille, une mission', 'One church, one family, one mission'), content: L("Car là où deux ou trois sont assemblés en mon nom, je suis au milieu d'eux.", 'For where two or three are gathered in my name, there am I in the midst of them.'), content2: L('Matthieu 18:20', 'Matthew 18:20'), ctaLabel: L('Nous rejoindre', 'Join us'), ctaLink: '/contact', ctaLabel2: L('En savoir plus', 'Learn more'), ctaLink2: '/about', image: 'https://images.unsplash.com/photo-1504052434569-70ad5836ab65?w=1920&h=1080&fit=crop', order: 1 },
    { key: 'home.pastor', page: 'home', section: 'pastor', title: L('Message pastoral', 'Pastoral message'), content: L("Bienvenue à Emmaüs ! Notre désir est de vous accueillir dans une famille de foi où chacun peut découvrir l'amour de Dieu.", 'Welcome to Emmaüs! Our desire is to welcome you into a family of faith.'), image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop', order: 2 },
    { key: 'home.cta', page: 'home', section: 'cta', title: L('Devenir une église modèle qui impacte notre communauté et le monde pour Christ.', 'Become a model church impacting our community and the world for Christ.'), content: L("Proclamer l'Évangile, édifier les croyants, servir la communauté.", 'Proclaim the Gospel, build believers, serve the community.'), ctaLabel: L('Contactez-nous', 'Contact us'), ctaLink: '/contact', order: 3 },
    { key: 'about.history', page: 'about', section: 'history', title: L('Notre histoire', 'Our history'), content: L("Fondée en 2004, l'église Emmaüs est née d'une vision simple mais profonde.", 'Founded in 2004, Emmaüs Church was born from a simple yet profound vision.'), content2: L("Au fil des années, Emmaüs a connu une croissance remarquable.", 'Over the years, Emmaüs has experienced remarkable growth.'), content3: L("Aujourd'hui, Emmaüs continue d'être un phare d'espérance.", 'Today, Emmaüs continues to be a beacon of hope.'), image: 'https://images.unsplash.com/photo-1504052434569-70ad5836ab65?w=700&h=500&fit=crop', order: 1 },
    { key: 'about.vision', page: 'about', section: 'vision', title: L('Notre vision', 'Our vision'), content: L('Devenir une église modèle de discipleship qui impacte notre communauté et le monde pour Christ.', 'Become a model discipleship church impacting our community and the world for Christ.'), order: 2 },
    { key: 'about.mission', page: 'about', section: 'mission', title: L('Notre mission', 'Our mission'), content: L("Proclamer l'Évangile, édifier les croyants, servir la communauté et envoyer des missionnaires.", 'Proclaim the Gospel, build believers, serve the community and send missionaries.'), order: 3 },
    { key: 'about.pastor', page: 'about', section: 'pastor', title: L('Notre pasteur', 'Our pastor'), subtitle: L('Pasteur Jean Dupont — Pasteur Principal', 'Pastor Jean Dupont — Senior Pastor'), content: L('Pasteur Jean Dupont sert le Seigneur depuis plus de 25 ans.', 'Pastor Jean Dupont has been serving the Lord for over 25 years.'), content2: L('Son enseignement est à la fois profond et accessible.', 'His teaching is both deep and accessible.'), content3: L('"Ma plus grande joie est de voir des personnes découvrir leur identité en Christ."', '"My greatest joy is seeing people discover their identity in Christ."'), image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500&h=600&fit=crop', order: 4 },
    { key: 'about.goals', page: 'about', section: 'goals', title: L('Objectifs spirituels', 'Spiritual goals'), items: ['Édifier des disciples fervents et engagés', "Proclamer l'Évangile à notre communauté", 'Former des leaders spirituels de qualité', 'Impacter la société par des actions concrètes', 'Soutenir les missions nationales et internationales'].map((t) => ({ title: { fr: t }, text: { fr: '' }, icon: '' })), order: 5 },
    ...['love', 'word', 'community', 'service', 'mission', 'excellence'].map((k, i) => ({ key: `about.values.${k}`, page: 'about', section: 'values', title: L(k, k), content: L('', ''), order: 10 + i })),
    { key: 'contact.info', page: 'contact', section: 'info', title: L('Informations de contact', 'Contact information'), subtitle: L('Nous sommes là pour vous', 'We are here for you'), order: 1 },
    { key: 'footer.about', page: 'footer', section: 'about', title: L("À propos d'Emmaüs", 'About Emmaüs'), content: L('Emmaüs est une église chrétienne évangélique qui proclame Christ depuis plus de 20 ans.', 'Emmaüs is an evangelical Christian church proclaiming Christ for over 20 years.'), order: 1 },
    { key: 'programs.cta', page: 'programs', section: 'cta', title: L('Venez nous rejoindre', 'Come join us'), content: L('Tous nos programmes sont ouverts à tous.', 'All our programs are open to everyone.'), order: 1 },
    { key: 'communities.intro', page: 'communities', section: 'intro', title: L('Nos communautés', 'Our communities'), content: L('La croissance spirituelle se fait mieux en communauté.', 'Spiritual growth happens best in community.'), order: 1 },
    { key: 'videos.subscribe', page: 'videos', section: 'subscribe', title: L('Abonnez-vous à notre chaîne', 'Subscribe to our channel'), content: L('Ne manquez aucun message.', "Don't miss any message."), order: 1 },
    { key: 'gallery.intro', page: 'gallery', section: 'intro', title: L('Galerie photos', 'Photo gallery'), content: L('Retour en images sur nos moments de célébration.', 'A look back at our moments of celebration.'), order: 1 },
  ];
}

async function main() {
  const destroy = process.argv.includes('--destroy');
  if(destroy && (process.env.NODE_ENV==='production' || process.env.ALLOW_DESTRUCTIVE_SEED!=='YES')) throw new Error('Seed destructif interdit en production et soumis à ALLOW_DESTRUCTIVE_SEED=YES en développement.');
  await mongoose.connect(env.mongoUri,{autoCreate:false,autoIndex:false});
  const missing=await checkCollections();
  if(missing.length) throw new Error('Collections manquantes : '+missing.join(', ')+'. Lancez npm run db:prepare après vérification du quota.');
  console.log('MongoDB connecté.');

  if (destroy) {
    await Promise.all([User, SiteSettings, Translation, PageContent, Event, Program, Community, Video, GalleryFolder, GalleryImage, Testimonial].map((m) => m.deleteMany({})));
    console.log('Base vidée.');
    await mongoose.disconnect();
    return;
  }

  // 1. Admin
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@emmaus.fr').toLowerCase();
  const adminPass = process.env.SEED_ADMIN_PASSWORD;
  if (!adminPass || adminPass.length < 8) throw new Error('SEED_ADMIN_PASSWORD doit contenir au moins 8 caractères.');
  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({ name: 'Administrateur', email: adminEmail, password: adminPass, role: 'superadmin' });
    console.log('Admin créé :', adminEmail);
  } else {
    console.log('Admin existant :', adminEmail);
  }

  // 2. Settings
  const settingsMod = await tryImport('config/settings.js');
  const s = settingsMod?.siteSettings;
  if (!(await SiteSettings.findOne())) {
    await SiteSettings.create({
      siteName: s?.siteName || 'Emmaüs',
      tagline: asL(s?.tagline || 'Une église, une famille, une mission'),
      logo: s?.logo || '',
      colors: {
        primary: s?.colors?.primary || '#D4A853', primaryLight: s?.colors?.primaryLight || '#E8C989',
        primaryDark: s?.colors?.primaryDark || '#B8923A', secondary: s?.colors?.secondary || '#2D5F3F',
        secondaryLight: s?.colors?.secondaryLight || '#4A7F5F', accent: s?.colors?.accent || '#F5F0E8',
        text: s?.colors?.text || '#2C3E50', textLight: s?.colors?.textLight || '#5D6D7E',
        background: s?.colors?.background || '#FFFFFF', backgroundWarm: s?.colors?.backgroundWarm || '#FAF8F5',
        footer: s?.colors?.footer || '#1A1A2E', footerText: s?.colors?.footerText || '#FFFFFF',
      },
      phone: s?.phone || '', email: s?.email || '', whatsapp: s?.whatsapp || '', address: s?.address || '',
      social: { facebook: s?.social?.facebook || '', instagram: s?.social?.instagram || '', youtube: s?.social?.youtube || '', twitter: s?.social?.twitter || '' },
      serviceTimes: { sunday: s?.serviceTimes?.sunday || '10:00 - 12:00', wednesday: s?.serviceTimes?.wednesday || '19:00 - 20:30' },
      copyright: s?.footer?.copyright || '', slogan: asL(s?.footer?.slogan || ''),
      pastor: { name: s?.pastor?.name || 'Pasteur Jean Dupont', title: asL(s?.pastor?.title || ''), message: asL(s?.pastor?.message || ''), photo: s?.pastor?.photo || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500&h=600&fit=crop' },
      vision: asL(s?.vision || ''), mission: asL(s?.mission || ''),
    });
    console.log('site_settings créé.');
  }

  // 3. Translations
  const trMod = await tryImport('config/translations.js');
  const translations = trMod?.translations || MIN_TRANSLATIONS;
  const flat = flattenTranslations(translations);
  console.log(`Traductions : ${flat.length} clés.`);
  if(flat.length) await Translation.bulkWrite(flat.map(e=>{
    const values={};
    for(const l of SUPPORTED_LANGS) values[l]=e.values[l] || e.values.fr || e.values.en || '';
    return {updateOne:{filter:{namespace:e.namespace,key:e.key},update:{$setOnInsert:{namespace:e.namespace,key:e.key,values}},upsert:true}};
  }));
  // 4. Pages
  const localize=path=>Object.fromEntries(SUPPORTED_LANGS.map(lang=>[lang,path.split('.').reduce((v,k)=>v?.[k],translations[lang]) || '']));
  const blocks=pageBlocks();
  for(const page of ['about','communities','programs','events','gallery','videos','contact']) {
    const title=localize(page==='about'||page==='contact'?page+'.title':'sections.'+page);
    blocks.push({key:page+'.hero',page,section:'hero',title,subtitle:localize(page+'.subtitle'),order:0});
  }
  for(const b of blocks) {
    const mappings={
      'home.hero':{title:'hero.welcome',subtitle:'hero.subtitle',content:'hero.verse',content2:'hero.verseRef',ctaLabel:'hero.ctaPrimary',ctaLabel2:'hero.ctaSecondary'},
      'about.history':{title:'about.history',content:'about.historyText1',content2:'about.historyText2',content3:'about.historyText3'},
      'about.pastor':{title:'about.pastor',content:'about.pastorBio1',content2:'about.pastorBio2',content3:'about.pastorBio3'},
      'footer.about':{title:'footer.about',content:'footer.aboutText'}
    };
    const map=mappings[b.key] || (b.key.startsWith('about.values.') ? {title:'about.valuesList.'+b.key.split('.').at(-1)+'.title',content:'about.valuesList.'+b.key.split('.').at(-1)+'.desc'} : {});
    for(const [field,path] of Object.entries(map)){const value=localize(path);if(value.fr)b[field]=value;}

    await PageContent.findOneAndUpdate({ key: b.key }, { $setOnInsert: { ...b, isPublished: true } }, { upsert: true, setDefaultsOnInsert: true });
  }
  console.log('page_contents OK.');

  // 5. Collections (mocks)
  const mocks = await tryImport('mocks/data.js');
  const testiMod = await tryImport('mocks/testimonials.js');
  if (mocks && (await Event.countDocuments()) === 0 && mocks.mockEvents) {
    // Dates relatives au jour du seed : les événements restent "à venir" (priorité d'affichage accueil)
    const day = 24 * 60 * 60 * 1000;
    const futureDates = [21, 35, 50].map((d) => new Date(Date.now() + d * day));
    for (const [i, e] of mocks.mockEvents.entries()) {
      await Event.create({ title: asL(e.title), description: asL(e.description), program: asL(e.program), location: asL(e.location), image: e.image || '', date: futureDates[i % futureDates.length], startTime: e.startTime || e.start_time || '', endTime: e.endTime || e.end_time || '', isPublished: true });
    }
    console.log('events seedés (dates futures).');
  }
  if (mocks && (await Program.countDocuments()) === 0 && mocks.mockPrograms) {
    for (const [i, p] of mocks.mockPrograms.entries()) {
      await Program.create({ title: asL(p.title), description: asL(p.description), location: asL(p.location), day: asL(p.day), startTime: p.startTime || '', endTime: p.endTime || '', category: p.category || '', order: i, isPublished: true });
    }
    console.log('programs seedés.');
  }
  if (mocks && (await Community.countDocuments()) === 0 && mocks.mockCommunities) {
    for (const [i, c] of mocks.mockCommunities.entries()) {
      await Community.create({ name: asL(c.name), description: asL(c.description), leader: c.leader || '', day: asL(c.day), time: c.time || '', image: c.image || '', order: i, isPublished: true });
    }
    console.log('communities seedées.');
  }
  // Les vidéos de démonstration utilisent une URL de musique protégée.
  // Renseigner les vidéos autorisées depuis l’administration.
  console.log('Vidéos de démonstration ignorées.');

  if (mocks && (await GalleryFolder.countDocuments()) === 0 && mocks.mockGalleryFolders) {
    for (const [i, f] of mocks.mockGalleryFolders.entries()) {
      const folder = await GalleryFolder.create({ name: asL(f.name), description: asL(f.description), coverImage: f.coverImage || f.cover_image || '', order: i, isPublished: true });
      await GalleryImage.create({ folder: folder._id, imageUrl: f.coverImage || f.cover_image || '', caption: asL(f.name), order: 0 });
    }
    console.log('galerie seedée.');
  }
  const testimonials = testiMod?.mockTestimonials;
  if (testimonials && (await Testimonial.countDocuments()) === 0) {
    for (const [i, t] of testimonials.entries()) {
      await Testimonial.create({ name: t.name, role: asL(t.role), content: asL(t.content), avatar: t.avatar || '', isActive: t.is_active !== false, sortOrder: t.sort_order || i + 1 });
    }
    console.log('témoignages seedés.');
  }

  console.log('Seed terminé.');
  await mongoose.disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await mongoose.disconnect();
  process.exit(1);
});
