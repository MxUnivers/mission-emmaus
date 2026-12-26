import { privateCache } from '../middleware/privateCache.js';
import { Router } from 'express';
import mongoose from 'mongoose';
import { announce } from '../services/live.js';
import { User } from '../models/User.js';
import { NewsletterSubscriber } from '../models/NewsletterSubscriber.js';
import { auth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPagination } from '../utils/http.js';

const router = Router();
router.use(auth, requireRole('superadmin', 'admin'), privateCache);

router.post('/', asyncHandler(async (req,res)=>{
  const {email,password,name,role='visitor'}=req.body;
  const roles=['visitor','editor','support','admin',...(req.user.role==='superadmin'?['superadmin']:[])];
  if(typeof email!=='string'||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<8||Buffer.byteLength(password)>72||!roles.includes(role)) return res.status(400).json({message:'Compte invalide.'});
  if(await User.exists({email:email.toLowerCase()})) return res.status(409).json({message:'Adresse déjà utilisée.'});
  const u=await User.create({email,password,name,role});
  await NewsletterSubscriber.updateOne({email:u.email},{$set:{user:u._id}}).catch(()=>console.error('Association newsletter indisponible.'));
  res.status(201).json(u.toSafeJSON());
}));
router.patch('/:id/password',asyncHandler(async(req,res)=>{
  const password=req.body.password;
  if(typeof password!=='string'||password.length<8||Buffer.byteLength(password)>72) return res.status(400).json({message:'Mot de passe invalide (8 caractères minimum, 72 octets maximum).'});
  const u=await User.findById(req.params.id);
  if(!u) return res.status(404).json({message:'Compte introuvable.'});
  if(u.role==='superadmin' && req.user.role!=='superadmin') return res.status(403).json({message:'Accès refusé.'});
  u.password=password;u.invitationPending=false;u.invitationRequestedAt=null;u.tokenVersion=(u.tokenVersion || 0)+1;await u.save();
  announce('account',u._id);
  res.json({message:'Mot de passe modifié.'});
}));
router.post('/:id/notes',asyncHandler(async(req,res)=>{
  const text=String(req.body.text || '').trim();
  if(!text || text.length>2000) return res.status(400).json({message:'Note invalide.'});
  const u=await User.findByIdAndUpdate(req.params.id,{$push:{notes:{text,author:req.user._id}}},{returnDocument:'after'}).select('-notes');
  if(!u) return res.status(404).json({message:'Compte introuvable.'});
  res.json(u.toSafeJSON());
}));

router.get('/:id/notes',asyncHandler(async(req,res)=>{
  if(!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({message:'Identifiant invalide.'});
  const {page,limit,skip}=getPagination(req);
  const [result]=await User.aggregate([
    {$match:{_id:new mongoose.Types.ObjectId(req.params.id)}},
    {$project:{
      notes:{$slice:[{$reverseArray:{$ifNull:['$notes',[]]}},skip,limit]},
      total:{$size:{$ifNull:['$notes',[]]}}
    }}
  ]);
  if(!result) return res.status(404).json({message:'Compte introuvable.'});
  res.json({data:result.notes,pagination:{page,limit,total:result.total,pages:Math.ceil(result.total/limit)||1}});
}));
// GET /api/users — admin uniquement
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = getPagination(req);
    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    if (req.query.search) {
      filter.$or = [
        { email: { $regex: String(req.query.search), $options: 'i' } },
        { name: { $regex: String(req.query.search), $options: 'i' } },
        { firstName: { $regex: String(req.query.search), $options: 'i' } },
        { lastName: { $regex: String(req.query.search), $options: 'i' } },
      ];
    }
    const [items, total] = await Promise.all([
      User.find(filter).select('-notes').sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);
    res.json({
      data: items.map((u) => u.toSafeJSON()),
      pagination: { total, page, limit, pages: Math.ceil(total / limit) || 1 },
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const u = await User.findById(req.params.id).select('-notes');
    if (!u) return res.status(404).json({ message: 'Introuvable' });
    res.json(u.toSafeJSON());
  })
);

// PATCH /api/users/:id — rôle / activation / nom
router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const { role, isActive, name, firstName, lastName, phone, country, dialCode, emailNotifications, notificationsEnabled } = req.body;
    const patch = {};
    const target=await User.findById(req.params.id);
  if (!target) return res.status(404).json({message:'Introuvable'});
  if (req.user.role !== 'superadmin' && (target.role==='superadmin' || role==='superadmin')) return res.status(403).json({message:'Accès refusé.'});
  if (String(target._id)===String(req.user._id) && (isActive===false || (role && role!==target.role))) return res.status(400).json({message:'Impossible de bloquer votre compte.'});
  if (role) {
      if (!['superadmin', 'admin', 'support', 'editor', 'visitor'].includes(role)) {
        return res.status(400).json({ message: 'Rôle invalide' });
      }
      patch.role = role;
    }
    if (typeof isActive === 'boolean') patch.isActive = isActive;
    if(isActive===false && target.isActive) patch.tokenVersion=(target.tokenVersion || 0)+1;
  if(typeof notificationsEnabled==='boolean'){
    patch.notificationsEnabled=notificationsEnabled;
    if(notificationsEnabled!==target.notificationsEnabled)patch.notificationReadAt=new Date();
  }
    if (typeof name === 'string') patch.name = name;
    for (const field of ['firstName', 'lastName', 'phone', 'country', 'dialCode']) {
      if (typeof req.body[field] === 'string') patch[field] = req.body[field];
    }
    if (typeof emailNotifications === 'boolean') patch.emailNotifications = emailNotifications;
    const u = await User.findByIdAndUpdate(req.params.id, patch, { new: true, runValidators:true }).select('-notes');
    if (!u) return res.status(404).json({ message: 'Introuvable' });
    if(isActive===false || typeof notificationsEnabled==='boolean' || (role && role!==target.role))announce('account',u._id);
    res.json(u.toSafeJSON());
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ message: 'Vous ne pouvez pas supprimer votre propre compte' });
    }
    if (req.user.role !== 'superadmin') return res.status(403).json({ message: 'Réservé au superadministrateur' });
    const u = await User.findByIdAndDelete(req.params.id);
    if (!u) return res.status(404).json({ message: 'Introuvable' });
    announce('account',u._id);
    res.json({ message: 'Supprimé' });
  })
);

export default router;
