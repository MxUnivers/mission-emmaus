import notificationsRoutes from './routes/notifications.js';
import contentStreamRoutes from './routes/contentStream.js';
import newsletterRoutes from './routes/newsletter.js';
import accountRoutes from './routes/account.js';
import { invalidateCache, cached, redisReady } from './services/redis.js';
import { publishStateUpdate } from './services/stateUpdates.js';
import uploadsRoutes from './routes/uploads.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { restrictCorsOrigins } from './config/cors.js';
import { smtpConfigured } from './config/smtp.js';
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

const requestBuckets=new Map(), authBuckets=new Map();
function limited(req,res,next,buckets,max,windowMs) {
  const now=Date.now(),key=req.ip || 'unknown';
  let bucket=buckets.get(key);
  if(!bucket || now-bucket.start>=windowMs) {
    if(buckets.size>=10000)for(const [k,v] of buckets){if(now-v.start>=windowMs)buckets.delete(k);}
    if(buckets.size>=10000)return res.status(429).json({message:'Trop de requêtes.'});
    bucket={start:now,count:0};buckets.set(key,bucket);
  }
  if(++bucket.count>max)return res.status(429).json({message:'Trop de requêtes, réessayez plus tard.'});
  next();
}
function publicRateLimit(req,res,next) {
  if(req.method!=='POST' || req.path.startsWith('/api/auth/'))return next();
  return limited(req,res,next,requestBuckets,30,60000);
}
function authRateLimit(req,res,next) {
  if(req.method!=='POST' || !['/login','/register'].includes(req.path))return next();
  return limited(req,res,next,authBuckets,10,15*60000);
}

export function createApp() {
  const app = express();
  if(env.trustProxyHops)app.set('trust proxy',env.trustProxyHops);

  app.use(helmet());
  app.use(restrictCorsOrigins(env.corsOrigins));
  app.use(cors({ origin: env.corsOrigins, credentials: true }));
  app.use(express.json({ limit: '200kb' }));
  app.use(morgan('dev'));
  app.use(publicRateLimit);
  app.use(resolveLang);
  app.use((req,res,next)=>{
    const json=res.json.bind(res);
    if(['POST','PUT','PATCH','DELETE'].includes(req.method)) {
      res.json=(body)=>{
        if(res.statusCode<400) return invalidateCache().then(()=>{
          publishStateUpdate(req.originalUrl.split('?')[0]);
          return json(body);
        });
        return json(body);
      };
      return next();
    }
    const publicPaths=['/api/pages','/api/settings','/api/translations','/api/events','/api/programs','/api/communities','/api/videos','/api/gallery/folders'];
    if(req.method!=='GET'||req.headers.authorization||!publicPaths.includes(req.path)) return next();
    cached(req.originalUrl+':'+req.lang,()=>new Promise(resolve=>{
      res.json=(body)=>{resolve({body,status:res.statusCode});return res;};
      next();
    })).then(({body,status})=>{res.json=json;res.status(status).json(body);}).catch(next);
  });

  app.get('/api/ready', (_req,res)=>{
    const databaseReady=Array.isArray(app.locals.missingCollections) && app.locals.missingCollections.length===0;
    const cacheReady=process.env.REDIS_URL ? redisReady() : process.env.NODE_ENV!=='production';
    const servicesConfigured=process.env.NODE_ENV!=='production' || Boolean(
      process.env.IMAGEKIT_PUBLIC_KEY && process.env.IMAGEKIT_PRIVATE_KEY && process.env.IMAGEKIT_URL_ENDPOINT &&
      smtpConfigured()
    );
    const ready=databaseReady && cacheReady && servicesConfigured;
    res.status(ready?200:503).json({ready});
  });
  app.get('/api/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));
  app.get('/api/langs', (_req, res) =>
    res.json({ langs: ['fr', 'en', 'de', 'zh', 'es', 'it', 'pt'], default: 'fr' })
  );

  app.use('/api/auth', authRateLimit, authRoutes);
  app.use('/api/account', accountRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/content', contentStreamRoutes);
  app.use('/api/newsletter', newsletterRoutes);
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
  app.use('/api/uploads', uploadsRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  // reorder AVANT le CRUD pour éviter tout conflit de route
  app.use('/api/testimonials', testimonialsExtra);
  mountResources(app);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
