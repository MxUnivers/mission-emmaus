import { announce } from '../services/live.js';
import { privateCache } from '../middleware/privateCache.js';
import { dispatchPending } from '../services/mail.js';
import { Router } from 'express';
import { Event } from '../models/Event.js';
import { GalleryFolder, GalleryImage } from '../models/Gallery.js';
import { auth, requireRole, optionalAuth, isManagementRole, requireRawAccess } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPagination, paginated, sendLocalized, normalizeBody } from '../utils/http.js';
import { orderedMedia } from '../utils/orderedMedia.js';

const router = Router();
const TRANS_FOLDER = ['name', 'description'];
const TRANS_IMAGE = ['caption'];

// ---- FOLDERS ----

// GET /api/gallery/folders — PUBLIC, inclut photoCount
router.get(
  '/folders',
  optionalAuth,
  requireRawAccess,
  privateCache,
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = getPagination(req);
    const filter = {};
    if(!isManagementRole(req.user?.role)) filter.isPublished=true;
    if (req.query.event) filter.event = req.query.event;
    if (req.query.published === 'true') filter.isPublished = true;
    if (req.query.search) filter['name.fr'] = { $regex: req.query.search, $options: 'i' };
    const [folders, total] = await Promise.all([
      orderedMedia(GalleryFolder,filter,{order:1,createdAt:-1,_id:1},{skip,limit}),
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
  optionalAuth,
  requireRawAccess,
  privateCache,
  asyncHandler(async (req, res) => {
    const folder = await GalleryFolder.findById(req.params.id).lean();
    if (!folder || (!folder.isPublished && !isManagementRole(req.user?.role))) return res.status(404).json({ message: 'Dossier introuvable' });
    const [images, photoCount] = await Promise.all([
      orderedMedia(GalleryImage,{folder:folder._id},{order:1,createdAt:1,_id:1},{limit:10}),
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
    // La notification est envoyée à l’ajout de la première photo.
    sendLocalized(res, doc, req, 201);
  })
);

router.put(
  '/folders/:id',
  auth,
  requireRole('admin', 'editor'),
  asyncHandler(async (req, res) => {
    const previous=await GalleryFolder.findById(req.params.id).lean();
    const doc = await GalleryFolder.findByIdAndUpdate(req.params.id, normalizeBody(req.body, TRANS_FOLDER), {
      new: true,
      runValidators: true,
    });
    if (!doc) return res.status(404).json({ message: 'Introuvable' });
    if(previous && !previous.isPublished && doc.isPublished){
      await GalleryImage.updateMany({folder:doc._id},{$set:{publishedAt:new Date(),notificationPending:true}});
      announce('gallery',doc._id);await dispatchPending().catch(e=>console.error(e.message));
    }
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

// L’ordre envoyé doit contenir exactement les photos actuelles de la galerie.
router.put(
  '/folders/:id/image-order',
  auth,
  requireRole('admin','editor'),
  asyncHandler(async (req,res)=>{
    const ids=req.body.ids;
    if(!Array.isArray(ids) || ids.length>10 || ids.some(id=>typeof id!=='string' || !/^[a-f\d]{24}$/i.test(id)) ||
      new Set(ids.map(id=>id.toLowerCase())).size!==ids.length)
      return res.status(400).json({message:'Liste de photos invalide.'});
    const folder=await GalleryFolder.findById(req.params.id).select('_id').lean();
    if(!folder)return res.status(404).json({message:'Galerie introuvable.'});
    const current=await GalleryImage.find({folder:folder._id}).select('_id').lean();
    const known=new Set(current.map(image=>String(image._id)));
    if(known.size!==ids.length || ids.some(id=>!known.has(id.toLowerCase())))
      return res.status(409).json({message:'La galerie a changé. Rechargez les photos.'});
    if(ids.length)await GalleryImage.bulkWrite(ids.map((id,order)=>({
      updateOne:{filter:{_id:id,folder:folder._id},update:{$set:{order}}}
    })));
    res.json({message:'Ordre des photos enregistré.'});
  })
);

// ---- IMAGES ----

// GET /api/gallery/images?folder=<id>
router.get(
  '/images',
  optionalAuth,
  requireRawAccess,
  privateCache,
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = getPagination(req);
    const filter = {};
    if (req.query.folder) filter.folder = req.query.folder;
    if(!isManagementRole(req.user?.role)){const ids=await GalleryFolder.find({isPublished:true}).distinct('_id');filter.folder=req.query.folder ? {$in:ids.filter(id=>String(id)===String(req.query.folder))} : {$in:ids};}
    const [items, total] = await Promise.all([
      orderedMedia(GalleryImage,filter,{order:1,createdAt:1,_id:1},{skip,limit})
        .then(items=>GalleryImage.populate(items,'folder')),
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
    const folder = req.body.folder;
    if (!folder || typeof req.body.imageUrl !== 'string' || !/^https?:\/\//i.test(req.body.imageUrl)) {
      return res.status(400).json({message:'Galerie et URL de photo valides requises.'});
    }
    const existing = await GalleryImage.countDocuments({folder});
    await GalleryFolder.updateOne({_id:folder,imageCount:{$exists:false}}, {$set:{imageCount:existing}});
    const reserved = await GalleryFolder.findOneAndUpdate({_id:folder,imageCount:{$lt:10}}, {$inc:{imageCount:1}}, {new:true});
    if (!reserved) return res.status(409).json({message:'Galerie introuvable ou limite de 10 photos atteinte.'});
    let doc;
    try {
      doc = await GalleryImage.create({...normalizeBody(req.body, TRANS_IMAGE),folder,notificationPending:true,publishedAt:reserved.isPublished?new Date():null});
    } catch (error) {
      await GalleryFolder.updateOne({_id:folder}, {$inc:{imageCount:-1}});
      throw error;
    }

    if(reserved.isPublished) announce('gallery',folder);
    await dispatchPending().catch(e=>console.error(e.message));
    sendLocalized(res, doc, req, 201);
  })
);

router.put(
  '/images/:id',
  auth,
  requireRole('admin', 'editor'),
  asyncHandler(async (req, res) => {
    const doc = await GalleryImage.findByIdAndUpdate(req.params.id, normalizeBody(Object.fromEntries(Object.entries(req.body).filter(([key]) => key !== 'folder')), TRANS_IMAGE), {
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
    await GalleryFolder.updateOne({_id:doc.folder,imageCount:{$gt:0}}, {$inc:{imageCount:-1}});
    res.json({ message: 'Supprimé' });
  })
);

export default router;
