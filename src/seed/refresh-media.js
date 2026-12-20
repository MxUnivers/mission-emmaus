/**
 * Complète les médias manquants : photo du pasteur, images de pages,
 * miniatures vidéo dérivées des liens YouTube.
 * Usage : npm run refresh-media
 */
import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { SiteSettings } from '../models/SiteSettings.js';
import { PageContent } from '../models/PageContent.js';
import { Video } from '../models/Video.js';
import { youTubeThumbnail } from '../utils/media.js';

const PASTOR_PHOTO = 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500&h=600&fit=crop';
const HISTORY_IMG = 'https://images.unsplash.com/photo-1504052434569-70ad5836ab65?w=700&h=500&fit=crop';

await mongoose.connect(env.mongoUri);

// 1. Photo du pasteur
const st = await SiteSettings.findOne();
if (st && !st.pastor?.photo) {
  st.pastor.photo = PASTOR_PHOTO;
  await st.save();
  console.log('Photo du pasteur ajoutée.');
} else {
  console.log('Photo du pasteur déjà présente.');
}

// 2. Images des blocs de pages
for (const [key, image] of [['about.history', HISTORY_IMG], ['about.pastor', PASTOR_PHOTO]]) {
  const page = await PageContent.findOne({ key });
  if (page && !page.image) {
    page.image = image;
    await page.save();
    console.log(`Image ajoutée : ${key}`);
  } else {
    console.log(`Image déjà présente : ${key}`);
  }
}

// 3. Miniatures vidéo depuis les liens YouTube
const videos = await Video.find({ $or: [{ thumbnail: '' }, { thumbnail: null }] });
for (const v of videos) {
  const thumb = youTubeThumbnail(v.videoUrl);
  if (thumb) {
    v.thumbnail = thumb;
    await v.save();
    console.log(`Miniature ajoutée : ${v.title?.fr || v.title?.en}`);
  } else {
    console.log(`Lien non-YouTube, miniature manuelle requise : ${v.videoUrl}`);
  }
}

await mongoose.disconnect();
console.log('Médias complétés.');
