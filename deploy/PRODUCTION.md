# Production Fred & Poppée

## Configuration du serveur

Le fichier `/home/apps/fredetpoppee/.env` doit exister sur le serveur avant le déploiement. Le script le conserve et le transmet au conteneur avec Podman.

```dotenv
NODE_ENV=production
PORT=5000
MONGODB_URI=...
JWT_SECRET=...
IMAGEKIT_PRIVATE_KEY=...
EMAIL_USER=...
EMAIL_APP_PASSWORD=...
```

Créer un nouveau secret JWT aléatoire de 32 octets minimum. Le secret JWT ne doit jamais figurer dans les variables Vite. Récupérer la clé privée dans les options développeur d’ImageKit et la conserver uniquement sur le serveur. Les anciennes sessions doivent être renouvelées après déploiement.

## Déploiement

Vérifier que Bash, base64 et Podman sont installés sur le serveur. Depuis Windows, lancer `deploy/deploy-backend.cmd`. Le script construit l’image avec le Dockerfile et lance le conteneur sur le port configuré, ici 5017 vers 5000. Vérifier ensuite `podman ps` et `podman logs fredetpoppee` sur le serveur.

Le proxy HTTPS de `fredetpoppee.joyce-africa-shop.com` doit transmettre les requêtes vers `http://127.0.0.1:5017`, y compris OPTIONS. Vérifier la configuration du proxy si la réponse provient d’un autre service ou contient une redirection.

## Frontend

Définir `VITE_API_BASE_URL=https://fredetpoppee.joyce-africa-shop.com/api` dans l’environnement de compilation, retirer toute ancienne variable contenant un secret, puis exécuter `npm run build` et publier le frontend. Les origines https://fredetpoppee.com et https://www.fredetpoppee.com sont autorisées par l’API.

## Vérification CORS

```powershell
curl.exe -i -X OPTIONS "https://fredetpoppee.joyce-africa-shop.com/api/users/login" -H "Origin: https://fredetpoppee.com" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: content-type"
```

La réponse attendue est 204 avec `Access-Control-Allow-Origin: https://fredetpoppee.com`. Se reconnecter puis tester l’envoi d’une image depuis l’administration. Les images déjà hébergées sur Cloudinary restent à leur URL actuelle.

## Secrets existants

Le dépôt contient un fichier `.env` déjà suivi par Git. Vérifier son historique et révoquer les secrets qui auraient été exposés. Retirer ce fichier du suivi Git après sauvegarde et gérer les secrets uniquement sur le serveur. Vérifier également les anciennes variables Vite et les fichiers de configuration SSH.
