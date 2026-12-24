import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { ContentComment } from '../models/ContentComment.js';
import { auth, requireRole } from '../middleware/auth.js';
import { privateCache } from '../middleware/privateCache.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPagination } from '../utils/http.js';

const router = Router();
const check = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ message: 'Données invalides', errors: errors.array() });
  next();
};

router.get('/', asyncHandler(async (req, res) => {
  if(!['video','gallery'].includes(req.query.resourceType) || typeof req.query.resourceId!=='string')
    return res.status(400).json({message:'Ressource invalide.'});
  const filter = { resourceType: req.query.resourceType, resourceId: req.query.resourceId, status: 'approved' };
  const data = await ContentComment.find(filter).select('-authorEmail').sort({ createdAt: -1 }).limit(100).lean();
  res.json({ data });
}));

router.post('/', [body('resourceType').isIn(['video', 'gallery']), body('resourceId').isMongoId(), body('authorName').trim().notEmpty(), body('body').trim().isLength({ min: 1, max: 1000 }), check], asyncHandler(async (req, res) => {
  const {resourceType,resourceId,authorName,authorEmail,body:content}=req.body;
  const item = await ContentComment.create({resourceType,resourceId,authorName,authorEmail,body:content,status:'pending'});
  res.status(201).json({ message: 'Commentaire envoyé pour modération', id: item._id });
}));

router.get('/moderation', auth, requireRole('superadmin', 'admin', 'support'), privateCache, asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req, { page: 1, limit: 25 });
  const filter = req.query.status ? { status: req.query.status } : {};
  const [data, total] = await Promise.all([
    ContentComment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ContentComment.countDocuments(filter),
  ]);
  res.json({ data, pagination: { total, page, limit, pages: Math.ceil(total / limit) || 1 } });
}));

router.patch('/:id/status', auth, requireRole('superadmin', 'admin', 'support'), asyncHandler(async (req, res) => {
  if (!['pending', 'approved', 'rejected'].includes(req.body.status)) return res.status(400).json({ message: 'Statut invalide' });
  const item = await ContentComment.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
  if (!item) return res.status(404).json({ message: 'Commentaire introuvable' });
  res.json(item);
}));

export default router;
