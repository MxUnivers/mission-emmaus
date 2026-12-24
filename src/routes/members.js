import { enqueue } from '../services/mail.js';
import { privateCache } from '../middleware/privateCache.js';
import { announce } from '../services/live.js';
import { Router } from 'express';
import { User } from '../models/User.js';
import { auth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPagination } from '../utils/http.js';

const router = Router();
router.use(auth, requireRole('superadmin', 'admin', 'support'), privateCache);

router.get('/', asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req, { page: 1, limit: 25 });
  const filter = { role: 'visitor' };
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;
  if (req.query.search) {
    const search = String(req.query.search);
    filter.$or = [
      { email: { $regex: search, $options: 'i' } },
      { name: { $regex: search, $options: 'i' } },
      { firstName: { $regex: search, $options: 'i' } },
      { lastName: { $regex: search, $options: 'i' } },
    ];
  }
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  res.json({
    data: items.map((item) => item.toSafeJSON()),
    pagination: { total, page, limit, pages: Math.ceil(total / limit) || 1 },
  });
}));

router.patch('/:id/status', asyncHandler(async (req, res) => {
  if (typeof req.body.isActive !== 'boolean') return res.status(400).json({ message: 'isActive est requis' });
  const target=await User.findOne({_id:req.params.id,role:'visitor'});
  if(!target)return res.status(404).json({message:'Membre introuvable'});
  target.isActive=req.body.isActive;
  if(!target.isActive)target.tokenVersion=(target.tokenVersion || 0)+1;
  await target.save();
  if(!target.isActive)announce('account',target._id);
  const item=target;
  if (!item) return res.status(404).json({ message: 'Membre introuvable' });
  res.json(item.toSafeJSON());
}));

router.post('/broadcast', requireRole('superadmin', 'admin'), asyncHandler(async (req, res) => {
  const {memberIds,subject,text}=req.body;
  if(!Array.isArray(memberIds) || !memberIds.length || typeof subject!=='string' || !subject.trim() || subject.length>200 || typeof text!=='string' || !text.trim() || text.length>20000) {
    return res.status(400).json({message:'Sélection, objet et message requis.'});
  }
  const members=await User.find({_id:{$in:memberIds},role:'visitor',isActive:true,emailNotifications:{$ne:false}}).select('email').lean();
  for(const member of members)await enqueue({to:member.email,user:member._id,kind:'member',subject,text});
  res.status(202).json({queued:members.length});
}));

export default router;
