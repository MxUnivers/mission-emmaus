import { announce } from '../services/live.js';
import { privateCache } from '../middleware/privateCache.js';
import { dispatchPending } from '../services/mail.js';
import { Router } from 'express';
import { auth, requireRole, optionalAuth, isManagementRole, requireRawAccess } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPagination, paginated, sendLocalized, normalizeBody } from '../utils/http.js';

/**
 * Fabrique CRUD standard avec i18n.
 * - Lecture publique (GET), écriture réservée admin/éditeur.
 * - ?lang=fr résout les objets { fr, en... } en strings ; ?lang=raw pour l'admin.
 */
export function makeCrud({
  model,
  translatable = [],
  defaultSort = { createdAt: -1 },
  searchFields = [],
  publishedField = null, // ex 'isPublished' / 'isActive' : ?published=true filtre côté public
  populate = null,
  dateField = null, // ex 'date' : active ?upcoming=true / ?past=true (priorité d'affichage)
  softDeleteField = null,
  notificationType = null,
  normalizeOrder = false,
}) {
  const r = Router();

  r.get(
    '/',
    optionalAuth,
    requireRawAccess,
    privateCache,
    asyncHandler(async (req, res) => {
      const { page, limit, skip } = getPagination(req);
      const filter = {};
      if(publishedField && !isManagementRole(req.user?.role)) filter[publishedField]=true;
      if (softDeleteField) {
        // Les contenus archivés ne sont jamais exposés à une lecture publique.
        // Un écran admin peut demander includeDeleted après authentification.
        const wantsDeleted = req.query.includeDeleted === 'true' && isManagementRole(req.user?.role);
        filter[softDeleteField] = wantsDeleted ? { $in: [true, false] } : false;
      }
      if (publishedField && isManagementRole(req.user?.role) && req.query.published !== undefined) {
        filter[publishedField] = req.query.published === 'true';
      } else if (publishedField && !req.user) {
        // Lecture publique : par défaut on peut tout renvoyer, le front filtre.
        // Décommentez pour ne renvoyer que les publiés en public :
        // filter[publishedField] = true;
      }
      if (req.query.search && searchFields.length) {
        const s = String(req.query.search);
        filter.$or = searchFields.map((f) => ({ [f]: { $regex: s, $options: 'i' } }));
      }
      for(const k of ['category','status']) if(typeof req.query[k]==='string') filter[k]=req.query[k];
      // Priorité d'affichage par date : ?upcoming=true (date >= aujourd'hui) / ?past=true
      if (dateField && (req.query.upcoming === 'true' || req.query.past === 'true')) {
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        filter[dateField] = req.query.upcoming === 'true' ? { $gte: startOfToday } : { $lt: startOfToday };
      }
      let sort = defaultSort;
      if (req.query.sort) {
        sort = {};
        for (const f of String(req.query.sort).split(',')) {
          if (!f) continue;
          sort[f.startsWith('-') ? f.slice(1) : f] = f.startsWith('-') ? -1 : 1;
        }
        for (const [field,direction] of Object.entries(defaultSort)) {
          if (!(field in sort)) sort[field]=direction;
        }
      }
      let itemsQuery;
      if(normalizeOrder && 'order' in sort && !populate) {
        const hidden=Object.fromEntries(Object.entries(model.schema.paths)
          .filter(([,path])=>path.options?.select===false).map(([key])=>[key,0]));
        const pipeline=[{$match:filter},{$addFields:{order:{$ifNull:['$order',100]}}},{$sort:sort},{$skip:skip},{$limit:limit}];
        if(Object.keys(hidden).length)pipeline.push({$project:hidden});
        itemsQuery=model.aggregate(pipeline);
      } else {
        let q = model.find(filter).sort(sort).skip(skip).limit(limit);
        if (populate) q = q.populate(populate);
        itemsQuery=q.lean();
      }
      const [items, total] = await Promise.all([itemsQuery, model.countDocuments(filter)]);
      paginated(res, { items, total, page, limit }, req);
    })
  );

  r.get(
    '/:id',
    optionalAuth,
    requireRawAccess,
    privateCache,
    asyncHandler(async (req, res) => {
      let q = model.findById(req.params.id);
      if (populate) q = q.populate(populate);
      const doc = await q.lean();
      if (!doc || (!isManagementRole(req.user?.role) && (doc.isDeleted || (publishedField && !doc[publishedField])))) return res.status(404).json({ message: 'Introuvable' });
      sendLocalized(res, doc, req);
    })
  );

  r.post(
    '/',
    auth,
    requireRole('admin', 'editor'),
    asyncHandler(async (req, res) => {
      const body=normalizeBody(req.body, translatable);
      if(notificationType) {body.notificationPending=body.isPublished!==false;body.publishedAt=body.isPublished!==false?new Date():null;}
      const doc = await model.create(body);
      if(notificationType && doc.isPublished) {announce(notificationType,doc._id);await dispatchPending().catch(e=>console.error(e.message));}
      sendLocalized(res, doc, req, 201);
    })
  );

  const update = asyncHandler(async (req, res) => {
    const previous = notificationType ? await model.findById(req.params.id).lean() : null;
    const body=normalizeBody(req.body, translatable);
    if(notificationType && previous && !previous.isPublished && body.isPublished===true) {body.notificationPending=true;body.publishedAt=new Date();}
    const doc = await model.findByIdAndUpdate(req.params.id, body, {
      new: true,
      runValidators: true,
    });
    if (!doc) return res.status(404).json({ message: 'Introuvable' });
    if(notificationType && previous && !previous.isPublished && doc.isPublished) {announce(notificationType,doc._id);await dispatchPending().catch(e=>console.error(e.message));}
    sendLocalized(res, doc, req);
  });
  r.put('/:id', auth, requireRole('admin', 'editor'), update);
  r.patch('/:id', auth, requireRole('admin', 'editor'), update);

  r.delete(
    '/:id',
    auth,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const doc = softDeleteField
        ? await model.findByIdAndUpdate(req.params.id, { [softDeleteField]: true, deletedAt: new Date() }, { new: true })
        : await model.findByIdAndDelete(req.params.id);
      if (!doc) return res.status(404).json({ message: 'Introuvable' });
      res.json({ message: softDeleteField ? 'Archivé' : 'Supprimé' });
    })
  );

  if (softDeleteField) {
    r.post(
      '/:id/restore',
      auth,
      requireRole('superadmin', 'admin'),
      asyncHandler(async (req, res) => {
        const doc = await model.findByIdAndUpdate(
          req.params.id,
          { [softDeleteField]: false, deletedAt: null },
          { new: true, runValidators: true }
        );
        if (!doc) return res.status(404).json({ message: 'Introuvable' });
        sendLocalized(res, doc, req);
      })
    );
  }

  return r;
}
