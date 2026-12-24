import { privateCache } from '../middleware/privateCache.js';
import { Router } from 'express';
import { PageContent } from '../models/PageContent.js';
import { auth, requireRole, optionalAuth, isManagementRole, requireRawAccess } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPagination, paginated, sendLocalized, normalizeBody } from '../utils/http.js';

const router = Router();
const TRANS = ['title', 'subtitle', 'content', 'content2', 'content3', 'ctaLabel', 'ctaLabel2'];

// GET /api/pages?page=1&pageSlug=about — pagination et filtre de page
router.get(
  '/',
  optionalAuth,
  privateCache,
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = getPagination(req);
    if(req.lang==='raw' && !isManagementRole(req.user?.role)) return res.status(403).json({message:'Accès refusé.'});
    const filter = {};
    if(!isManagementRole(req.user?.role)) filter.isPublished=true;
    if (typeof req.query.pageSlug === 'string' && req.query.pageSlug) filter.page = req.query.pageSlug;
    // Compatibilité avec les anciens appels ?page=about. Les nombres désignent la pagination.
    if (!req.query.pageSlug && typeof req.query.page === 'string' && !/^\d+$/.test(req.query.page)) filter.page = req.query.page;
    if (typeof req.query.key === 'string' && req.query.key) filter.key = req.query.key;
    if (typeof req.query.section === 'string' && req.query.section) filter.section = req.query.section;
    if (req.query.published === 'true') filter.isPublished = true;
    const [items, total] = await Promise.all([
      PageContent.find(filter).sort({ order: 1, createdAt: 1 }).skip(skip).limit(limit).lean(),
      PageContent.countDocuments(filter),
    ]);
    paginated(res, { items, total, page, limit }, req);
  })
);

// GET /api/pages/:key — ex /api/pages/about.history?lang=en
router.get(
  '/:key',
  optionalAuth,
  requireRawAccess,
  privateCache,
  asyncHandler(async (req, res) => {
    const doc = await PageContent.findOne({ key: req.params.key }).lean();
    if (!doc || (!doc.isPublished && !isManagementRole(req.user?.role))) return res.status(404).json({ message: 'Bloc introuvable' });
    sendLocalized(res, doc, req);
  })
);

function norm(body) {
  const out = normalizeBody(body, TRANS);
  if (Array.isArray(out.items)) {
    out.items = out.items.map((it) => normalizeBody(it, ['title', 'text']));
  }
  if(Array.isArray(out.attachments)) out.attachments=out.attachments.map(it=>normalizeBody(it,['label']));
  return out;
}

router.post(
  '/',
  auth,
  requireRole('admin', 'editor'),
  asyncHandler(async (req, res) => {
    const doc = await PageContent.create(norm(req.body));
    sendLocalized(res, doc, req, 201);
  })
);

// PUT /api/pages/:key — upsert : crée le bloc s'il n'existe pas (pratique pour l'admin)
router.put(
  '/:key',
  auth,
  requireRole('admin', 'editor'),
  asyncHandler(async (req, res) => {
    const body = norm(req.body);
    delete body._id;
    delete body.__v;
    body.key = req.params.key;
    const doc = await PageContent.findOneAndUpdate({ key: req.params.key }, body, {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    });
    sendLocalized(res, doc, req);
  })
);

router.delete(
  '/:key',
  auth,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const doc = await PageContent.findOneAndDelete({ key: req.params.key });
    if (!doc) return res.status(404).json({ message: 'Introuvable' });
    res.json({ message: 'Supprimé' });
  })
);

export default router;
