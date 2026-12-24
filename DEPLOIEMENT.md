Oui, je vois l'erreur. **Tu as utilisé `localhost/monapp-api:latest`, qui était seulement un nom d'exemple.** L'image `emmaus` n'existe donc pas encore. Podman essaie de la télécharger depuis un registre `localhost`, d'où l'erreur TLS.

On va faire proprement pour **Home Revelation** avec le port `5019`.

## 1. Vérifier le projet

Tu es déjà dans :

scp A:\pres\urielle\joyce-africa-shop\jumia-ecommerce-app-api\jumia-ecommerce-app-api.zip root@186.240.147.223:/home/apps\emmaus

```bash
cd /home/apps/emmaus
```

Commence par :

```bash
ls -lah
```

Puis :

```bash
cat package.json
```

Et :

```bash
grep -RniE "listen|process\.env\.PORT|PORT" \
server.js app.js package.json \
--exclude-dir=node_modules 2>/dev/null
```

Cela permettra de confirmer que l'application écoute bien sur `5000`.

---

## 2. Créer le Dockerfile

Si c'est bien une application Node.js :

```bash
nano Dockerfile
```

Mets :

```dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci --omit=dev --force

COPY . .

ENV NODE_ENV=production
ENV PORT=5000

EXPOSE 5000

CMD ["node", "server.js"]
```

⚠️ Si ton fichier de démarrage n'est pas `server.js`, on changera la dernière ligne après avoir vu ton `package.json`.

---

## 3. Créer `.dockerignore`

```bash
nano .dockerignore
```

Mets :

```text
node_modules
npm-debug.log
.git
.gitignore
.env
.env.*
*.log
backups
*.zip
coverage
```

---

## 4. Construire la bonne image

C'est ici que ton erreur précédente se corrige.

```bash
podman build --no-cache -t emmaus:latest .
```

Puis vérifie :

```bash
podman images | grep emmaus
```

Tu dois voir quelque chose comme :

```text
localhost/emmaus   latest
```

---

# 5. Lancer le conteneur

Maintenant, **pas `monapp-api`**.

Utilise :

```bash
podman run -d \
  --replace \
  --name emmaus \
  --env-file .env \
  -p 5019:5000 \
  -e NODE_ENV=production \
  -e PORT=5000 \
  localhost/emmaus:latest
```

Vérifie :

```bash
podman ps --filter name=emmaus
```

---

# 6. Vérifier les logs

```bash
podman logs --tail 100 emmaus
```

Puis :

```bash
sudo ss -tulpn | grep 5019
```

Et :

```bash
curl -I http://127.0.0.1:5019
```

Si tu obtiens un `404`, ce n'est pas forcément un problème. Cela peut simplement vouloir dire que ton API n'a pas de route `/`.

---

# 7. Configuration Nginx

Tu as déjà commencé :

```bash
sudo nano /etc/nginx/sites-available/emmaus.joyce-africa-shop.com
```

Mets :

```nginx
server {
    listen 80;
    listen [::]:80;

    server_name emmaus.joyce-africa-shop.com;

    location / {
        proxy_pass http://127.0.0.1:5019;

        proxy_http_version 1.1;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";

        proxy_read_timeout 60s;
        proxy_send_timeout 60s;
    }
}
```

Enregistre.

---

# 8. Activer le domaine

```bash
sudo ln -sf \
/etc/nginx/sites-available/emmaus.joyce-africa-shop.com \
/etc/nginx/sites-enabled/emmaus.joyce-africa-shop.com
```

Puis :

```bash
sudo nginx -t
```

Tu dois obtenir :

```text
syntax is ok
test is successful
```

Puis :

```bash
sudo systemctl reload nginx
```

---

# 9. Vérifier le DNS

Le domaine :

```text
shop.joyce-africa-emmaus.com
```

doit pointer vers l'IP de ton VPS.

Vérifie :

```bash
getent hosts emmaus.joyce-africa-shop.com
```

---

# 10. Tester HTTP

```bash
curl -I http://emmaus.joyce-africa-shop.com
```

Si le backend fonctionne, tu devrais retrouver la réponse Express.

---

# 11. Installer HTTPS

Seulement après que HTTP fonctionne :

```bash
sudo certbot --nginx -d emmaus.joyce-africa-shop.com
```

Puis :

```bash

```

```bash
sudo systemctl reload nginx
```

Et enfin :

```bash
curl -I https://emmaus.joyce-africa-shop.com
```

---

## Ton mapping sera donc

```text
Home Revelation
      │
      ▼
Node.js :5000
      │
      ▼
Podman
      │
      └── VPS :5019
             │
             ▼
           Nginx
             │
             ▼
HTTPS :443
             │
             ▼
emmaus.joyce-africa-emmaus.com
```

Et tes applications restent séparées :

```text
5019 → cigouvia-api
5019 → crmftp-api
5019 → emmaus
```

### Pour l'instant, fais d'abord ces 3 commandes

```bash
cd /home/apps/emmaus
```

```bash
ls -lah
```

```bash
cat package.json
```

**Envoie-moi le `package.json`** avant le `podman build` : je veux vérifier la commande de démarrage (`server.js`, `app.js`, `npm start`, etc.) pour ne pas construire une image incorrecte.

Application: Jouman

ID de l'application
303be31b53c90b0135eb217dfb134c056334fcbcb9fc1c03744b9ca4e20f70cc
C'est la seule fois où l'ID de l'application est accessible. Copiez-le et stockez-le en toute sécurité.

Clé secrète
ca19949ab6bff2c39aea5c2c2f94fd03f8c185bcb056fc108cb743a6a53e6528
C'est la seule fois où le secret de l'application est accessible. Copiez-le et stockez-le en toute sécurité.

URL de retour
https://urielle-group-job.net

Application: Joyce Africa Shop

ID de l'application
416df52373866be36b1aea496dae37b910556253287c30303f6482ab84e4a5cb
C'est la seule fois où l'ID de l'application est accessible. Copiez-le et stockez-le en toute sécurité.

Clé secrète
30c7553a5773f980e06ab45dcc93af44b746f9021e32a2a6e8f50517b0c28a18
C'est la seule fois où le secret de l'application est accessible. Copiez-le et stockez-le en toute sécurité.

URL de retour
https://joyce-africa-shop.com

jeko_89a3579ff137373c9185d543b077ac16b72f215adfd04b38f55af3ac8d6ba942
