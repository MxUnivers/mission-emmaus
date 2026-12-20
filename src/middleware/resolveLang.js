import { SUPPORTED_LANGS, DEFAULT_LANG } from '../models/helpers/i18n.js';

/**
 * Lit la langue depuis ?lang=, header Accept-Language ou défaut.
 * - ?lang=fr|en|de|zh|es|it|pt -> langue résolue (string résolue dans les réponses)
 * - ?lang=raw (ou all) -> objet brut { fr, en, ... } pour l'admin
 * Accessible via req.lang
 */
export function resolveLang(req, _res, next) {
  const q = String(req.query.lang || '').toLowerCase();
  if (q === 'raw' || q === 'all') {
    req.lang = 'raw';
    return next();
  }
  if (SUPPORTED_LANGS.includes(q)) {
    req.lang = q;
    return next();
  }
  const header = String(req.headers['accept-language'] || '').slice(0, 2).toLowerCase();
  req.lang = SUPPORTED_LANGS.includes(header) ? header : DEFAULT_LANG;
  next();
}
