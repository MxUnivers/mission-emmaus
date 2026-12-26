// Limite les bases accessibles par les outils d’administration locaux.
export function selectDatabase(uri, target) {
  if (!uri || !['emmaus','school_platform'].includes(target)) throw Error('Cible invalide.');
  const url = new URL(uri);
  if (url.pathname !== '/emmaus') throw Error('La connexion de référence doit cibler emmaus.');
  if (target === 'emmaus') return uri;
  // Atlas utilise admin comme source d’authentification pour cette connexion SRV.
  if (!url.searchParams.has('authSource')) url.searchParams.set('authSource', url.protocol === 'mongodb+srv:' ? 'admin' : 'emmaus');
  url.pathname = '/' + target;
  return url.toString();
}
