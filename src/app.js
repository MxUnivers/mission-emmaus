import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { resolveLang } from './middleware/resolveLang.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

import authRoutes from './routes/auth.js';
import usersRoutes from './routes/users.js';
import messagesRoutes from './routes/messages.js';
import settingsRoutes from './routes/settings.js';
import pagesRoutes from './routes/pages.js';
import translationsRoutes from './routes/translations.js';
import galleryRoutes from './routes/gallery.js';
import dashboardRoutes from './routes/dashboard.js';
import testimonialsExtra from './routes/testimonialsExtra.js';
import { mountResources } from './routes/resources.js';
import membersRoutes from './routes/members.js';
import communityRegistrationsRoutes from './routes/communityRegistrations.js';
import appointmentsRoutes from './routes/appointments.js';
import commentsRoutes from './routes/comments.js';

const requestBuckets = new Map();
function publicRateLimit(req, res, next) {
  if (!['POST'].includes(req.method) || req.path.startsWith('/auth')) return next();
  const key = req.ip || 'unknown';
  const now = Date.now();
  const bucket = requestBuckets.get(key) || { start: now, count: 0 };
  if (now - bucket.start > 60_000) {
    bucket.start = now;
    bucket.count = 0;
  }
  bucket.count += 1;
  requestBuckets.set(key, bucket);
  if (bucket.count > 30) return res.status(429).json({ message: 'Trop de requêtes, réessayez dans une minute.' });
  next();
}

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.frontendUrl?.split(',') || '*', credentials: true }));
  app.use(express.json({ limit: '200kb' }));
  app.use(morgan('dev'));
  app.use(publicRateLimit);
  app.use(resolveLang);

  app.get('/api/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));
  app.get('/api/langs', (_req, res) =>
    res.json({ langs: ['fr', 'en', 'de', 'zh', 'es', 'it', 'pt'], default: 'fr' })
  );

  app.use('/api/auth', authRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/members', membersRoutes);
  app.use('/api/messages', messagesRoutes);
  app.use('/api/community-registrations', communityRegistrationsRoutes);
  app.use('/api/appointments', appointmentsRoutes);
  app.use('/api/comments', commentsRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/pages', pagesRoutes);
  app.use('/api/translations', translationsRoutes);
  app.use('/api/gallery', galleryRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  // reorder AVANT le CRUD pour éviter tout conflit de route
  app.use('/api/testimonials', testimonialsExtra);
  mountResources(app);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
