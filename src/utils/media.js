/**
 * Utilitaires médias : extraction d'ID YouTube + miniature dérivée.
 * Le frontend attend des LIENS YouTube (lecteur = embed, vignette = img.youtube.com).
 */

/** Extrait l'ID YouTube depuis watch (v=), youtu.be, /embed/, /shorts/. Retourne null sinon. */
export function getYouTubeId(url) {
  if (!url || typeof url !== 'string') return null;
  const m =
    url.match(/[?&]v=([\w-]{6,})/) ||
    url.match(/youtu\.be\/([\w-]{6,})/) ||
    url.match(/\/embed\/([\w-]{6,})/) ||
    url.match(/\/shorts\/([\w-]{6,})/);
  return m ? m[1] : null;
}

/** Miniature HD dérivée d'un lien YouTube (null si lien non-YouTube). */
export function youTubeThumbnail(url) {
  const id = getYouTubeId(url);
  return id ? `https://img.youtube.com/vi/${id}/mqdefault.jpg` : null;
}

/** URL d'embed pour le lecteur frontend. */
export function youTubeEmbed(url) {
  const id = getYouTubeId(url);
  return id ? `https://www.youtube.com/embed/${id}` : url;
}

// ---------- Réseaux sociaux (settings) ----------

/** Champs sociaux gérés depuis l'admin (footer + contact + page pasteur les affichent). */
export const SOCIAL_FIELDS = ['facebook', 'instagram', 'youtube', 'twitter', 'x', 'tiktok'];

/**
 * Normalise un lien social saisi par l'admin :
 * - '' (vide) -> '' : le réseau est masqué côté public (footer en conditionnel)
 * - 'facebook.com/x' -> 'https://facebook.com/x' (schéma auto-ajouté)
 */
export function normalizeSocialUrl(value) {
  const s = String(value ?? '').trim();
  if (!s) return '';
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

/** URL http(s) valide avec un nom d'hôte contenant un point. */
export function isValidUrl(value) {
  return /^https?:\/\/[^\s/$.?#]+\.[^\s]*$/i.test(String(value || ''));
}

/** Numéro WhatsApp : chiffres, espaces, +, -, (, ), . uniquement (le frontend construit le lien wa.me). */
export function isValidPhone(value) {
  const s = String(value ?? '').trim();
  return s === '' || /^[+\d][\d\s().-]*$/.test(s);
}
