import { Router } from 'express';
import { SiteSettings } from '../models/SiteSettings.js';
import { auth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { sendLocalized, normalizeBody } from '../utils/http.js';
import { SOCIAL_FIELDS, normalizeSocialUrl, isValidUrl, isValidPhone } from '../utils/media.js';
import { PageContent } from '../models/PageContent.js';
import { SUPPORTED_LANGS } from '../models/helpers/i18n.js';
import { pastorNameReplacer, replaceLocalizedName, pastorPageChanges } from '../services/pastorProfile.js';
import { announce } from '../services/live.js';

const router = Router();

const TRANS = ['tagline', 'footerText', 'slogan'];
const CONTACT_LISTS=[['phones','phone'],['whatsappNumbers','whatsapp'],['addresses','address']];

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
    if(!Array.isArray(doc.homeMediaOrder) || doc.homeMediaOrder.length!==3 ||
      !['gallery','videos','events'].every(key=>doc.homeMediaOrder.includes(key)))
      doc.homeMediaOrder=['gallery','videos','events'];
    // Les anciennes fiches peuvent encore contenir uniquement le champ simple.
    for(const [list,legacy] of CONTACT_LISTS){
      const values=Array.isArray(doc[list])?doc[list].filter(v=>typeof v==='string' && v.trim()):[];
      doc[list]=values.length?values:(doc[legacy]?[doc[legacy]]:[]);
    }
    // L'adresse e-mail est réservée au traitement interne et ne doit jamais être publiée.
    if (req.lang !== 'raw') delete doc.email;
    sendLocalized(res, doc, req);
}

// Le nom est partagé par l’accueil et la page À propos. Les mentions peuvent être mises à jour à la demande.
router.patch('/pastor',auth,requireRole('admin','editor'),asyncHandler(async(req,res)=>{
  const {name,title,message,photo,expectedUpdatedAt,replaceMentions}=req.body;
  const invalidTranslation=(value,max)=>value!==undefined && (!value || typeof value!=='object' || Array.isArray(value) ||
    Object.entries(value).some(([lang,text])=>!SUPPORTED_LANGS.includes(lang) || typeof text!=='string' || text.length>max));
  if(typeof name!=='string' || !name.trim() || name.trim().length>160 ||
    invalidTranslation(title,200) || invalidTranslation(message,5000) ||
    (photo!==undefined && (typeof photo!=='string' || (photo && !/^https?:\/\//i.test(photo)))) ||
    (replaceMentions!==undefined && typeof replaceMentions!=='boolean'))
    return res.status(400).json({message:'Informations du pasteur invalides.'});
  let doc=await SiteSettings.findOne();
  if(doc?.updatedAt && (typeof expectedUpdatedAt!=='string' || Date.parse(expectedUpdatedAt)!==doc.updatedAt.getTime()))
    return res.status(409).json({message:'Les paramètres ont changé. Rechargez le profil avant d’enregistrer.'});
  if(doc?.updatedAt)doc.$where={updatedAt:doc.updatedAt};
  if(!doc)doc=new SiteSettings();
  const replace=pastorNameReplacer(doc.pastor?.name,name);
  const pages=replaceMentions?await PageContent.find({key:{$in:['home.pastor','about.pastor']}}).lean():[];
  doc.pastor.name=name.trim();
  if(title!==undefined)doc.pastor.title={...doc.pastor.title?.toObject?.(),...title};
  if(message!==undefined)doc.pastor.message={...doc.pastor.message?.toObject?.(),...message};
  if(photo!==undefined)doc.pastor.photo=photo;
  if(replaceMentions){
    doc.pastor.title=replaceLocalizedName(doc.pastor.title?.toObject?.() || doc.pastor.title,replace);
    doc.pastor.message=replaceLocalizedName(doc.pastor.message?.toObject?.() || doc.pastor.message,replace);
  }
  try{await doc.save();}catch(error){
    if(error.name==='DocumentNotFoundError')return res.status(409).json({message:'Les paramètres ont changé. Rechargez le profil avant d’enregistrer.'});
    throw error;
  }
  const mentions={updated:0,skipped:0};
  for(const page of pages){
    const changes=pastorPageChanges(page,replace);
    if(!Object.keys(changes).length)continue;
    try{
      const result=await PageContent.updateOne({_id:page._id,updatedAt:page.updatedAt || {$exists:false}},{$set:changes},{runValidators:true});
      if(result.matchedCount)mentions.updated++;else mentions.skipped++;
    }catch{mentions.skipped++;}
  }
  if(mentions.updated){announce('state','pages');announce('content','pages');}
  sendLocalized(res,{settings:doc.toObject(),mentions},req);
}));

// PUT /api/settings — admin/éditeur (singleton : crée si absent)
// Les liens sociaux sont normalisés (https:// auto) et validés ; vide = masqué côté public.
router.put(
  '/',
  auth,
  requireRole('admin', 'editor'),
  asyncHandler(async (req, res) => {
    const body = normalizeBody(req.body, TRANS);
    if('homeMediaOrder' in body && (!Array.isArray(body.homeMediaOrder) || body.homeMediaOrder.length!==3 ||
      !['gallery','videos','events'].every(key=>body.homeMediaOrder.includes(key))))
      return res.status(400).json({message:'Ordre des médias invalide.'});
    let doc = await SiteSettings.findOne();
    const expected=req.body.expectedUpdatedAt;
    if(expected!==undefined){
      if(typeof expected!=='string' || !Number.isFinite(Date.parse(expected)))
        return res.status(400).json({message:'Version des paramètres invalide.'});
      if(!doc?.updatedAt || doc.updatedAt.getTime()!==Date.parse(expected))
        return res.status(409).json({message:'Les paramètres ont changé. Rechargez-les avant d’enregistrer.'});
      doc.$where={updatedAt:doc.updatedAt};
    }
    if (!doc) doc = new SiteSettings();
    for(const [list,legacy] of CONTACT_LISTS){
      if(list in body){
        if(!Array.isArray(body[list]) || body[list].some(v=>typeof v!=='string'))
          return res.status(400).json({message:'Liste de coordonnées invalide.'});
        body[list]=[...new Set(body[list].map(v=>v.trim()).filter(Boolean))];
        body[legacy]=body[list][0] || '';
      }else if(typeof body[legacy]==='string'){
        const current=Array.isArray(doc[list])?doc[list].filter(v=>v?.trim()):[];
        if(!current.length && doc[legacy])current.push(doc[legacy]);
        body[list]=[...new Set([body[legacy].trim(),...current.slice(1)].filter(Boolean))];
        body[legacy]=body[list][0] || '';
      }
    }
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
    const allowed = new Set(['siteName','tagline','logo','logoAlt','newsletterImage','colors','phone','phones',
      'email','addresses','whatsappNumbers','whatsapp','address','social','serviceTimes','footerText',
      'copyright','slogan','pastor','vision','mission','homeMediaOrder']);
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
    try{await doc.save();}catch(error){
      if(error.name==='DocumentNotFoundError')
        return res.status(409).json({message:'Les paramètres ont changé. Rechargez-les avant d’enregistrer.'});
      throw error;
    }
    sendLocalized(res, doc, req);
  })
);

export default router;
