export function errorHandler(err, _req, res, _next) {
  console.error(err);
  if(/cannot create a new collection|collections of [0-9]+/i.test(err?.message || '')) {
    return res.status(503).json({message:'Capacité MongoDB insuffisante. Contactez l’administrateur.'});
  }
  if (err?.name === 'ValidationError') {
    return res.status(400).json({ message: 'Données invalides', errors: err.errors });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ message: 'Doublon (clé unique déjà existante)', fields: err.keyValue });
  }
  if (err?.name === 'CastError') {
    return res.status(400).json({ message: 'Identifiant invalide' });
  }
  const status=err?.status>=400 && err.status<500 ? err.status : 500;
  res.status(status).json({message:status===500?'Erreur serveur.':err.message || 'Requête invalide.'});
}

export function notFound(_req, res) {
  res.status(404).json({ message: 'Route introuvable' });
}
