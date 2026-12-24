import { Router } from 'express';
import { SiteSettings } from '../models/SiteSettings.js';
import { auth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { sendLocalized, normalizeBody } from '../utils/http.js';
import { SOCIAL_FIELDS, normalizeSocialUrl, isValidUrl, isValidPhone } from '../utils/media.js';

const router = Router();

const TRANS = ['tagline', 'footerText', 'slogan'];

// GET /api/settings — PUBLIC (le site lit logo, couleurs, contact, réseaux sociaux, pasteur, vision...)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    if(req.lang==='raw') { return auth(req,res,()=>requireRole('admin','editor')(req,res,()=>readSettings(req,res))); }
    return readSettings(req,res);
  })
);
async function readSettings(req,res) {
    let doc = await SiteSettings.findOne().lean();
    // Une lecture publique ne crée pas de document et ne révèle jamais l’adresse interne.
    if (!doc) doc = new SiteSettings().toObject();
    // L'adresse e-mail est réservée au traitement interne et ne doit jamais être publiée.
    if (req.lang !== 'raw') delete doc.email;
    sendLocalized(res, doc, req);
}

// PUT /api/settings — admin/éditeur (singleton : crée si absent)
// Les liens sociaux sont normalisés (https:// auto) et validés ; vide = masqué côté public.
router.put(
  '/',
  auth,
  requireRole('admin', 'editor'),
  asyncHandler(async (req, res) => {
    const body = normalizeBody(req.body, TRANS);
    if (body.social && typeof body.social === 'object') {
      for (const f of SOCIAL_FIELDS) {
        if (f in body.social) {
          body.social[f] = normalizeSocialUrl(body.social[f]);
          if (body.social[f] && !isValidUrl(body.social[f])) {
            return res.status(400).json({ message: `Lien ${f} invalide : ${req.body.social[f]}` });
          }
        }
      }
    }
    if ('whatsapp' in body && !isValidPhone(body.whatsapp)) {
      return res.status(400).json({ message: 'Numéro WhatsApp invalide' });
    }
    if(Array.isArray(body.whatsappNumbers) && body.whatsappNumbers.some(n=>!isValidPhone(n))) return res.status(400).json({message:'Numéro WhatsApp invalide.'});
    if (Array.isArray(body.phones) && body.phones.some((phone) => !isValidPhone(phone))) {
      return res.status(400).json({ message: 'Un numéro de téléphone est invalide' });
    }
    let doc = await SiteSettings.findOne();
    if (!doc) doc = new SiteSettings();
    const allowed = new Set(['siteName','tagline','logo','logoAlt','newsletterImage','colors','phone','phones',
      'email','addresses','whatsappNumbers','whatsapp','address','social','serviceTimes','footerText',
      'copyright','slogan','pastor','vision','mission']);
    function setFields(value, prefix) {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        for (const [key, child] of Object.entries(value)) {
          if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(key)) continue;
          const path = prefix + '.' + key;
          if (doc.schema.pathType(path) !== 'adhocOrUndefined') setFields(child, path);
        }
      } else {
        doc.set(prefix, value);
      }
    }
    for (const [key, value] of Object.entries(body)) if (allowed.has(key)) setFields(value, key);
    await doc.save();
    sendLocalized(res, doc, req);
  })
);

export default router;
