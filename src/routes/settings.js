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
    if (!doc) doc = await SiteSettings.create({});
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
    if (!doc) {
      doc = await SiteSettings.create(body);
    } else {
      // Fusion profonde simple pour les sous-objets (colors, social, pastor...)
      for (const [k, v] of Object.entries(body)) {
        if (v && typeof v === 'object' && !Array.isArray(v) && doc.schema.path(k) && doc.get(k)) {
          doc.set(k, { ...doc.get(k).toObject?.(), ...v });
        } else {
          doc.set(k, v);
        }
      }
      await doc.save();
    }
    sendLocalized(res, doc, req);
  })
);

export default router;
