# ImageKit

1. Ouvrir [les clés API ImageKit](https://imagekit.io/dashboard/developer/api-keys).
2. Copier la clé privée du compte. Une clé avec accès en écriture à la médiathèque est nécessaire.
3. Dans le fichier `.env` du serveur, ajouter la ligne suivante en remplaçant la valeur.

```dotenv
IMAGEKIT_PRIVATE_KEY=private_VOTRE_CLE_IMAGEKIT
```

La valeur ci-dessus est un exemple. Ne jamais placer la clé privée dans le frontend, dans une variable `VITE_`, ni dans Git. Cette intégration serveur utilise uniquement la clé privée. La clé publique et l’URL endpoint sont disponibles dans le tableau de bord si une autre intégration les demande.

Redéployer le backend pour recharger le fichier d’environnement et publier le frontend mis à jour. Dans la gestion des vidéos, choisir « Envoyer une vidéo vers ImageKit », puis enregistrer.

Les images JPG, PNG, GIF et WebP sont envoyées via `POST /api/uploads/image` (10 Mo maximum). Le point d’accès `POST /api/uploads/file` accepte aussi PDF, MP4 et WebM (25 Mo maximum). Les deux demandent une session valide et un champ multipart `file`.

Pour intégrer un sélecteur de documents au frontend, appeler `uploadFile(file)` depuis `src/api/apis/uploadApi.ts`. Le résultat contient `url` et `public_id`. Enregistrer l’URL dans le formulaire concerné.

Les fichiers envoyés sont destinés à une diffusion publique. Éviter les documents confidentiels.
