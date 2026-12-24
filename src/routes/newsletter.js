import { privateCache } from '../middleware/privateCache.js';
import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { NewsletterSubscriber as Subscriber } from '../models/NewsletterSubscriber.js';
import { User } from '../models/User.js';
import { auth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPagination } from '../utils/http.js';
import { actionToken, verifyAction, actionUrl, enqueue } from '../services/mail.js';
const router=Router();
const manage=requireRole('superadmin','admin','support');
function validate(req,res,next){const errors=validationResult(req); if(!errors.isEmpty()) return res.status(400).json({message:'Informations invalides ou consentement requis.'});next();}

// sousription
router.post('/subscribe',[body('email').trim().isEmail().customSanitizer(v=>String(v).toLowerCase()),body('consent').equals('true'),validate],asyncHandler(async(req,res)=>{
  const {email,name='',community='',language='fr'}=req.body;
  const existing=await Subscriber.findOne({email});
  if(existing?.status==='active') return res.json({message:'Si nécessaire, vérifiez votre abonnement.'});
  const s=await Subscriber.findOneAndUpdate({email},{$set:{name,community,language,status:'pending',consentAt:new Date()}},{upsert:true,new:true,runValidators:true});
  const link=actionUrl('/newsletter',actionToken(s._id,'confirm-subscription'));
  await enqueue({to:email,subject:'Confirmez votre abonnement à Emmaüs',text:'Confirmez votre abonnement : '+link});
  res.status(202).json({message:'Un lien de confirmation sera envoyé par e-mail.'});
}));


// confirmation
router.post('/confirm',asyncHandler(async(req,res)=>{
  let p;try{p=verifyAction(req.body.token,'confirm-subscription');}catch{return res.status(400).json({message:'Lien invalide ou expiré.'});}
  const s=await Subscriber.findOneAndUpdate({_id:p.sub,status:'pending'},{$set:{status:'active',confirmedAt:new Date()}},{new:true});
  if(!s) return res.status(400).json({message:'Abonnement introuvable ou déjà traité.'});
  await Subscriber.updateOne({_id:s._id},{$set:{user:(await User.findOne({email:s.email}).select('_id'))?._id || null}});
  res.json({message:'Abonnement confirmé.'});
}));

// se sesabonner
router.post('/unsubscribe',asyncHandler(async(req,res)=>{
  let p;try{p=verifyAction(req.body.token,'unsubscribe');}catch{return res.status(400).json({message:'Lien invalide ou expiré.'});}
  await Subscriber.updateOne({_id:p.sub},{$set:{status:'unsubscribed'}});
  res.json({message:'Vous êtes désabonné.'});
}));



router.get('/',auth,manage,privateCache,asyncHandler(async(req,res)=>{
  const {page,limit,skip}=getPagination(req);const filter={};
  if(['active','pending','unsubscribed'].includes(req.query.status)) filter.status=req.query.status;
  const [data,total]=await Promise.all([Subscriber.find(filter).sort({createdAt:-1}).skip(skip).limit(limit).lean(),Subscriber.countDocuments(filter)]);
  res.json({data,pagination:{page,limit,total,pages:Math.ceil(total/limit)||1}});
}));
router.post('/broadcast',auth,manage,asyncHandler(async(req,res)=>{
  const {subject,text,subscriberIds}=req.body;
  if(typeof subject!=='string'||!subject.trim()||subject.length>200||typeof text!=='string'||!text.trim()||text.length>20000) return res.status(400).json({message:'Objet et message valides requis.'});
  const filter={status:'active'};if(Array.isArray(subscriberIds)&&subscriberIds.length) filter._id={$in:subscriberIds};
  const subscribers=await Subscriber.find(filter);const batch=new Date().toISOString();
  for(const s of subscribers) await enqueue({key:'broadcast:'+batch+':'+s._id,to:s.email,subject,text:text+'\nSe désabonner : '+actionUrl('/newsletter',actionToken(s._id,'unsubscribe')),kind:'newsletter',subscriber:s._id});
  res.status(202).json({queued:subscribers.length});
}));
export default router;

