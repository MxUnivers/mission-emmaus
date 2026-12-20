import { Router } from 'express';
import { Testimonial } from '../models/Testimonial.js';
import { auth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { sendLocalized } from '../utils/http.js';

const router = Router();

// POST /api/testimonials/reorder — { orderedIds: [id1, id2, ...] }
router.post(
  '/reorder',
  auth,
  requireRole('admin', 'editor'),
  asyncHandler(async (req, res) => {
    const { orderedIds } = req.body;
    if (!Array.isArray(orderedIds)) return res.status(400).json({ message: 'orderedIds requis' });
    await Promise.all(orderedIds.map((id, i) => Testimonial.findByIdAndUpdate(id, { sortOrder: i + 1 })));
    const items = await Testimonial.find().sort({ sortOrder: 1 }).lean();
    sendLocalized(res, items, req);
  })
);

export default router;
