import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { ProgramAppointment } from '../models/ProgramAppointment.js';
import { Program } from '../models/Program.js';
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

router.post('/', [body('program').isMongoId(), body('firstName').trim().notEmpty(), body('lastName').trim().notEmpty(), body('requestedAt').isISO8601(), check], asyncHandler(async (req, res) => {
  const program = await Program.findOne({ _id: req.body.program, isDeleted: false, appointmentEnabled: true });
  if (!program) return res.status(404).json({ message: 'Programme indisponible pour un rendez-vous' });
  const appointment = await ProgramAppointment.create(Object.fromEntries(['program','firstName','lastName','dialCode','phone','email','requestedAt','note'].filter(k=>k in req.body).map(k=>[k,req.body[k]])));
  res.status(201).json({ message: 'Rendez-vous demandé', id: appointment._id });
}));

router.get('/', auth, requireRole('superadmin', 'admin', 'support'), privateCache, asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req, { page: 1, limit: 25 });
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.program) filter.program = req.query.program;
  const [data, total] = await Promise.all([
    ProgramAppointment.find(filter).populate('program', 'title').sort({ requestedAt: 1 }).skip(skip).limit(limit).lean(),
    ProgramAppointment.countDocuments(filter),
  ]);
  res.json({ data, pagination: { total, page, limit, pages: Math.ceil(total / limit) || 1 } });
}));

router.patch('/:id/status', auth, requireRole('superadmin', 'admin', 'support'), asyncHandler(async (req, res) => {
  if (!['pending', 'confirmed', 'rejected', 'completed'].includes(req.body.status)) return res.status(400).json({ message: 'Statut invalide' });
  const item = await ProgramAppointment.findByIdAndUpdate(req.params.id, { status: req.body.status, reviewedAt: new Date(), reviewedBy: req.user._id }, { new: true }).populate('program', 'title');
  if (!item) return res.status(404).json({ message: 'Rendez-vous introuvable' });
  res.json(item);
}));

export default router;
