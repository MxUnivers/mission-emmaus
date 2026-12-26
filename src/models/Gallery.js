
import mongoose from 'mongoose';
import { requiredLocalizedString, optionalLocalizedString } from './helpers/i18n.js';

const galleryFolderSchema = new mongoose.Schema(
  {
    name: requiredLocalizedString(),
    description: optionalLocalizedString(),
    notificationPending: {type:Boolean,default:false,select:false},
    notifiedAt: {type:Date,default:null,select:false},
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', default: null },
    imageCount: { type: Number, default: undefined },
    coverImage: { type: String, default: '' },
    tags: [{ type: String, trim: true }],
    isExclusive: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
    order: { type: Number, default: 100, min: 0, max: 9999 },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

galleryFolderSchema.virtual('images', {
  ref: 'GalleryImage',
  localField: '_id',
  foreignField: 'folder',
});


export const GalleryFolder = mongoose.model('GalleryFolder', galleryFolderSchema);

const galleryImageSchema = new mongoose.Schema(
  {
    publishedAt: { type: Date, default: null },
    notificationPending: {type:Boolean,default:false,select:false},
    notifiedAt: {type:Date,default:null,select:false},
    folder: { type: mongoose.Schema.Types.ObjectId, ref: 'GalleryFolder', required: true, index: true },
    imageUrl: { type: String, required: true },
    caption: optionalLocalizedString(),
    description: optionalLocalizedString(),
    tags: [{ type: String, trim: true }],
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
    order: { type: Number, default: 0, min: 0, max: 9999 },
  },
  { timestamps: true }
);

export const GalleryImage = mongoose.model('GalleryImage', galleryImageSchema);
