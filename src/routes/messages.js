import { privateCache } from '../middleware/privateCache.js';
import { dispatchPending, enqueue } from '../services/mail.js';
import { announce } from '../services/live.js';
import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { ContactMessage } from '../models/ContactMessage.js';
import { auth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPagination, paginated, sendLocalized } from '../utils/http.js';

const router = Router();

export const CONTACT_SUBJECTS = [
  'Demande de prière', 'Renseignement général', 'Programme', 'Événement', 'Communauté',
  'Rendez-vous pastoral', 'Baptême', 'Mariage', 'Accompagnement', 'Bénévolat',
  'Partenariat', 'Média', 'Témoignage', 'Inscription', 'Don', 'Location de salle',
  'Formation', 'Jeunesse', 'Enfants', 'Couples', 'Hommes', 'Femmes', 'Seniors',
  'Mission', 'Musique', 'Technique', 'Transport', 'Visite', 'Autre', 'Urgent',
];

router.get('/subjects', (_req, res) => res.json({ data: CONTACT_SUBJECTS }));

function check(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ message: 'Données invalides', errors: errors.array() });
  next();
}

// POST /api/messages — PUBLIC (formulaire de contact du site)
router.post(
  '/',
  [body('name').notEmpty(), body('email').isEmail(), body('message').isLength({ min: 1, max: 500 }), body('subject').isIn(CONTACT_SUBJECTS), check],
  asyncHandler(async (req, res) => {
    const { name, email, phone = '', subject = '', message, imageUrl = '' } = req.body;
    const doc = await ContactMessage.create({ name, email, phone, subject, message, imageUrl });
    announce('contact',doc._id);
    await dispatchPending().catch(e=>console.error(e.message));
    res.status(201).json({ message: 'Message envoyé !', id: doc._id });
  })
);

router.get('/export.csv', auth, requireRole('superadmin', 'admin', 'support'), asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const rows = await ContactMessage.find(filter).sort({ createdAt: -1 }).lean();
  const header = ['Date', 'Nom', 'Téléphone', 'Sujet', 'Statut', 'Message'];
  const csv = [header, ...rows.map((row) => [row.createdAt?.toISOString(), row.name, row.phone, row.subject, row.status, row.message])]
    .map((line) => line.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(','))
    .join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="messages-emmaus.csv"');
  res.send(`\uFEFF${csv}`);
}));

// GET /api/messages — admin/éditeur (avec filtres ?status=new&search=)
router.get(
  '/',
  auth,
  requireRole('admin', 'editor', 'support'),
  privateCache,
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = getPagination(req);
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search) {
      filter.$or = [
        { name: { $regex: req.query.search, $options: 'i' } },
        { email: { $regex: req.query.search, $options: 'i' } },
        { subject: { $regex: req.query.search, $options: 'i' } },
      ];
    }
    const [items, total] = await Promise.all([
      ContactMessage.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      ContactMessage.countDocuments(filter),
    ]);
    paginated(res, { items, total, page, limit }, req);
  })
);

router.get(
  '/:id',
  auth,
  requireRole('admin', 'editor', 'support'),
  privateCache,
  asyncHandler(async (req, res) => {
    const doc = await ContactMessage.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ message: 'Introuvable' });
    sendLocalized(res, doc, req);
  })
);

// PUT /api/messages/:id — répondre / archiver (status, adminReply)
router.put(
  '/:id',
  auth,
  requireRole('admin', 'editor', 'support'),
  privateCache,
  asyncHandler(async (req, res) => {
    const { status, adminReply } = req.body;
    const patch = {};
    if (status) {
      if (!['new', 'replied', 'archived'].includes(status)) {
        return res.status(400).json({ message: 'Statut invalide' });
      }
      patch.status = status;
      if (status === 'replied' && adminReply) patch.adminReply = adminReply;
    }
    if (typeof adminReply === 'string') {
      patch.adminReply = adminReply;
      if (!patch.status) patch.status = 'replied';
    }
    const doc = await ContactMessage.findByIdAndUpdate(req.params.id, patch, { new: true });
    if (!doc) return res.status(404).json({ message: 'Introuvable' });
    if(patch.adminReply) await enqueue({to:doc.email,subject:'Réponse de Mission Emmaüs',text:patch.adminReply});
    sendLocalized(res, doc, req);
  })
);

router.delete(
  '/:id',
  auth,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const doc = await ContactMessage.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Introuvable' });
    res.json({ message: 'Supprimé' });
  })
);

export default router;
