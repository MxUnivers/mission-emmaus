/** Remplace les avatars readdy.ai morts par des portraits Unsplash vérifiés. */
import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Testimonial } from '../models/Testimonial.js';

await mongoose.connect(env.mongoUri);
const map = [
  ['Marie-Claire Dupont', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&h=200&fit=crop'],
  ['Jean-Baptiste Mensah', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&h=200&fit=crop'],
  ['Sophie Legrand', 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=200&h=200&fit=crop'],
];
for (const [name, avatar] of map) {
  const r = await Testimonial.updateOne({ name }, { avatar });
  console.log(`${name} : ${r.modifiedCount ? 'avatar remplacé' : 'déjà OK / introuvable'}`);
}
await mongoose.disconnect();
