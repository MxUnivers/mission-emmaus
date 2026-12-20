/** Vérifie que les liens médias de la base répondent (spot-check des URLs uniques). */
import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { SiteSettings } from '../models/SiteSettings.js';
import { PageContent } from '../models/PageContent.js';
import { Video } from '../models/Video.js';
import { Event } from '../models/Event.js';
import { Community } from '../models/Community.js';
import { GalleryFolder } from '../models/Gallery.js';
import { Testimonial } from '../models/Testimonial.js';

await mongoose.connect(env.mongoUri);
const st = await SiteSettings.findOne().lean();
const urls = new Set([
  st?.logo, st?.pastor?.photo,
  ...(await PageContent.find().select('image').lean()).map((p) => p.image),
  ...(await Video.find().select('videoUrl thumbnail').lean()).flatMap((v) => [v.videoUrl, v.thumbnail]),
  ...(await Event.find().select('image').lean()).map((e) => e.image),
  ...(await Community.find().select('image').lean()).map((c) => c.image),
  ...(await GalleryFolder.find().select('coverImage').lean()).map((f) => f.coverImage),
  ...(await Testimonial.find().select('avatar').lean()).map((t) => t.avatar),
].filter((u) => typeof u === 'string' && u.startsWith('http')));
console.log(`${urls.size} URLs uniques à tester...\n`);

let ok = 0, ko = 0;
for (const u of urls) {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    const res = await fetch(u, { method: 'HEAD', signal: ctrl.signal, redirect: 'follow' });
    clearTimeout(t);
    if (res.ok) { ok++; console.log(`[OK ${res.status}] ${u.slice(0, 90)}`); }
    else { ko++; console.log(`[KO ${res.status}] ${u.slice(0, 90)}`); }
  } catch (e) {
    ko++; console.log(`[KO réseau: ${e.cause?.code || e.name}] ${u.slice(0, 90)}`);
  }
}
console.log(`\nLIENS : ${ok} OK, ${ko} KO sur ${urls.size}`);
await mongoose.disconnect();
process.exit(ko ? 1 : 0);
