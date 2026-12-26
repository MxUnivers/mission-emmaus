
import mongoose from 'mongoose';
import { requiredLocalizedString, optionalLocalizedString } from './helpers/i18n.js';

const eventSchema = new mongoose.Schema(
  {
    title: requiredLocalizedString(),
    description: optionalLocalizedString(),
    program: optionalLocalizedString(),
    location: optionalLocalizedString(),
    image: { type: String, default: '' },
    videoUrl: { type: String, default: '' },
    tags: [{ type: String, trim: true }],
    isExclusive: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
    date: { type: Date, required: true },
    startTime: { type: String, default: '' }, // HH:mm
    endTime: { type: String, default: '' },
    category: { type: String, default: 'culte', trim: true },
    publishedAt: { type: Date, default: null },
    notificationPending: {type:Boolean,default:false,select:false},
    notifiedAt: {type:Date,default:null,select:false},
    order: { type: Number, default: 100, min: 0, max: 9999 },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

eventSchema.index({ date: 1 });
eventSchema.index({ isPublished: 1 });

export const Event = mongoose.model('Event', eventSchema);
