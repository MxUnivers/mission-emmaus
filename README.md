# API Mission Emmaüs

API Express et Mongoose pour le site et l’administration. Le guide de configuration, de seed et de déploiement se trouve dans [DEPLOYMENT.md](DEPLOYMENT.md).

## Développement

~~~sh
npm ci
cp .env.example .env
npm run db:prepare
npm run seed
npm run dev
~~~

Renseigner les variables de `.env` avant de lancer ces commandes. Les tests s’exécutent avec `npm test` et n’utilisent pas la base de production.

## Principales routes

- `/api/auth` et `/api/account` pour la connexion et le profil
- `/api/pages` et `/api/settings` pour les contenus et paramètres
- `/api/events`, `/api/programs`, `/api/communities`, `/api/videos` et `/api/gallery` pour les publications
- `/api/messages`, `/api/community-registrations` et `/api/appointments` pour les demandes
- `/api/users`, `/api/newsletter` et `/api/notifications` pour les comptes et notifications

Les listes paginées acceptent `page` et `limit`. Les contenus traduits sont accessibles avec `lang=fr`, `en`, `de`, `zh`, `es`, `it` ou `pt`. Les écrans d’administration utilisent aussi `lang=raw` pour éditer les traductions.
