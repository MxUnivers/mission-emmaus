"""Reprise contrôlée du service Emmaüs sur le serveur Podman.

Utilisation sur le serveur avec Python 3
  python3 - stage <identifiant>
  python3 - promote <identifiant>

Le mode stage ne lance aucun worker de courrier. Le mode promote conserve
le conteneur précédent et une copie privée de son fichier de configuration.
"""
import json
import os
import re
import secrets
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

ROOT = Path("/home/apps/emmaus-releases")
CANONICAL_ENV = Path("/home/apps/emmaus/.env")
IMAGE = "localhost/emmaus:latest"
LIVE = "emmaus"
REDIS = "emmaus-redis"

def podman(*args):
    result = subprocess.run(["podman", *args], capture_output=True, text=True)
    if result.returncode:
        raise RuntimeError("Échec Podman " + args[0] + " (" + str(result.returncode) + ")")
    return result.stdout

def inspect(name):
    return json.loads(podman("inspect", name))[0]

def environment(container):
    return dict(item.split("=", 1) for item in container["Config"]["Env"] if "=" in item)

def private_write(path, content):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(content)

def http(base, path, origin=None):
    headers = {"Origin": origin} if origin else {}
    with urlopen(Request(base + path, headers=headers), timeout=8) as response:
        return json.load(response), response.headers

def check(port):
    base = "http://127.0.0.1:" + str(port)
    for _ in range(60):
        try:
            ready, _ = http(base, "/api/ready")
            if ready.get("ready"):
                break
        except (HTTPError, URLError, TimeoutError, ValueError):
            pass
        time.sleep(2)
    else:
        raise RuntimeError("API non prête.")
    for origin in ("https://mission-emmaus.org", "https://www.mission-emmaus.org"):
        _, headers = http(base, "/api/health", origin)
        if headers.get("Access-Control-Allow-Origin") != origin:
            raise RuntimeError("Origine CORS refusée.")
    programs, _ = http(base, "/api/programs?lang=fr")
    galleries, _ = http(base, "/api/gallery/folders?lang=fr")
    if not programs.get("data") or not galleries.get("data"):
        raise RuntimeError("Contenu public absent.")
    try:
        http(base, "/api/users")
        raise RuntimeError("Route administrateur accessible sans connexion.")
    except HTTPError as error:
        if error.code != 401:
            raise RuntimeError("Contrôle administrateur inattendu.")

def stage(release, ident):
    old = inspect(LIVE)
    if old["State"]["Status"] not in ("exited", "stopped", "created"):
        raise RuntimeError("Le service principal est déjà actif. Vérification manuelle requise.")
    redis = inspect(REDIS)
    redis_env = environment(redis)
    password = redis_env.get("REDIS_PASSWORD", "")
    if not password:
        raise RuntimeError("Configuration Redis absente.")
    original = environment(old)
    allowed = ("MONGO_URI", "JWT_SECRET", "JWT_EXPIRES_IN", "NODE_ENV", "PORT",
               "FRONTEND_URL", "DEFAULT_LANG", "MAIL_FROM", "RESEND_API_KEY",
               "CORS_ORIGINS", "PUBLIC_SITE_URL", "EXPECTED_MONGO_DB",
               "TRUST_PROXY_HOPS", "ALLOW_PARTIAL_DATABASE", "REDIS_URL")
    env = {k: v for k, v in original.items()
           if k in allowed or k.startswith(("IMAGEKIT_", "SMTP_", "SEED_ADMIN_"))}
    if not env.get("MONGO_URI") or not env.get("JWT_SECRET"):
        raise RuntimeError("Configuration de référence incomplète.")
    env.update({
        "NODE_ENV": "production", "PORT": "5000",
        "JWT_SECRET": secrets.token_hex(48),
        "REDIS_URL": "redis://:" + quote(password, safe="") + "@emmaus-redis:6379",
        "EXPECTED_MONGO_DB": "emmaus", "ALLOW_PARTIAL_DATABASE": "false",
        "FRONTEND_URL": "https://mission-emmaus.org",
        "PUBLIC_SITE_URL": "https://mission-emmaus.org",
        "CORS_ORIGINS": "https://mission-emmaus.org,https://www.mission-emmaus.org"
    })
    if any("\n" in v or "\r" in v or "\0" in v for v in env.values()):
        raise RuntimeError("Configuration incompatible avec un fichier d’environnement.")
    ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
    release.mkdir(mode=0o700)
    private_write(release / "runtime.env", "".join(k + "=" + v + "\n" for k, v in env.items()))
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    candidate = "emmaus-verify-" + ident
    redis_started = redis["State"]["Status"] != "running"
    created = False
    try:
        if redis_started:
            podman("start", REDIS)
        # Même application et mêmes contrôles que le serveur, sans worker SMTP.
        js = """
        import {env} from './src/config/env.js';
        import {connectDB,checkCollections} from './src/config/db.js';
        import {createApp} from './src/app.js';
        import {connectRedis} from './src/services/redis.js';
        const app=createApp();
        await connectDB(env.mongoUri);
        app.locals.missingCollections=await checkCollections();
        if(app.locals.missingCollections.length) throw Error('Collections manquantes');
        await connectRedis();
        app.listen(env.port);
        """
        podman("run", "-d", "--name", candidate, "--network", "emmaus-net",
               "-p", "127.0.0.1:" + str(port) + ":5000",
               "--env-file", str(release / "runtime.env"), "--entrypoint", "node",
               IMAGE, "--input-type=module", "-e", js)
        created = True
        check(port)
        private_write(release / "stage.json", json.dumps({
            "candidate": candidate, "port": port, "redis_started": redis_started
        }))
        print("Candidat privé prêt, API et CORS vérifiés.")
    except Exception:
        if created:
            podman("rm", "-f", candidate)
        if redis_started:
            try:
                podman("stop", REDIS)
            except RuntimeError:
                pass
        raise

def promote(release, ident):
    meta = json.loads((release / "stage.json").read_text(encoding="utf-8"))
    if meta["candidate"] != "emmaus-verify-" + ident:
        raise RuntimeError("Candidat inattendu.")
    check(meta["port"])
    if inspect(LIVE)["State"]["Status"] not in ("exited", "stopped", "created"):
        raise RuntimeError("Le service principal a changé depuis la vérification.")
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 5019))
    live_new = "emmaus-live-" + ident
    created = False
    try:
        podman("run", "-d", "--name", live_new, "--restart=always", "--network", "emmaus-net",
               "-p", "127.0.0.1:5019:5000", "--env-file", str(release / "runtime.env"), IMAGE)
        created = True
        check(5019)
    except Exception:
        if created:
            podman("rm", "-f", live_new)
        raise
    # Le conteneur historique et l’ancien .env sont conservés pour retour arrière.
    previous = release / "previous.env"
    if CANONICAL_ENV.exists():
        shutil.copyfile(CANONICAL_ENV, previous)
        os.chmod(previous, 0o600)
    tmp = CANONICAL_ENV.with_name(".env.next-" + ident)
    private_write(tmp, (release / "runtime.env").read_text(encoding="utf-8"))
    os.replace(tmp, CANONICAL_ENV)
    podman("rename", LIVE, "emmaus-rollback-" + ident)
    podman("rename", live_new, LIVE)
    podman("rm", "-f", meta["candidate"])
    print("API active sur le port 5019. Ancien conteneur conservé pour retour arrière.")

def main():
    if len(sys.argv) != 3 or sys.argv[1] not in ("stage", "promote"):
        raise RuntimeError("Mode invalide.")
    ident = sys.argv[2]
    if not re.fullmatch(r"[a-z0-9-]{12,64}", ident):
        raise RuntimeError("Identifiant de reprise invalide.")
    release = ROOT / ident
    if sys.argv[1] == "stage":
        stage(release, ident)
    else:
        promote(release, ident)

try:
    main()
except Exception as error:
    # Les erreurs des bibliothèques peuvent contenir des URL confidentielles.
    print("Reprise interrompue :", str(error) if isinstance(error, RuntimeError) else type(error).__name__,
          file=sys.stderr)
    sys.exit(1)
