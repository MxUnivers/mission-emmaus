import { Schema } from 'mongoose';

/**
 * Langues supportées par l'application (identiques au frontend translations.js)
 * fr, en, de, zh, es, it, pt
 */
export const SUPPORTED_LANGS = ['fr', 'en', 'de', 'zh', 'es', 'it', 'pt'];
export const DEFAULT_LANG = 'fr';

/**
 * Sous-schéma "chaîne traduite".
 * En base on stocke un objet { fr, en, de, ... }.
 * À la lecture (?lang=fr) on résout vers une simple string avec fallback fr -> en -> première dispo.
 *
 * Usage : title: localizedString(true)
 */
export function localizedString(required = false) {
  const shape = {};
  for (const l of SUPPORTED_LANGS) shape[l] = { type: String, trim: true };
  const def = {
    type: new Schema(shape, { _id: false }),
    required: required ? [true, 'Traduction requise (au minimum fr)'] : false,
  };
  if (required) {
    def.validate = {
      validator(v) {
        if (!v || typeof v !== 'object') return false;
        return Boolean((v.fr && String(v.fr).trim()) || (v.en && String(v.en).trim()));
      },
      message: 'Au minimum la version fr (ou en) est requise.',
    };
  }
  return def;
}

/** Version optionnelle courte */
export const optionalLocalizedString = () => localizedString(false);
export const requiredLocalizedString = () => localizedString(true);

/**
 * Résout un objet traduit vers une string pour une langue donnée.
 * @param {object|string|null} value - ex { fr: 'Bonjour', en: 'Hello' }
 * @param {string} lang - ex 'en'
 */
export function pickLocale(value, lang = DEFAULT_LANG) {
  if (value == null) return value;
  if (typeof value === 'string') return value;
  if (typeof value !== 'object') return value;
  if (value[lang] && String(value[lang]).trim() !== '') return value[lang];
  if (value[DEFAULT_LANG] && String(value[DEFAULT_LANG]).trim() !== '') return value[DEFAULT_LANG];
  if (value.en && String(value.en).trim() !== '') return value.en;
  for (const l of SUPPORTED_LANGS) {
    if (value[l] && String(value[l]).trim() !== '') return value[l];
  }
  return '';
}

/**
 * Résout récursivement tous les champs traduits d'un document Mongoose/POJO.
 * - Si ?lang=raw (ou pas de lang) : retourne l'objet brut { fr, en, ... } pour l'admin.
 * - Sinon : remplace chaque { fr, en... } détecté par la string résolue.
 * - Les instances de classes (Date, ObjectId, Buffer...) sont laissées intactes
 *   pour que la sérialisation JSON les convertisse correctement.
 */
function isPlainObject(v) {
  if (!v || typeof v !== 'object') return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

export function resolveDoc(doc, lang) {
  if (!lang || lang === 'raw' || lang === 'all') return doc;
  if (Array.isArray(doc)) return doc.map((d) => resolveDoc(d, lang));
  if (isPlainObject(doc)) {
    // Détecte un objet traduit : au moins une clé de langue + que des strings/null
    const keys = Object.keys(doc);
    const isTranslatedObj =
      keys.length > 0 &&
      keys.every((k) => SUPPORTED_LANGS.includes(k)) &&
      keys.every((k) => doc[k] == null || typeof doc[k] === 'string');
    if (isTranslatedObj) return pickLocale(doc, lang);
    const out = Array.isArray(doc) ? [] : {};
    for (const [k, v] of Object.entries(doc)) {
      if (k === '_id' || k === '__v') {
        out[k] = v;
        continue;
      }
      out[k] = resolveDoc(v, lang);
    }
    return out;
  }
  return doc;
}

/** Normalise l'entrée admin : accepte string ("titre") -> { fr: "titre" } */
export function normalizeInput(value) {
  if (typeof value === 'string') return { fr: value };
  return value;
}
