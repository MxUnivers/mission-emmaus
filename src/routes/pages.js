import { Router } from 'express';
import { PageContent } from '../models/PageContent.js';
import { auth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPagination, paginated, sendLocalized, normalizeBody } from '../utils/http.js';

const router = Router();
const TRANS = ['title', 'subtitle', 'content', 'content2', 'content3', 'ctaLabel', 'ctaLabel2'];

// GET /api/pages?page=about — PUBLIC, ?lang=fr résout les traductions
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = getPagination(req);
    const filter = {};
    if (req.query.pageSlug) filter.page = req.query.pageSlug;
    if (req.query.page) filter.page = req.query.page; // alias
    if (req.query.key) filter.key = req.query.key;
    if (req.query.section) filter.section = req.query.section;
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
  asyncHandler(async (req, res) => {
    const doc = await PageContent.findOne({ key: req.params.key }).lean();
    if (!doc) return res.status(404).json({ message: 'Bloc introuvable' });
    sendLocalized(res, doc, req);
  })
);

function norm(body) {
  const out = normalizeBody(body, TRANS);
  if (Array.isArray(out.items)) {
    out.items = out.items.map((it) => normalizeBody(it, ['title', 'text']));
  }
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
    const doc = await PageContent.findOneAndUpdate({ key: req.params.key }, norm(req.body), {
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
