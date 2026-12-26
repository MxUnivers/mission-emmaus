# Déploiement Mission Emmaüs

## API

Prérequis Node.js 22 ou ultérieur, MongoDB, Redis et un compte ImageKit. Le service SMTP est nécessaire pour les envois et les liens de confirmation.

1. Copier `.env.example` vers `.env` et renseigner les valeurs de l’environnement cible. Garder ce fichier hors de Git et des images.
2. Définir `MONGO_URI`, un `JWT_SECRET` aléatoire propre à cet environnement, `FRONTEND_URL` avec les origines autorisées séparées par des virgules, et `PUBLIC_SITE_URL` avec l’URL publique du site.
   Pour autoriser plusieurs sites, définir `CORS_ORIGINS=https://mission-emmaus.org,https://www.mission-emmaus.org` avec les origines exactes, sans chemin. `CORS_ORIGINS` est prioritaire sur `FRONTEND_URL` et fonctionne aussi avec Compose. `PUBLIC_SITE_URL` reste l’URL canonique des liens envoyés par e-mail.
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

Définir `EXPECTED_MONGO_DB` avec le nom de la base cible avant le seed en production. Cette variable est également requise pour `seed:banners`, `seed:sections` et `seed:existing`. Le seed s’arrête si le nom de la base diffère.

Les exemples d’événements, programmes, communautés, galeries et témoignages sont masqués après l’initialisation. Vérifier leurs informations avant de les publier depuis l’administration. Les exemples d’événements utilisent des dates relatives au jour du seed et doivent être remplacés par les dates réelles.

Si le quota empêche de créer des collections, définir `EXPECTED_MONGO_DB` avec le nom de la base cible et lancer `npm run db:prepare -- --existing-only` pour préparer les index des seules collections déjà présentes. Les collections manquantes sont signalées et restent à créer après correction du quota.

Le seed complet utilise les fichiers de démonstration du dossier voisin `mission-emmaus-web`. Conserver les deux projets côte à côte lors de son exécution. Ne pas utiliser le seed destructif en production.

Pour ajouter uniquement les bannières absentes à une collection `pagecontents` existante, lancer `npm run seed:banners`. Les bannières déjà présentes sont conservées.

Pour préparer la section Face-à-face en brouillon et rendre administrables les blocs Contact et Communautés déjà traduits, définir `EXPECTED_MONGO_DB` avec le nom de la base cible puis lancer `npm run seed:sections`. Les textes administrés restent inchangés. Le texte proposé pour Face-à-face peut être corrigé et publié depuis l’administration.

Pour lister les bases et collections visibles avec `MONGO_URI`, lancer `npm run db:inventory`. Cette commande lit uniquement les noms et n’affiche aucun document ni identifiant de connexion.

Pour contrôler la base Emmaüs configurée dans `MONGO_URI`, lancer `node deploy/audit-production-content.mjs`. Le contrôle lit les collections existantes sans les créer. Il indique les blocs manquants ou en brouillon, les traductions incomplètes, les priorités et limites des médias, les paramètres et les états agrégés des comptes et courriels. Il n’affiche aucune adresse ni aucun mot de passe.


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

Le conteneur se construit avec `docker build -t mission-emmaus-api .` depuis ce dossier. Fournir les variables à l’exécution. Pour les notifications et les mises à jour du contenu, autoriser les flux HTTP longs vers `/api/notifications/stream` et `/api/content/stream` et désactiver leur mise en tampon sur le proxy.

## Site

Dans `mission-emmaus-web`, définir `VITE_API_URL` avec l’URL publique de l’API avant la compilation.

~~~sh
npm ci
npm run build
~~~

Publier le contenu de `out/` sur l’hébergement statique. Configurer les routes de l’application pour renvoyer `index.html`. Les variables Vite sont intégrées à la compilation.

## Administration

### Administration locale temporaire

Cette interface utilise la base `emmaus` configurée dans `.env`. Les modifications enregistrées affectent immédiatement cette base. L’API locale écoute uniquement sur la boucle locale et ne lance aucun worker d’envoi d’e-mails. Certaines fonctions restent indisponibles tant que les collections MongoDB manquantes ne sont pas créées.

Depuis le dossier API

~~~powershell
node .\deploy\local-admin-preview.mjs
~~~

Depuis le dossier web, dans un autre terminal

~~~powershell
$env:VITE_API_URL='http://127.0.0.1:5501'
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
~~~

Ouvrir `http://127.0.0.1:5173/login` puis accéder à `http://127.0.0.1:5173/admin`. Utiliser un compte de gestion existant. Arrêter les deux commandes avec Ctrl+C à la fin de la session. Cette interface dépend des deux processus locaux.

Les illustrations CC0 importées et leurs sources figurent dans `deploy/editorial-assets/manifest.json`. La commande `node .\deploy\editorial-import.mjs --prepare` prépare les fichiers. `--apply` utilise le compte configuré et l’API locale pour modifier la base. Ce dernier mode est réservé à un import volontaire.

Se connecter avec un compte administrateur. Les menus permettent de gérer les pages et leurs langues, les paramètres du site, les comptes, messages, demandes, abonnés, programmes, communautés, événements, vidéos et galeries. Une galerie accepte au maximum dix photos et peut être liée à un événement. Les fichiers et médias sont envoyés à ImageKit.

Dans « Contenus des pages », ouvrir « Sections des pages » pour modifier directement l’histoire, la vision, la mission, les valeurs et le Face-à-face. Cette dernière section apparaît sur la page À propos une fois enregistrée et publiée. Les éléments de liste acceptent une image téléversée vers ImageKit.

Les champs complémentaires de chaque bloc s’affichent avec leur section. Pour retirer les boutons proposés par défaut, cocher « Utiliser uniquement les actions renseignées dans ce bloc » et laisser les actions concernées vides.

Les notifications de contact sont envoyées aux comptes de gestion actifs ayant leurs notifications e-mail activées. Les abonnements à la newsletter nécessitent une confirmation par e-mail. Les publications alimentent les notifications des utilisateurs connectés et les envois aux abonnés confirmés. Le worker SMTP réessaie les envois en échec.

Les listes d’administration se mettent à jour à la réception des changements Redis. Les événements contiennent seulement le nom de la liste et sont filtrés selon le rôle. Après une reconnexion, les listes sont rechargées en conservant les formulaires ouverts.

Les pages publiques ouvertes reçoivent aussi les noms des contenus à actualiser. Le flux ne contient aucune donnée de compte ou de contact. Après une reconnexion, la page recharge les contenus visibles. Si le flux est indisponible, une actualisation est tentée au retour sur la fenêtre et toutes les minutes lorsque celle-ci est visible.

### Préparation locale des archives

Après avoir compilé le site voisin avec `npm run build`, lancer `node deploy/prepare-release.mjs` depuis le dossier API. Les archives et leur manifeste SHA-256 sont créés dans `deploy/local-releases/`. Cette commande ne publie rien et n’inclut pas les fichiers `.env`.

Les scénarios de retour arrière sont vérifiés sans Podman avec `python -B -m unittest discover -s test/ops -p "test_*.py"`.

Sur l’hôte de production, après extraction de l’archive API vérifiée, `python3 deploy/verify-private-production.py <identifiant> <apiSourceSha256>` contrôle la nouvelle API sur une adresse de boucle locale. Les écritures HTTP sont refusées, le worker de courrier est arrêté et Redis utilise un réseau temporaire isolé. Le contrôle vérifie aussi l’authentification SMTP et l’accès ImageKit, sans envoyer de message ni téléverser de fichier. Le conteneur public reste en place. Les ressources temporaires sont supprimées après le contrôle.

Depuis Windows, `./deploy/verify-release-private.ps1 -Release <identifiant>` vérifie aussi l’empreinte de l’archive, transfère cette archive vers un répertoire temporaire marqué sur l’hôte et lance le contrôle privé. La commande retire ensuite ce répertoire. Elle ne publie aucune version.

### Ordre des médias

`node deploy/audit-public-media.mjs` contrôle les images déjà publiques par requêtes HEAD sur une liste d’hébergeurs autorisés. Le relevé indique les ressources à vérifier sans télécharger les images ni modifier la base. Une réponse valide confirme l’accès HTTP et le type d’image.

Dans **Paramètres du site**, les flèches de la section **Ordre des médias sur l’accueil** déplacent les sections Galeries, Vidéos et Événements. Enregistrer pour appliquer l’ordre sur la page d’accueil. Une section sans contenu publié reste masquée.

Dans les fiches de galerie, de vidéo et d’événement, une valeur d’ordre plus petite donne une priorité plus élevée. Dans une galerie, les flèches permettent aussi de déplacer chaque photo. Cliquer sur une photo ouvre la visionneuse. Les boutons précédent et suivant, les flèches du clavier et le glissement tactile permettent de parcourir les photos. La touche Échap ferme la visionneuse.

La cloche de l’administration signale aussi les nouveaux contacts aux responsables dont les notifications sont activées. Un clic ouvre le message concerné. Les visiteurs n’ont pas accès à ces notifications.

Un administrateur peut créer ou associer un compte depuis la fiche d’un abonné confirmé. Une invitation permet au nouvel utilisateur de choisir son mot de passe. Le lien est valable sept jours et ne peut être utilisé qu’une fois. Une nouvelle invitation peut être demandée après cinq minutes.

Le journal d’accès Nginx omet les paramètres d’URL. Configurer également le mandataire HTTPS et l’hébergeur pour masquer les paramètres sensibles dans leurs journaux. Le site retire le jeton d’activation de la barre d’adresse après ouverture du lien.

## Vérifications locales

`npm run test:integration` lance un MongoDB et un serveur SMTP temporaires sur la boucle locale. Le premier lancement télécharge un binaire MongoDB volumineux. Un binaire compatible déjà installé peut être indiqué avec `MONGOMS_SYSTEM_BINARY`.

Depuis le dossier du site, `npm run test:ui` vérifie les parcours administrateur dans Chrome ou Chromium sur écran mobile et ordinateur. Les dépendances des deux projets doivent être installées côte à côte. Définir `CHROME_PATH` si le navigateur n’est pas dans un emplacement courant. Les tests utilisent une base temporaire locale et bloquent les requêtes du navigateur vers les domaines externes.

Depuis le dossier API, `npm run test:docker` construit et vérifie la pile Compose avec MongoDB, Redis et un récepteur SMTP locaux. Deux instances API vérifient la diffusion des notifications via Redis. Le test utilise un projet Docker isolé et supprime ses conteneurs et volumes à la fin. Il peut télécharger les images de base. Aucun accès de production n’est utilisé.
