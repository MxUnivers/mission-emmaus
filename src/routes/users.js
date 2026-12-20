import { Router } from 'express';
import { User } from '../models/User.js';
import { auth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPagination } from '../utils/http.js';

const router = Router();
router.use(auth, requireRole('superadmin', 'admin'));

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
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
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
    const u = await User.findById(req.params.id);
    if (!u) return res.status(404).json({ message: 'Introuvable' });
    res.json(u.toSafeJSON());
  })
);

// PATCH /api/users/:id — rôle / activation / nom
router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const { role, isActive, name, firstName, lastName, phone, country, dialCode, emailNotifications } = req.body;
    const patch = {};
    if (role) {
      if (!['superadmin', 'admin', 'support', 'editor', 'visitor'].includes(role)) {
        return res.status(400).json({ message: 'Rôle invalide' });
      }
      patch.role = role;
    }
    if (typeof isActive === 'boolean') patch.isActive = isActive;
    if (typeof name === 'string') patch.name = name;
    for (const field of ['firstName', 'lastName', 'phone', 'country', 'dialCode']) {
      if (typeof req.body[field] === 'string') patch[field] = req.body[field];
    }
    if (typeof emailNotifications === 'boolean') patch.emailNotifications = emailNotifications;
    const u = await User.findByIdAndUpdate(req.params.id, patch, { new: true });
    if (!u) return res.status(404).json({ message: 'Introuvable' });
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
    res.json({ message: 'Supprimé' });
  })
);

export default router;
