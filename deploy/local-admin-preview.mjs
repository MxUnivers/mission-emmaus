// Administration locale de la base configurée dans .env. Aucun envoi de courriel.
import 'dotenv/config';
import { selectDatabase } from './target-mongo.mjs';
const target = process.env.PREVIEW_MONGO_DB || 'emmaus';
const port = Number(process.env.PREVIEW_PORT || 5501);
if (![5501, 5502].includes(port)) throw Error('Port de prévisualisation invalide.');
process.env.MONGO_URI = selectDatabase(process.env.MONGO_URI, target);
process.env.CORS_ORIGINS = 'http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:5174,http://localhost:5174';
const { connectDB, checkCollections } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { default: mongoose } = await import('mongoose');
if (!process.env.MONGO_URI) throw Error('MONGO_URI est requis.');
await connectDB(process.env.MONGO_URI);
if (mongoose.connection.name !== target) { await mongoose.disconnect(); throw Error('Base inattendue.'); }
const app = createApp();
app.locals.missingCollections = await checkCollections();
const server = app.listen(port, '127.0.0.1', () => console.log('Administration locale', target, 'sur http://127.0.0.1:' + port));
async function stop() { server.close(); await mongoose.disconnect(); process.exit(0); }
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
