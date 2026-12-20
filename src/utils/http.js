import { resolveDoc, normalizeInput } from '../models/helpers/i18n.js';

/** Envoie un doc Mongoose résolu selon req.lang */
export function sendLocalized(res, data, req, status = 200) {
  const plain = Array.isArray(data)
    ? data.map((d) => (d?.toObject ? d.toObject() : d))
    : data?.toObject
      ? data.toObject()
      : data;
  return res.status(status).json(resolveDoc(plain, req.lang));
}

/** Pagination générique : ?page=1&limit=20&search=... */
export function getPagination(req, defaults = { page: 1, limit: 20 }) {
  const page = Math.max(1, parseInt(req.query.page, 10) || defaults.page);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || defaults.limit));
  return { page, limit, skip: (page - 1) * limit };
}

export function paginated(res, { items, total, page, limit }, req) {
  return res.json({
    data: resolveDoc(
      items.map((d) => (d?.toObject ? d.toObject() : d)),
      req.lang
    ),
    pagination: { total, page, limit, pages: Math.ceil(total / limit) || 1 },
  });
}

/** Normalise les champs traduits d'un body (string -> { fr }) pour une liste de clés */
export function normalizeBody(body, keys) {
  const out = { ...body };
  for (const k of keys) {
    if (k in out) out[k] = normalizeInput(out[k]);
  }
  return out;
}
