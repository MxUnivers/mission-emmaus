import mongoose from 'mongoose';
import { requiredLocalizedString, optionalLocalizedString } from './helpers/i18n.js';

/**
 * Contenu de page administrable — permet d'administrer TOUTES les pages
 * sans exception (home, about, contact, hero, histoire, vision, valeurs...).
 *
 * Exemples de `key` :
 *  - home.hero        (title, subtitle, verse, verseRef, image, ctaPrimary, ctaSecondary)
 *  - home.pastor      (bloc message pastoral de l'accueil)
 *  - home.cta         (bandeau bas de page)
 *  - about.history    (historyText1/2/3 -> content + content2 + content3)
 *  - about.vision / about.mission
 *  - about.pastor     (bio1/2/3)
 *  - about.goals      (liste -> items[])
 *  - about.values.<slug> (chaque valeur : love, word, community, service, mission, excellence)
 *  - contact.info / contact.map
 *  - footer.about
 *
 * Champs génériques + `extra` libre pour les listes (goalsList, values...).
 */
const pageContentSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, trim: true, index: true }, // ex "about.history"
    page: { type: String, required: true, index: true }, // ex "about", "home", "contact", "footer"
    section: { type: String, default: '' }, // ex "hero", "history", "vision"
    title: optionalLocalizedString(),
    subtitle: optionalLocalizedString(),
    content: optionalLocalizedString(), // texte principal (historyText1, bio1...)
    content2: optionalLocalizedString(),
    content3: optionalLocalizedString(),
    image: { type: String, default: '' },
    imageAlt: { type: String, default: '' },
    ctaLabel: optionalLocalizedString(),
    ctaLink: { type: String, default: '' },
    ctaLabel2: optionalLocalizedString(),
    ctaLink2: { type: String, default: '' },
    customActions: { type: Boolean, default: false },
    // Listes génériques (goalsList, valeurs...) : [{ title: {fr..}, text: {fr..}, icon }]
    items: [
      {
        icon: { type: String, default: '' },
        title: optionalLocalizedString(),
        text: optionalLocalizedString(),
        image: { type: String, default: '' },
      },
    ],
    attachments: [{label:optionalLocalizedString(),url:{type:String,required:true}}],
    order: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

pageContentSchema.index({ page: 1, order: 1 });

export const PageContent = mongoose.model('PageContent', pageContentSchema);
