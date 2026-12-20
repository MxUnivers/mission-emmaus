import { Router } from 'express';
import { GalleryFolder, GalleryImage } from '../models/Gallery.js';
import { auth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPagination, paginated, sendLocalized, normalizeBody } from '../utils/http.js';

const router = Router();
const TRANS_FOLDER = ['name', 'description'];
const TRANS_IMAGE = ['caption'];

// ---- FOLDERS ----

// GET /api/gallery/folders — PUBLIC, inclut photoCount
router.get(
  '/folders',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = getPagination(req);
    const filter = {};
    if (req.query.published === 'true') filter.isPublished = true;
    if (req.query.search) filter['name.fr'] = { $regex: req.query.search, $options: 'i' };
    const [folders, total] = await Promise.all([
      GalleryFolder.find(filter).sort({ order: 1, createdAt: -1 }).skip(skip).limit(limit).lean(),
      GalleryFolder.countDocuments(filter),
    ]);
    const counts = await GalleryImage.aggregate([
      { $match: { folder: { $in: folders.map((f) => f._id) } } },
      { $group: { _id: '$folder', count: { $sum: 1 } } },
    ]);
    const map = new Map(counts.map((c) => [String(c._id), c.count]));
    const withCount = folders.map((f) => ({ ...f, photoCount: map.get(String(f._id)) || 0 }));
    paginated(res, { items: withCount, total, page, limit }, req);
  })
);

router.get(
  '/folders/:id',
  asyncHandler(async (req, res) => {
    const folder = await GalleryFolder.findById(req.params.id).lean();
    if (!folder) return res.status(404).json({ message: 'Dossier introuvable' });
    const [images, photoCount] = await Promise.all([
      GalleryImage.find({ folder: folder._id }).sort({ order: 1, createdAt: 1 }).lean(),
      GalleryImage.countDocuments({ folder: folder._id }),
    ]);
    const { resolveDoc } = await import('../models/helpers/i18n.js');
    sendLocalized(res, { ...folder, images: resolveDoc(images, req.lang), photoCount }, req);
  })
);

router.post(
  '/folders',
  auth,
  requireRole('admin', 'editor'),
  asyncHandler(async (req, res) => {
    const doc = await GalleryFolder.create(normalizeBody(req.body, TRANS_FOLDER));
    sendLocalized(res, doc, req, 201);
  })
);

router.put(
  '/folders/:id',
  auth,
  requireRole('admin', 'editor'),
  asyncHandler(async (req, res) => {
    const doc = await GalleryFolder.findByIdAndUpdate(req.params.id, normalizeBody(req.body, TRANS_FOLDER), {
      new: true,
      runValidators: true,
    });
    if (!doc) return res.status(404).json({ message: 'Introuvable' });
    sendLocalized(res, doc, req);
  })
);

router.delete(
  '/folders/:id',
  auth,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const doc = await GalleryFolder.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Introuvable' });
    await GalleryImage.deleteMany({ folder: req.params.id });
    res.json({ message: 'Dossier et photos supprimés' });
  })
);

// ---- IMAGES ----

// GET /api/gallery/images?folder=<id>
router.get(
  '/images',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = getPagination(req);
    const filter = {};
    if (req.query.folder) filter.folder = req.query.folder;
    const [items, total] = await Promise.all([
      GalleryImage.find(filter).sort({ order: 1, createdAt: 1 }).skip(skip).limit(limit).populate('folder').lean(),
      GalleryImage.countDocuments(filter),
    ]);
    paginated(res, { items, total, page, limit }, req);
  })
);

router.post(
  '/images',
  auth,
  requireRole('admin', 'editor'),
  asyncHandler(async (req, res) => {
    const doc = await GalleryImage.create(normalizeBody(req.body, TRANS_IMAGE));
    sendLocalized(res, doc, req, 201);
  })
);

router.put(
  '/images/:id',
  auth,
  requireRole('admin', 'editor'),
  asyncHandler(async (req, res) => {
    const doc = await GalleryImage.findByIdAndUpdate(req.params.id, normalizeBody(req.body, TRANS_IMAGE), {
      new: true,
      runValidators: true,
    });
    if (!doc) return res.status(404).json({ message: 'Introuvable' });
    sendLocalized(res, doc, req);
  })
);

router.delete(
  '/images/:id',
  auth,
  requireRole('admin', 'editor'),
  asyncHandler(async (req, res) => {
    const doc = await GalleryImage.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Introuvable' });
    res.json({ message: 'Supprimé' });
  })
);

export default router;
