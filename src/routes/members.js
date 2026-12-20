import { Router } from 'express';
import { User } from '../models/User.js';
import { auth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPagination } from '../utils/http.js';

const router = Router();
router.use(auth, requireRole('superadmin', 'admin', 'support'));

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
  const item = await User.findOneAndUpdate(
    { _id: req.params.id, role: 'visitor' },
    { isActive: req.body.isActive },
    { new: true }
  );
  if (!item) return res.status(404).json({ message: 'Membre introuvable' });
  res.json(item.toSafeJSON());
}));

router.post('/broadcast', requireRole('superadmin', 'admin'), asyncHandler(async (req, res) => {
  const { memberIds = [], subject, html } = req.body;
  if (!subject || !html || !Array.isArray(memberIds) || memberIds.length === 0) {
    return res.status(400).json({ message: 'Sélectionnez des membres et renseignez le message' });
  }
  const members = await User.find({ _id: { $in: memberIds }, role: 'visitor', isActive: true }).select('email').lean();
  if (!process.env.RESEND_API_KEY) {
    return res.status(503).json({ message: 'Service e-mail non configuré. Ajoutez RESEND_API_KEY dans le serveur.' });
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'notifications@mission-emmaus.org', to: members.map((m) => m.email), subject, html }),
  });
  if (!response.ok) return res.status(502).json({ message: 'Le service e-mail a refusé l’envoi' });
  res.json({ sent: members.length });
}));

export default router;
