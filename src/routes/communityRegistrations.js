import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { CommunityRegistration } from '../models/CommunityRegistration.js';
import { Community } from '../models/Community.js';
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

router.post('/', [body('community').isMongoId(), body('firstName').trim().notEmpty(), body('lastName').trim().notEmpty(), check], asyncHandler(async (req, res) => {
  const community = await Community.findOne({ _id: req.body.community, isDeleted: false, registrationEnabled: true });
  if (!community) return res.status(404).json({ message: 'Communauté indisponible' });
  const registration = await CommunityRegistration.create(Object.fromEntries(['community','firstName','lastName','dialCode','phone','email','extraInfo'].filter(k=>k in req.body).map(k=>[k,req.body[k]])));
  res.status(201).json({ message: 'Demande envoyée', id: registration._id });
}));

router.get('/', auth, requireRole('superadmin', 'admin', 'support'), privateCache, asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req, { page: 1, limit: 25 });
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.community) filter.community = req.query.community;
  const [data, total] = await Promise.all([
    CommunityRegistration.find(filter).populate('community', 'name').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    CommunityRegistration.countDocuments(filter),
  ]);
  const counts = await CommunityRegistration.aggregate([{ $match: req.query.community ? { community: req.query.community } : {} }, { $group: { _id: '$status', count: { $sum: 1 } } }]);
  res.json({ data, counts, pagination: { total, page, limit, pages: Math.ceil(total / limit) || 1 } });
}));

router.patch('/:id/status', auth, requireRole('superadmin', 'admin', 'support'), asyncHandler(async (req, res) => {
  if (!['pending', 'accepted', 'rejected'].includes(req.body.status)) return res.status(400).json({ message: 'Statut invalide' });
  const item = await CommunityRegistration.findByIdAndUpdate(req.params.id, { status: req.body.status, reviewedAt: new Date(), reviewedBy: req.user._id }, { new: true }).populate('community', 'name');
  if (!item) return res.status(404).json({ message: 'Demande introuvable' });
  res.json(item);
}));

export default router;
