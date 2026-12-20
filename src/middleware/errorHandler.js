export function errorHandler(err, _req, res, _next) {
  console.error(err);
  if (err?.name === 'ValidationError') {
    return res.status(400).json({ message: 'Données invalides', errors: err.errors });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ message: 'Doublon (clé unique déjà existante)', fields: err.keyValue });
  }
  if (err?.name === 'CastError') {
    return res.status(400).json({ message: 'Identifiant invalide' });
  }
  res.status(err?.status || 500).json({ message: err?.message || 'Erreur serveur' });
}

export function notFound(_req, res) {
  res.status(404).json({ message: 'Route introuvable' });
}
