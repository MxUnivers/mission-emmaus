# Déploiement — dossier `deploy` portable

## ♻️ Réutiliser ce dossier dans n'importe quel projet
Ce dossier `deploy` est **autonome et portable**. Pour l'utiliser sur un autre backend :

1. **Copie** le dossier `deploy` **à l'intérieur du backend** de ton projet
   (ex. `mon-autre-projet/mon-backend/deploy`).
2. Ouvre `deploy/deploy.config.ps1` et adapte :
   - `$SshHost`, `$SshUser`, `$SshPort`, `$RemoteDir` (chemin sur le serveur) ;
   - `$ImageName`, `$ContainerName`, `$PortMap`, `$AppPort` (réglages Podman du projet).
3. (Recommandé) lance **`setup-ssh-key.cmd`** une fois pour le zéro-mot-de-passe.
4. Double-clique sur **`deploy-backend.cmd`**.

Par défaut, le script déploie le **dossier parent** de `deploy` (donc ton backend),
et il **exclut le dossier `deploy` lui-même** de l'envoi (ton mot de passe reste chez toi).
Pour forcer un autre dossier source, définis `$LocalDir` dans `deploy.config.ps1`.

---



## ⭐ Étape 0 (une seule fois) : ne plus taper de mot de passe

Windows utilise **OpenSSH**, qui **ne peut pas** lire un mot de passe depuis un fichier :
tant qu'on est en mot de passe, il le **redemandera** à chaque fois. La solution propre =
une **clé SSH**, à installer **une seule fois** :

1. Double-clique sur **`deploy\setup-ssh-key.cmd`**.
2. Il crée une clé (quand il demande *« Enter passphrase »*, appuie **2 fois sur Entrée** — aucune phrase).
3. Il installe la clé sur le serveur : **tape ton mot de passe SSH cette unique fois**.
4. C'est fini : **tous les déploiements suivants se font sans mot de passe.**

> ⚠️ Si tu as vu « Permission denied », c'est que le **mot de passe était incorrect**
> (ou que le serveur refuse la connexion root par mot de passe). Il faut un mot de passe
> qui marche pour réussir cette étape 0.

> 💡 Après l'étape 0, remets un `#` devant la ligne `$SshPassword` dans `deploy.config.ps1`
> (elle ne sert plus).

---

## 🔵 Backend (une seule commande)

Dans un terminal, à la racine du projet :

```powershell
powershell -ExecutionPolicy Bypass -File .\deploy\deploy-backend.ps1
```

Au **1er lancement**, le script demande :
- l'hôte SSH (IP ou domaine du serveur),
- l'utilisateur SSH,
- le port (22 par défaut),
- le chemin du backend sur le serveur (ex. `/home/USER/joyce-africa-shop-api`),
- le nom pm2 (`joyce-africa-shop-api` par défaut).

Il propose d'enregistrer ces réglages dans `deploy/deploy.config.ps1` (⚠️ **sans le mot de passe**).
Le **mot de passe SSH est redemandé à chaque déploiement** (jamais stocké).

Ensuite le script :
1. zippe le backend **sans** `node_modules` ni `.env` (les secrets du serveur ne sont jamais écrasés) ;
2. envoie le zip en SSH ;
3. le dézippe par-dessus le code sur le serveur ;
4. (option) `npm install` si `package.json` a changé ;
5. `pm2 restart` (ou `pm2 start index.js` si l'app n'existe pas encore).

### Pré-requis
- **Poste Windows** : `ssh`/`scp` (intégrés à Windows 10/11) **ou** PuTTY (`pscp`/`plink`).
  - Avec PuTTY installé → mot de passe saisi **une seule fois**.
  - Sans PuTTY (OpenSSH) → mot de passe demandé **2 fois** (envoi puis exécution).
- **Serveur** : `node`, `pm2` et `unzip` installés.

### 💡 Astuce (recommandé) : sans mot de passe
Configure une **clé SSH** (`ssh-keygen` puis `ssh-copy-id USER@HOTE`). Ensuite le script ne
demande plus rien : le déploiement devient totalement automatique.

---

## 🟢 Frontend (Vite)
Le frontend ne s'upload pas fichier par fichier : il se **compile** puis on envoie le dossier `build/`.

```powershell
cd joyce-africa-shop-web
npm run build
```
Puis téléverser le contenu de `joyce-africa-shop-web/build/` vers l'emplacement servi par l'hébergeur
(là où est servi https://joyce-africa-shop.com).
