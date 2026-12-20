import { Router } from 'express';
import { Translation } from '../models/Translation.js';
import { SUPPORTED_LANGS } from '../models/helpers/i18n.js';
import { auth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPagination } from '../utils/http.js';

const router = Router();

function nest(translations, lang) {
  // Reconstruit { nav: { home: 'Accueil' }, hero: {...}, 'about.valuesList.love.title' -> imbriqué }
  const out = {};
  for (const tr of translations) {
    const value = lang === 'raw' ? tr.values : (tr.values?.[lang] || tr.values?.fr || tr.values?.en || '');
    const parts = [tr.namespace, ...tr.key.split('.')];
    let cur = out;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (i === parts.length - 1) cur[p] = value;
      else {
        cur[p] = cur[p] || {};
        if (typeof cur[p] !== 'object') cur[p] = {};
        cur = cur[p];
      }
    }
  }
  return out;
}

// GET /api/translations?lang=fr — PUBLIC, format objet comme l'ancien translations.js
// GET /api/translations?lang=raw&namespace=nav — brut pour l'admin
// GET /api/translations?flat=true — liste plate [{ namespace, key, values }]
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.namespace) filter.namespace = req.query.namespace;
    if (req.query.search) {
      filter.$or = [
        { key: { $regex: req.query.search, $options: 'i' } },
        { namespace: { $regex: req.query.search, $options: 'i' } },
      ];
    }
    if (req.query.flat === 'true') {
      const { page, limit, skip } = getPagination(req, { page: 1, limit: 200 });
      const [items, total] = await Promise.all([
        Translation.find(filter).sort({ namespace: 1, key: 1 }).skip(skip).limit(limit).lean(),
        Translation.countDocuments(filter),
      ]);
      return res.json({ data: items, pagination: { total, page, limit, pages: Math.ceil(total / limit) || 1 } });
    }
    const items = await Translation.find(filter).sort({ namespace: 1, key: 1 }).lean();
    res.json(nest(items, req.lang === 'raw' ? 'raw' : req.lang));
  })
);

// GET /api/translations/langs — langues supportées
router.get('/langs', (_req, res) => {
  res.json({ langs: SUPPORTED_LANGS, default: 'fr' });
});

// POST /api/translations — admin/éditeur (upsert par namespace+key)
router.post(
  '/',
  auth,
  requireRole('admin', 'editor'),
  asyncHandler(async (req, res) => {
    const { namespace, key, values, description = '' } = req.body;
    if (!namespace || !key || !values) {
      return res.status(400).json({ message: 'namespace, key et values requis' });
    }
    const doc = await Translation.findOneAndUpdate(
      { namespace, key },
      { namespace, key, values, description },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    res.status(201).json(doc);
  })
);

// PUT /api/translations/:id
router.put(
  '/:id',
  auth,
  requireRole('admin', 'editor'),
  asyncHandler(async (req, res) => {
    const doc = await Translation.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!doc) return res.status(404).json({ message: 'Introuvable' });
    res.json(doc);
  })
);

router.delete(
  '/:id',
  auth,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const doc = await Translation.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Introuvable' });
    res.json({ message: 'Supprimé' });
  })
);

export default router;
