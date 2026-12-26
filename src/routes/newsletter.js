import { privateCache } from '../middleware/privateCache.js';
import { Router } from 'express';
import mongoose from 'mongoose';
import { SUPPORTED_LANGS } from '../models/helpers/i18n.js';
import { body, validationResult } from 'express-validator';
import { NewsletterSubscriber as Subscriber } from '../models/NewsletterSubscriber.js';
import { User } from '../models/User.js';
import { auth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPagination } from '../utils/http.js';
import { actionToken, verifyAction, actionUrl, enqueue } from '../services/mail.js';
import { newsletterMessages } from '../services/newsletterMessages.js';
import { inviteSubscriber } from '../services/accountInvitations.js';
const router=Router();
const manage=requireRole('superadmin','admin','support');
function validate(req,res,next){const errors=validationResult(req); if(!errors.isEmpty()) return res.status(400).json({message:'Informations invalides ou consentement requis.'});next();}

// sousription
router.post('/subscribe',[body('email').trim().isEmail().customSanitizer(v=>String(v).toLowerCase()),body('consent').equals('true'),
  body('language').optional().isIn(SUPPORTED_LANGS),body('name').optional().isString().isLength({max:200}),
  body('community').optional().isString().isLength({max:200}),validate],asyncHandler(async(req,res)=>{
  const {email,name='',community='',language='fr'}=req.body;
  const existing=await Subscriber.findOne({email});
  if(existing?.status==='active') return res.json({message:'Si nécessaire, vérifiez votre abonnement.'});
  const s=await Subscriber.findOneAndUpdate({email},{$set:{name,community,language,status:'pending',consentAt:new Date()}},{upsert:true,new:true,runValidators:true});
  const labels=newsletterMessages(language);
  const link=actionUrl('/newsletter',actionToken(s._id,'confirm-subscription'),language);
  await enqueue({to:email,subject:labels.subject,text:labels.confirm+' : '+link});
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
  const [data,total]=await Promise.all([Subscriber.find(filter).select('-notes').sort({createdAt:-1}).skip(skip).limit(limit).lean(),Subscriber.countDocuments(filter)]);
  res.json({data,pagination:{page,limit,total,pages:Math.ceil(total/limit)||1}});
}));
router.get('/:id',auth,manage,privateCache,asyncHandler(async(req,res)=>{
  const subscriber=await Subscriber.findById(req.params.id).select('-notes').lean();
  if(!subscriber)return res.status(404).json({message:'Abonné introuvable.'});
  const account=subscriber.user?await User.findById(subscriber.user).select('invitationPending isActive').lean():null;
  res.json({...subscriber,accountInvitationPending:!!account?.invitationPending,accountActive:account?.isActive ?? null});
}));
router.post('/:id/account',auth,requireRole('admin'),asyncHandler(async(req,res)=>{
  if(!mongoose.isValidObjectId(req.params.id))return res.status(400).json({message:'Identifiant invalide.'});
  const subscriber=await Subscriber.findById(req.params.id);
  if(!subscriber)return res.status(404).json({message:'Abonné introuvable.'});
  if(subscriber.status!=='active')return res.status(409).json({message:'Un abonnement confirmé est requis.'});
  const result=await inviteSubscriber(subscriber);
  res.status(result.created?201:200).json(result);
}));
router.patch('/:id',auth,manage,asyncHandler(async(req,res)=>{
  const patch={};
  for(const key of ['name','community']){
    if(key in req.body){
      if(typeof req.body[key]!=='string' || req.body[key].length>200)return res.status(400).json({message:'Information invalide.'});
      patch[key]=req.body[key].trim();
    }
  }
  if('language' in req.body){
    if(!SUPPORTED_LANGS.includes(req.body.language))return res.status(400).json({message:'Langue invalide.'});
    patch.language=req.body.language;
  }
  if('status' in req.body){
    if(req.body.status!=='unsubscribed')return res.status(400).json({message:'Une nouvelle confirmation est requise.'});
    patch.status='unsubscribed';
  }
  const subscriber=await Subscriber.findByIdAndUpdate(req.params.id,patch,{returnDocument:'after',runValidators:true}).select('-notes').lean();
  if(!subscriber)return res.status(404).json({message:'Abonné introuvable.'});
  res.json(subscriber);
}));
router.post('/:id/notes',auth,manage,asyncHandler(async(req,res)=>{
  const text=typeof req.body.text==='string'?req.body.text.trim():'';
  if(!text || text.length>2000)return res.status(400).json({message:'Note invalide.'});
  const subscriber=await Subscriber.findByIdAndUpdate(req.params.id,{$push:{notes:{text,author:req.user._id}}},
    {returnDocument:'after'}).select('_id').lean();
  if(!subscriber)return res.status(404).json({message:'Abonné introuvable.'});
  res.json({ok:true});
}));
router.get('/:id/notes',auth,manage,privateCache,asyncHandler(async(req,res)=>{
  if(!mongoose.isValidObjectId(req.params.id))return res.status(400).json({message:'Identifiant invalide.'});
  const {page,limit,skip}=getPagination(req);
  const [result]=await Subscriber.aggregate([
    {$match:{_id:new mongoose.Types.ObjectId(req.params.id)}},
    {$project:{notes:{$slice:[{$reverseArray:{$ifNull:['$notes',[]]}},skip,limit]},
      total:{$size:{$ifNull:['$notes',[]]}}}}
  ]);
  if(!result)return res.status(404).json({message:'Abonné introuvable.'});
  res.json({data:result.notes,pagination:{page,limit,total:result.total,pages:Math.ceil(result.total/limit)||1}});
}));
router.post('/broadcast',auth,manage,asyncHandler(async(req,res)=>{
  const {subject,text,subscriberIds}=req.body;
  if(typeof subject!=='string'||!subject.trim()||subject.length>200||typeof text!=='string'||!text.trim()||text.length>20000) return res.status(400).json({message:'Objet et message valides requis.'});
  const filter={status:'active'};if(Array.isArray(subscriberIds)&&subscriberIds.length) filter._id={$in:subscriberIds};
  const subscribers=await Subscriber.find(filter).select('email language');const batch=new Date().toISOString();
  for(const s of subscribers) await enqueue({key:'broadcast:'+batch+':'+s._id,to:s.email,subject,text:text+'\n'+newsletterMessages(s.language).unsubscribe+' : '+actionUrl('/newsletter',actionToken(s._id,'unsubscribe'),s.language),kind:'newsletter',subscriber:s._id});
  res.status(202).json({queued:subscribers.length});
}));
export default router;

