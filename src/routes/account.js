import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { User } from '../models/User.js';
import { NewsletterSubscriber } from '../models/NewsletterSubscriber.js';
import { auth, signToken } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { actionToken, verifyAction, actionUrl, enqueue } from '../services/mail.js';
import { announce } from '../services/live.js';
const router=Router();
router.patch('/me',auth,asyncHandler(async(req,res)=>{
  const u=await User.findById(req.user._id);
  for(const k of ['name','firstName','lastName','phone','country','dialCode']) if(typeof req.body[k]==='string') u[k]=req.body[k].slice(0,200);
  if(typeof req.body.emailNotifications==='boolean') u.emailNotifications=req.body.emailNotifications;
  const changed=typeof req.body.notificationsEnabled==='boolean' && req.body.notificationsEnabled!==u.notificationsEnabled;
  if(changed){u.notificationsEnabled=req.body.notificationsEnabled;u.notificationReadAt=new Date();}
  await u.save();if(changed)announce('account',u._id);res.json(u.toSafeJSON());
}));
router.post('/password',auth,asyncHandler(async(req,res)=>{
  const {currentPassword,password}=req.body;
  if(typeof password!=='string'||password.length<8||Buffer.byteLength(password)>72) return res.status(400).json({message:'Mot de passe de 8 à 72 caractères requis.'});
  const u=await User.findById(req.user._id).select('+password');
  if(typeof currentPassword!=='string'||!await u.comparePassword(currentPassword)) return res.status(400).json({message:'Mot de passe actuel incorrect.'});
  u.password=password;u.tokenVersion=(u.tokenVersion||0)+1;await u.save();announce('account',u._id);res.json({token:signToken(u)});
}));
router.post('/forgot',[body('email').isEmail()],asyncHandler(async(req,res)=>{
  if(validationResult(req).isEmpty()) {
    const u=await User.findOne({email:String(req.body.email).toLowerCase(),isActive:true});
    if(u) await enqueue({to:u.email,subject:'Réinitialisation du mot de passe',text:actionUrl('/reset-password',actionToken(u._id,'reset-password',u.tokenVersion||0))});
  }
  res.json({message:'Si le compte existe, un lien sera envoyé.'});
}));
router.post('/reset',asyncHandler(async(req,res)=>{
  let p;try{p=verifyAction(req.body.token,'reset-password');}catch{return res.status(400).json({message:'Lien invalide ou expiré.'});}
  const {password}=req.body;
  if(typeof password!=='string'||password.length<8||Buffer.byteLength(password)>72) return res.status(400).json({message:'Mot de passe de 8 à 72 caractères requis.'});
  const u=await User.findById(p.sub);
  if(!u||!u.isActive||(u.tokenVersion||0)!==p.version) return res.status(400).json({message:'Lien invalide.'});
  u.password=password;u.invitationPending=false;u.invitationRequestedAt=null;u.tokenVersion=(u.tokenVersion||0)+1;await u.save();announce('account',u._id);res.json({message:'Mot de passe modifié.'});
}));
router.post('/activate',asyncHandler(async(req,res)=>{
  let p;try{p=verifyAction(req.body.token,'activate-account');}catch{return res.status(400).json({message:'Lien invalide ou expiré.'});}
  const {password}=req.body;
  if(typeof password!=='string'||password.length<8||Buffer.byteLength(password)>72)return res.status(400).json({message:'Mot de passe de 8 à 72 caractères requis.'});
  const u=await User.findOne({_id:p.sub,isActive:true,invitationPending:true,tokenVersion:p.version});
  if(!u)return res.status(400).json({message:'Lien invalide ou déjà utilisé.'});
  // Le filtre de sauvegarde empêche deux utilisations simultanées du même lien.
  u.$where={isActive:true,invitationPending:true,tokenVersion:p.version};
  u.password=password;u.invitationPending=false;u.invitationRequestedAt=null;u.tokenVersion=p.version+1;
  try{await u.save();}catch(error){
    if(error.name==='DocumentNotFoundError')return res.status(400).json({message:'Lien déjà utilisé.'});
    throw error;
  }
  announce('account',u._id);res.json({message:'Compte activé.'});
}));
export default router;

