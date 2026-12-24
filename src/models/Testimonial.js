
import mongoose from 'mongoose';
import { requiredLocalizedString, optionalLocalizedString } from './helpers/i18n.js';

const testimonialSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    role: optionalLocalizedString(),
    content: requiredLocalizedString(),
    avatar: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Testimonial = mongoose.model('Testimonial', testimonialSchema);
