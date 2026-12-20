import mongoose from 'mongoose';
import { SUPPORTED_LANGS } from './helpers/i18n.js';

/**
 * Chaîne d'interface (UI) administrable.
 * Remplace le fichier frontend `translations.js` : tout est servi depuis l'API.
 *
 * Ex : { namespace: 'nav', key: 'home', values: { fr: 'Accueil', en: 'Home', ... } }
 * Clé unique : namespace + key.
 * GET /api/translations?lang=fr -> reconstruit l'objet imbriqué { nav: { home: 'Accueil' }, ... }
 */
const translationSchema = new mongoose.Schema(
  {
    namespace: { type: String, required: true, trim: true, index: true }, // nav, hero, sections, common, footer, about, contact, events, programs, communities, videos, gallery, login, register, admin, language
    key: { type: String, required: true, trim: true }, // ex "home", "hero.welcome", "about.valuesList.love.title"
    values: {
      type: new mongoose.Schema(
        Object.fromEntries(SUPPORTED_LANGS.map((l) => [l, { type: String, default: '' }])),
        { _id: false }
      ),
      required: true,
    },
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

translationSchema.index({ namespace: 1, key: 1 }, { unique: true });

export const Translation = mongoose.model('Translation', translationSchema);
