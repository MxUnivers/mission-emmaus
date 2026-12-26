import mongoose from 'mongoose';
import { requiredLocalizedString, optionalLocalizedString } from './helpers/i18n.js';

const programSchema = new mongoose.Schema(
  {
    title: requiredLocalizedString(),
    description: optionalLocalizedString(),
    location: optionalLocalizedString(),
    day: optionalLocalizedString(), // ex { fr: 'Dimanche', en: 'Sunday', ... }
    startTime: { type: String, default: '' },
    endTime: { type: String, default: '' },
    category: { type: String, default: 'culte', trim: true },
    image: { type: String, default: '' },
    imageCredit: { type: String, default: '', trim: true },
    imageSource: { type: String, default: '', trim: true, validate: v => !v || /^https:\/\//i.test(v) },
    appointmentEnabled: { type: Boolean, default: false },
    appointmentDuration: { type: Number, default: 30, min: 5, max: 240 },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
    order: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Program = mongoose.model('Program', programSchema);
