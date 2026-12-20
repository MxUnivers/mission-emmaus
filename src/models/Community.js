import mongoose from 'mongoose';
import { requiredLocalizedString, optionalLocalizedString } from './helpers/i18n.js';

const communitySchema = new mongoose.Schema(
  {
    name: requiredLocalizedString(),
    description: optionalLocalizedString(),
    leader: { type: String, default: '', trim: true },
    day: optionalLocalizedString(),
    time: { type: String, default: '' }, // ex "15:00 - 17:00"
    image: { type: String, default: '' },
    tags: [{ type: String, trim: true }],
    registrationEnabled: { type: Boolean, default: true },
    socialLinks: {
      facebook: { type: String, default: '' },
      instagram: { type: String, default: '' },
      whatsapp: { type: String, default: '' },
      youtube: { type: String, default: '' },
    },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
    order: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Community = mongoose.model('Community', communitySchema);
