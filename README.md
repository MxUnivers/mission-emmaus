# Mission Emmaüs

Site React et interface d’administration de Mission Emmaüs. L’application utilise l’API Express/MongoDB du dossier voisin.

## Développement

~~~sh
npm ci
cp .env.example .env
npm run dev
~~~

Renseigner `VITE_API_URL` dans `.env` avec l’URL de l’API. Pour la mise en production, définir cette variable avant `npm run build` et publier `out/` avec une redirection des routes vers `index.html`.

Voir [le guide de déploiement de l’API](../mission-emmaus-api/DEPLOYMENT.md) pour MongoDB, Redis, ImageKit, SMTP et le seed.
