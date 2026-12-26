
import mongoose from 'mongoose';
import { requiredLocalizedString, optionalLocalizedString } from './helpers/i18n.js';
import { youTubeThumbnail, getYouTubeId } from '../utils/media.js';

const videoSchema = new mongoose.Schema(
  {
    title: requiredLocalizedString(),
    description: optionalLocalizedString(),
    category: { type: String, default: 'Prédication', trim: true },
    // LIEN de la vidéo (YouTube recommandé : le lecteur + la miniature du site l'exigent)
    videoUrl: {
      type: String,
      required: [true, 'Le lien de la vidéo est requis'],
      validate: {
        validator: (v) => /^https?:\/\/.+/.test(v || ''),
        message: 'Le lien de la vidéo doit être une URL http(s) valide',
      },
    },
    // Miniature : auto-remplie depuis le lien YouTube si laissée vide
    thumbnail: { type: String, default: '' },
    tags: [{ type: String, trim: true }],
    isExclusive: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
    date: { type: Date, default: Date.now },
    publishedAt: { type: Date, default: null },
    notificationPending: {type:Boolean,default:false,select:false},
    notifiedAt: {type:Date,default:null,select:false},
    order: { type: Number, default: 100, min: 0, max: 9999 },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Miniature automatique : si vide et lien YouTube -> img.youtube.com
videoSchema.pre('save', function () {
  if (!this.thumbnail && getYouTubeId(this.videoUrl)) {
    this.thumbnail = youTubeThumbnail(this.videoUrl);
  }
});

// Miniature automatique sur PUT/PATCH admin aussi (findOneAndUpdate bypass pre-save)
videoSchema.pre('findOneAndUpdate', function () {
  const update = this.getUpdate() || {};
  const url = update.videoUrl || update.$set?.videoUrl;
  const thumb = update.thumbnail ?? update.$set?.thumbnail;
  if (url && !thumb && getYouTubeId(url)) {
    this.setUpdate({ ...update, thumbnail: youTubeThumbnail(url) });
  }
});

export const Video = mongoose.model('Video', videoSchema);
