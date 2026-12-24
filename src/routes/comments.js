import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import mongoose from 'mongoose';
import { ContentComment } from '../models/ContentComment.js';
import { Video } from '../models/Video.js';
import { GalleryFolder } from '../models/Gallery.js';
import { auth, optionalAuth, requireRole } from '../middleware/auth.js';
import { privateCache } from '../middleware/privateCache.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPagination } from '../utils/http.js';

const router = Router();
const check = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ message: 'Données invalides', errors: errors.array() });
  next();
};
const models={video:Video,gallery:GalleryFolder};
async function visibleResource(type,id){
  if(!models[type] || !mongoose.isValidObjectId(id))return false;
  return Boolean(await models[type].exists({_id:id,isPublished:true,isDeleted:{$ne:true}}));
}
async function listComments(req,res,filter,fields){
  const {page,limit,skip}=getPagination(req,{page:1,limit:10});
  const [data,total]=await Promise.all([
    ContentComment.find(filter).select(fields).sort({createdAt:-1,_id:-1}).skip(skip).limit(limit).lean(),
    ContentComment.countDocuments(filter)
  ]);
  res.json({data,pagination:{page,limit,total,pages:Math.ceil(total/limit)||1}});
}

router.get('/', asyncHandler(async (req, res) => {
  const {resourceType,resourceId}=req.query;
  if(!['video','gallery'].includes(resourceType) || !mongoose.isValidObjectId(resourceId))
    return res.status(400).json({message:'Ressource invalide.'});
  if(!await visibleResource(resourceType,resourceId))return res.status(404).json({message:'Ressource introuvable.'});
  await listComments(req,res,{resourceType,resourceId,status:'approved'},'authorName body createdAt editedAt');
}));

router.post('/', optionalAuth, [body('resourceType').isIn(['video', 'gallery']), body('resourceId').isMongoId(), body('body').trim().isLength({ min: 1, max: 1000 }), check], asyncHandler(async (req, res) => {
  const {resourceType,resourceId,body:content}=req.body;
  const authorName=req.user
    ? (req.user.name || [req.user.firstName,req.user.lastName].filter(Boolean).join(' ') || 'Membre')
    : (typeof req.body.authorName==='string'?req.body.authorName.trim():'');
  if(!authorName || authorName.length>120)return res.status(400).json({message:'Nom invalide.'});
  if(!await visibleResource(resourceType,resourceId))return res.status(404).json({message:'Ressource introuvable.'});
  const item = await ContentComment.create({resourceType,resourceId,author:req.user?._id || null,authorName,body:content,status:'pending'});
  res.status(201).json({ message: 'Commentaire envoyé pour modération', id: item._id });
}));

router.get('/mine',auth,privateCache,asyncHandler(async(req,res)=>{
  await listComments(req,res,{author:req.user._id},'resourceType resourceId body status createdAt');
}));
router.get('/author/:id',auth,requireRole('admin','support'),privateCache,asyncHandler(async(req,res)=>{
  if(!mongoose.isValidObjectId(req.params.id))return res.status(400).json({message:'Identifiant invalide.'});
  await listComments(req,res,{author:req.params.id},'resourceType resourceId body status createdAt');
}));

router.get('/moderation', auth, requireRole('admin', 'support', 'editor'), privateCache, asyncHandler(async (req, res) => {
  if(req.query.status && !['pending','approved','rejected'].includes(req.query.status))return res.status(400).json({message:'Statut invalide.'});
  await listComments(req,res,req.query.status?{status:req.query.status}:{},'resourceType resourceId author authorName body status createdAt');
}));

router.patch('/:id/status', auth, requireRole('admin', 'support', 'editor'), asyncHandler(async (req, res) => {
  if (!['pending', 'approved', 'rejected'].includes(req.body.status)) return res.status(400).json({ message: 'Statut invalide' });
  const item = await ContentComment.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
  if (!item) return res.status(404).json({ message: 'Commentaire introuvable' });
  res.json(item);
}));

router.patch('/:id/content',auth,requireRole('admin','support','editor'),asyncHandler(async(req,res)=>{
  const content=typeof req.body.body==='string'?req.body.body.trim():'';
  if(!content || content.length>1000)return res.status(400).json({message:'Commentaire invalide.'});
  if(!mongoose.isValidObjectId(req.params.id))return res.status(400).json({message:'Identifiant invalide.'});
  const item=await ContentComment.findByIdAndUpdate(req.params.id,
    {body:content,editedAt:new Date(),editedBy:req.user._id},{returnDocument:'after'});
  if(!item)return res.status(404).json({message:'Commentaire introuvable.'});
  res.json(item);
}));

export default router;
