/**
 * Rafraîchit les dates de démo : événements passés -> futurs (à venir),
 * vidéos -> dates récentes. Conserve titres, images et traductions.
 * Usage : npm run refresh-dates
 */
import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Event } from '../models/Event.js';
import { Video } from '../models/Video.js';

const DAY = 24 * 60 * 60 * 1000;
await mongoose.connect(env.mongoUri);

const events = await Event.find().sort({ date: 1 });
console.log(`${events.length} événement(s) :`);
for (const [i, e] of events.entries()) {
  const newDate = new Date(Date.now() + [21, 35, 50][i % 3] * DAY);
  await Event.findByIdAndUpdate(e._id, { date: newDate });
  const title = e.title?.fr || e.title?.en || e._id;
  console.log(`  • "${title}" -> ${newDate.toISOString().slice(0, 10)}`);
}

const videos = await Video.find().sort({ date: -1 });
console.log(`${videos.length} vidéo(s) :`);
for (const [i, v] of videos.entries()) {
  const newDate = new Date(Date.now() - [7, 14, 21][i % 3] * DAY);
  await Video.findByIdAndUpdate(v._id, { date: newDate });
  const title = v.title?.fr || v.title?.en || v._id;
  console.log(`  • "${title}" -> ${newDate.toISOString().slice(0, 10)}`);
}

await mongoose.disconnect();
console.log('Dates rafraîchies.');
