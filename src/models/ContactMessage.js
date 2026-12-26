import mongoose from 'mongoose';
import { optionalLocalizedString } from './helpers/i18n.js';

const messageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, default: '' },
    subject: { type: String, default: '' },
    message: { type: String, required: true },
    imageUrl: { type: String, default: '' },
    notificationPending: {type:Boolean,default:true,select:false},
    status: { type: String, enum: ['new', 'replied', 'archived'], default: 'new', index: true },
    adminReply: { type: String, default: '' },
    // Sujet/réponse traduisibles si besoin (optionnel, rempli par l'admin)
    subjectI18n: optionalLocalizedString(),
    adminReplyI18n: optionalLocalizedString(),
  },
  { timestamps: true }
);

messageSchema.index({createdAt:-1});

export const ContactMessage = mongoose.model('ContactMessage', messageSchema);
