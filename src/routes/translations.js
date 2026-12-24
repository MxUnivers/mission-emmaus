import { Router } from 'express';
import { Translation } from '../models/Translation.js';
import { SUPPORTED_LANGS } from '../models/helpers/i18n.js';
import { auth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPagination } from '../utils/http.js';
import { privateCache } from '../middleware/privateCache.js';

const router = Router();
const unsafeParts=new Set(['__proto__','prototype','constructor']);
const validPath=(value,namespace=false)=>typeof value==='string' && value.length<=200 &&
  (namespace?/^[a-zA-Z][a-zA-Z0-9_-]*$/:/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/).test(value) &&
  !value.split('.').some(part=>unsafeParts.has(part));
const escapeSearch=value=>value.slice(0,100).replace(/[\\^$.*+?()[\]{}|]/g,'\\$&');
function translationInput(body) {
  const {namespace,key,values,description=''}=body || {};
  if(!validPath(namespace,true) || !validPath(key) || !values || typeof values!=='object' ||
    Array.isArray(values) || typeof description!=='string' || description.length>500 ||
    !Object.keys(values).length || Object.entries(values).some(([lang,value])=>
      !SUPPORTED_LANGS.includes(lang) || typeof value!=='string' || value.length>10000)) return null;
  return {namespace,key,values,description};
}

function nest(translations, lang) {
  // Reconstruit { nav: { home: 'Accueil' }, hero: {...}, 'about.valuesList.love.title' -> imbriqué }
  const out = {};
  for (const tr of translations) {
    if(!validPath(tr.namespace,true) || !validPath(tr.key))continue;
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
  (req,res,next)=>{
    if(req.lang==='raw' || req.query.flat==='true')return auth(req,res,()=>requireRole('admin','editor')(req,res,next));
    next();
  },
  privateCache,
  asyncHandler(async (req, res) => {
    const filter = {};
    if (typeof req.query.namespace==='string' && req.query.namespace) filter.namespace = req.query.namespace;
    if (typeof req.query.search==='string' && req.query.search) {
      const search=escapeSearch(req.query.search);
      filter.$or = [
        { key: { $regex: search, $options: 'i' } },
        { namespace: { $regex: search, $options: 'i' } },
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
    const input=translationInput(req.body);
    if(!input)return res.status(400).json({message:'Clé ou traductions invalides.'});
    const {namespace,key}=input;
    const doc = await Translation.findOneAndUpdate(
      { namespace, key },
      input,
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
    const input=translationInput(req.body);
    if(!input)return res.status(400).json({message:'Clé ou traductions invalides.'});
    const doc = await Translation.findByIdAndUpdate(req.params.id, input, {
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
