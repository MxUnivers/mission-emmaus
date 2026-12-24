# Déploiement Mission Emmaüs

## API

Prérequis Node.js 22 ou ultérieur, MongoDB, Redis et un compte ImageKit. Le service SMTP est nécessaire pour les envois et les liens de confirmation.

1. Copier `.env.example` vers `.env` et renseigner les valeurs de l’environnement cible. Garder ce fichier hors de Git et des images.
2. Définir `MONGO_URI`, un `JWT_SECRET` aléatoire propre à cet environnement, `FRONTEND_URL` avec les origines autorisées séparées par des virgules, et `PUBLIC_SITE_URL` avec l’URL publique du site.
3. Renseigner `REDIS_URL`, les trois variables `IMAGEKIT_*`, puis `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` et `MAIL_FROM`. La clé privée ImageKit reste côté API.
4. Vérifier la capacité MongoDB et sauvegarder la base avant de préparer les collections et index.

~~~sh
npm ci
npm test
npm run db:prepare
npm run seed
npm start
~~~

`db:prepare` crée les collections et index manquants. Le seed conserve les documents existants et initialise les collections vides à partir de données de démonstration. Pour créer un premier administrateur, définir `SEED_ADMIN_EMAIL` et `SEED_ADMIN_PASSWORD` avant le seed. Les vidéos de démonstration ne sont pas importées. Ajouter vos vidéos autorisées depuis l’administration.

Le seed complet utilise les fichiers de démonstration du dossier voisin `mission-emmaus-web`. Conserver les deux projets côte à côte lors de son exécution. Ne pas utiliser le seed destructif en production.

L’API expose `/api/health` pour la santé du processus et `/api/ready` pour la présence des collections. Si le quota MongoDB empêche leur création, corriger la capacité du cluster avant le déploiement complet. Le mode facultatif `ALLOW_PARTIAL_DATABASE=true` permet de démarrer avec les collections existantes, suspend l’envoi des e-mails et laisse `/api/ready` en erreur 503. Les fonctionnalités qui nécessitent les collections absentes restent indisponibles.

Le conteneur se construit avec `docker build -t mission-emmaus-api .` depuis ce dossier. Fournir les variables à l’exécution. Pour les notifications en direct, autoriser les flux HTTP longs vers `/api/notifications/stream` et désactiver la mise en tampon de ce chemin sur le proxy.

## Site

Dans `mission-emmaus-web`, définir `VITE_API_URL` avec l’URL publique de l’API avant la compilation.

~~~sh
npm ci
npm run build
~~~

Publier le contenu de `out/` sur l’hébergement statique. Configurer les routes de l’application pour renvoyer `index.html`. Les variables Vite sont intégrées à la compilation.

## Administration

Se connecter avec un compte administrateur. Les menus permettent de gérer les pages et leurs langues, les paramètres du site, les comptes, messages, demandes, abonnés, programmes, communautés, événements, vidéos et galeries. Une galerie accepte au maximum dix photos et peut être liée à un événement. Les fichiers et médias sont envoyés à ImageKit.

Les notifications de contact sont envoyées aux comptes de gestion actifs ayant leurs notifications e-mail activées. Les abonnements à la newsletter nécessitent une confirmation par e-mail. Les publications alimentent les notifications des utilisateurs connectés et les envois aux abonnés confirmés. Le worker SMTP réessaie les envois en échec.
