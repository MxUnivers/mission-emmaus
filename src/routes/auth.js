import { NewsletterSubscriber } from '../models/NewsletterSubscriber.js';
import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { User } from '../models/User.js';
import { announce } from '../services/live.js';
import { auth, requireRole, signToken } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();

function check(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ message: 'Données invalides', errors: errors.array() });
  next();
}

// POST /api/auth/register — crée un compte visiteur (le premier compte devient admin via seed)
router.post(
  '/register',
  [body('email').isEmail(), body('password').isLength({ min: 8, max:72 }).custom(v=>Buffer.byteLength(v)<=72), check],
  asyncHandler(async (req, res) => {
    const { name = '', firstName = '', lastName = '', phone = '', country = '', dialCode = '', email, password } = req.body;
    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) return res.status(409).json({ message: 'Email déjà utilisé' });
    const user = await User.create({ name: name || `${firstName} ${lastName}`.trim(), firstName, lastName, phone, country, dialCode, email: email.toLowerCase(), password, role: 'visitor' });
    await NewsletterSubscriber.updateOne({email:user.email},{$set:{user:user._id}}).catch(e=>console.error('Association newsletter :',e.message));
    const token = signToken(user);
    res.status(201).json({ token, user: user.toSafeJSON() });
  })
);

// POST /api/auth/login
router.post(
  '/login',
  [body('email').isEmail(), body('password').notEmpty(), check],
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user || !user.isActive || user.invitationPending) return res.status(401).json({ message: 'Identifiants invalides' });
    const ok = await user.comparePassword(password);
    if (!ok) return res.status(401).json({ message: 'Identifiants invalides' });
    const token = signToken(user);
    res.json({ token, user: user.toSafeJSON() });
  })
);

// GET /api/auth/me
router.get(
  '/me',
  auth,
  asyncHandler(async (req, res) => {
    res.json(req.user.toSafeJSON());
  })
);

// POST /api/auth/promote — admin : changer le rôle d'un utilisateur
router.post(
  '/promote',
  auth,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    if(req.user.role!=='superadmin') return res.status(403).json({message:'Accès refusé.'});
    const { userId, role } = req.body;
    if (!['superadmin', 'admin', 'support', 'editor', 'visitor'].includes(role)) {
      return res.status(400).json({ message: 'Rôle invalide' });
    }
    if (String(userId) === String(req.user._id) && role !== req.user.role) {
      return res.status(400).json({ message: 'Impossible de modifier votre propre rôle.' });
    }
    const user = await User.findByIdAndUpdate(userId, { role }, { new: true });
    if (!user) return res.status(404).json({ message: 'Utilisateur introuvable' });
    announce('account',user._id);
    res.json(user.toSafeJSON());
  })
);

export default router;
