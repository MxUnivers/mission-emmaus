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

Pour ajouter uniquement les bannières absentes à une collection `pagecontents` existante, lancer `npm run seed:banners`. Les bannières déjà présentes sont conservées.

Pour lister les bases et collections visibles avec `MONGO_URI`, lancer `npm run db:inventory`. Cette commande lit uniquement les noms et n’affiche aucun document ni identifiant de connexion.

L’API expose `/api/health` pour la santé du processus et `/api/ready` pour les collections et Redis. En production, Redis doit être configuré et connecté, avec les paramètres SMTP et ImageKit renseignés. Cet état vérifie la configuration de ces deux services, sans effectuer d’envoi ni de téléversement. Si le quota MongoDB empêche la création des collections, corriger la capacité du cluster avant le déploiement complet. Le mode facultatif `ALLOW_PARTIAL_DATABASE=true` permet de démarrer avec les collections existantes, suspend l’envoi des e-mails et laisse `/api/ready` en erreur 503. Les fonctionnalités qui nécessitent les collections absentes restent indisponibles.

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

## Vérifications locales

`npm run test:integration` lance un MongoDB et un serveur SMTP temporaires sur la boucle locale. Le premier lancement télécharge un binaire MongoDB volumineux. Un binaire compatible déjà installé peut être indiqué avec `MONGOMS_SYSTEM_BINARY`.

Depuis le dossier du site, `npm run test:ui` vérifie les parcours administrateur dans Chrome ou Chromium sur écran mobile et ordinateur. Les dépendances des deux projets doivent être installées côte à côte. Définir `CHROME_PATH` si le navigateur n’est pas dans un emplacement courant. Les tests utilisent une base temporaire locale et bloquent les requêtes du navigateur vers les domaines externes.
