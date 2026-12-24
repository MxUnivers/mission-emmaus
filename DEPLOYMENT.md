# Déploiement Mission Emmaüs

## API

Prérequis Node.js 22 ou ultérieur, MongoDB, Redis et un compte ImageKit. Le service SMTP est nécessaire pour les envois et les liens de confirmation.

1. Copier `.env.example` vers `.env` et renseigner les valeurs de l’environnement cible. Garder ce fichier hors de Git et des images.
2. Définir `MONGO_URI`, un `JWT_SECRET` aléatoire propre à cet environnement, `FRONTEND_URL` avec les origines autorisées séparées par des virgules, et `PUBLIC_SITE_URL` avec l’URL publique du site.
3. Renseigner `REDIS_URL`, les trois variables `IMAGEKIT_*`, puis `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` et `MAIL_FROM`. La clé privée ImageKit reste côté API.
   Le nom `SMTP_PASS` est également accepté pour le mot de passe SMTP. `SMTP_PASSWORD` est prioritaire si les deux sont définis.
4. Vérifier la capacité MongoDB et sauvegarder la base avant de préparer les collections et index.

Après la préparation, `npm run deployment:check` vérifie les collections, le PING Redis, l’authentification SMTP et l’accès API ImageKit. La commande ne crée aucun document, n’envoie aucun e-mail et ne téléverse aucun fichier. Un code de sortie non nul signale un problème. `EXPECTED_MONGO_DB` permet de vérifier le nom de la base cible.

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

Pour ajouter les traductions manquantes à la collection existante sans modifier les textes administrés, lancer `npm run seed:translations`.
Pour limiter l’ajout à un espace précis, utiliser par exemple `npm run seed:translations -- --namespace=engagement`.

## Déploiement avec Docker Compose

Les dossiers `mission-emmaus-api` et `mission-emmaus-web` doivent être voisins. Le fichier `compose.yaml` démarre l’API, Redis sur le réseau interne et Nginx pour le site et le proxy `/api/`. MongoDB reste le service défini par `MONGO_URI`.

Dans `.env` côté API, renseigner les variables décrites plus haut, `PUBLIC_SITE_URL` avec l’URL HTTPS publique du site sans barre finale et `REDIS_PASSWORD` avec un secret aléatoire hexadécimal. Le port HTTP est lié à `127.0.0.1:8080` par défaut. `WEB_PORT` permet de le modifier. Configurer un mandataire HTTPS devant ce port. Celui-ci doit écraser les en-têtes `X-Forwarded-For` fournis par le client et autoriser les flux longs sans mise en tampon sur `/api/notifications/stream`. Régler `COMPOSE_TRUST_PROXY_HOPS=2` si ce mandataire est le seul intermédiaire devant Nginx. La valeur par défaut `1` convient lorsque Nginx reçoit directement les requêtes.

Préparer les collections MongoDB après correction du quota, puis lancer depuis le dossier API

~~~sh
npm run db:prepare
docker compose config --quiet
docker compose up --build -d
docker compose exec api npm run deployment:check
docker compose ps
~~~

`deployment:check` examine les variables de `.env`. Avec Compose, Redis est créé par le fichier et `REDIS_URL` est remplacé dans le conteneur. Pour contrôler le Redis de Compose après démarrage, lancer `docker compose exec api npm run deployment:check`. Le test de disponibilité de l’API empêche le démarrage de Nginx tant que les collections et Redis ne sont pas prêts.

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
