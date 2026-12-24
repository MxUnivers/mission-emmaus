import { Router } from 'express';
import { makeCrud } from '../utils/crud.js';
import { Event } from '../models/Event.js';
import { Program } from '../models/Program.js';
import { Community } from '../models/Community.js';
import { Video } from '../models/Video.js';
import { Testimonial } from '../models/Testimonial.js';

// Champs traduisibles par ressource (string -> { fr } normalisé automatiquement)
export const eventsRouter = makeCrud({
  model: Event,
  notificationType: 'event',
  translatable: ['title', 'description', 'program', 'location'],
  defaultSort: { date: 1 }, // le plus proche d'abord (priorité d'affichage)
  searchFields: ['title.fr', 'description.fr', 'location.fr'],
  publishedField: 'isPublished',
  dateField: 'date', // ?upcoming=true / ?past=true
  softDeleteField: 'isDeleted',
});

export const programsRouter = makeCrud({
  model: Program,
  translatable: ['title', 'description', 'location', 'day'],
  defaultSort: { order: 1 },
  searchFields: ['title.fr', 'category'],
  publishedField: 'isPublished',
  softDeleteField: 'isDeleted',
});

export const communitiesRouter = makeCrud({
  model: Community,
  translatable: ['name', 'description', 'day'],
  defaultSort: { order: 1 },
  searchFields: ['name.fr', 'leader'],
  publishedField: 'isPublished',
  softDeleteField: 'isDeleted',
});

export const videosRouter = makeCrud({
  model: Video,
  notificationType: 'video',
  translatable: ['title', 'description'],
  defaultSort: { date: -1 }, // le plus récent d'abord (priorité d'affichage)
  searchFields: ['title.fr', 'category'],
  publishedField: 'isPublished',
  dateField: 'date',
  softDeleteField: 'isDeleted',
});

export const testimonialsRouter = makeCrud({
  model: Testimonial,
  translatable: ['role', 'content'],
  defaultSort: { sortOrder: 1 },
  searchFields: ['name'],
  publishedField: 'isActive',
  softDeleteField: 'isDeleted',
});

export function mountResources(app) {
  app.use('/api/events', eventsRouter);
  app.use('/api/programs', programsRouter);
  app.use('/api/communities', communitiesRouter);
  app.use('/api/videos', videosRouter);
  app.use('/api/testimonials', testimonialsRouter);
}

export const _router = Router();
