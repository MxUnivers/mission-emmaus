"""Déploie une archive vérifiée sur Podman avec contrôle privé et retour arrière."""
import hashlib
import json
import os
from pathlib import Path
import re
import socket
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


def podman(*args, cwd=None, output=None):
    result = subprocess.run(["podman", *args], cwd=cwd, stdout=output or subprocess.PIPE,
                            stderr=subprocess.STDOUT, text=True)
    if result.returncode:
        raise RuntimeError("Podman " + args[0] + " a échoué (" + str(result.returncode) + ").")
    return result.stdout


def inspect(name):
    return json.loads(podman("inspect", name))[0]


def fingerprint(root):
    digest = hashlib.sha256()
    for path in sorted((root / "src").rglob("*"), key=lambda p: p.relative_to(root).as_posix()):
        if path.is_file():
            content = hashlib.sha256(path.read_bytes()).hexdigest()
            digest.update((content + "  " + path.relative_to(root).as_posix() + "\n").encode())
    return digest.hexdigest()


def read(port, path, origin=None):
    headers = {"Origin": origin} if origin else {}
    with urlopen(Request("http://127.0.0.1:" + str(port) + path, headers=headers), timeout=8) as response:
        return json.load(response), response.headers


def check(port, ident):
    for _ in range(60):
        try:
            if read(port, "/api/ready")[0].get("ready"):
                break
        except (HTTPError, URLError, TimeoutError, ValueError):
            pass
        time.sleep(2)
    else:
        raise RuntimeError("API non prête.")
    for origin in ("https://mission-emmaus.org", "https://www.mission-emmaus.org"):
        _, headers = read(port, "/api/health", origin)
        if headers.get("Access-Control-Allow-Origin") != origin:
            raise RuntimeError("Origine CORS refusée.")
    suffix = "?limit=1&release=" + ident
    settings, _ = read(port, "/api/settings" + suffix)
    if sorted(settings.get("homeMediaOrder", [])) != ["events", "gallery", "videos"]:
        raise RuntimeError("Réglage des médias absent.")
    for endpoint in ("/api/events", "/api/videos", "/api/gallery/folders"):
        data, _ = read(port, endpoint + suffix)
        if not isinstance(data.get("data"), list):
            raise RuntimeError("Liste média invalide.")
    try:
        read(port, "/api/users")
        raise RuntimeError("Accès aux comptes sans authentification.")
    except HTTPError as error:
        if error.code != 401:
            raise RuntimeError("Contrôle des comptes inattendu.") from None


STAGE = """
import {env} from './src/config/env.js';
import {connectDB,checkCollections} from './src/config/db.js';
import {createApp} from './src/app.js';
import {connectRedis} from './src/services/redis.js';
const app=createApp();
await connectDB(env.mongoUri);
app.locals.missingCollections=await checkCollections();
if(app.locals.missingCollections.length)throw Error('Collections manquantes');
await connectRedis();
app.listen(env.port);
"""
INVALIDATE = """
import {createClient} from 'redis';
const client=createClient({url:process.env.REDIS_URL});
client.on('error',()=>{});
await client.connect();
await client.incr('emmaus:version');
await client.quit();
"""


def main():
    if len(sys.argv) != 3 or not re.fullmatch(r"[a-z0-9-]{12,64}", sys.argv[1]) or not re.fullmatch(r"[a-f0-9]{64}", sys.argv[2]):
        raise RuntimeError("Paramètres de publication invalides.")
    ident, expected = sys.argv[1:]
    root = Path.cwd()
    if fingerprint(root) != expected:
        raise RuntimeError("Empreinte du code incorrecte.")
    old = inspect("emmaus")
    if old["State"]["Status"] != "running" or ":5019" not in podman("port", "emmaus", "5000/tcp"):
        raise RuntimeError("Le service de référence a changé.")
    if inspect("emmaus-redis")["State"]["Status"] != "running":
        raise RuntimeError("Redis est arrêté.")
    env = dict(item.split("=", 1) for item in old["Config"]["Env"] if "=" in item)
    for key in ("PATH", "HOME", "HOSTNAME", "NODE_VERSION", "YARN_VERSION"):
        env.pop(key, None)
    if not all(env.get(key) for key in ("MONGO_URI", "JWT_SECRET", "REDIS_URL")):
        raise RuntimeError("Configuration du service incomplète.")
    if any(any(c in value for c in ("\n", "\r", "\0")) for value in env.values()):
        raise RuntimeError("Configuration incompatible.")
    image = "localhost/emmaus:release-" + ident
    candidate = "emmaus-stage-" + ident
    rollback = "emmaus-rollback-" + ident
    names = set(podman("ps", "--all", "--format", "{{.Names}}").splitlines())
    if candidate in names or rollback in names:
        raise RuntimeError("Un conteneur de cette publication existe déjà.")
    with tempfile.TemporaryDirectory(prefix="emmaus-release-") as private:
        envfile = Path(private) / "runtime.env"
        fd = os.open(envfile, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            handle.write("".join(key + "=" + value + "\n" for key, value in env.items()))
        with (root / "build.log").open("w", encoding="utf-8") as log:
            podman("build", "-t", image, ".", cwd=root, output=log)
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        staged = False
        try:
            podman("run", "-d", "--name", candidate, "--label", "io.emmaus.release=" + ident, "--network", "emmaus-net",
                   "-p", "127.0.0.1:" + str(port) + ":5000", "--env-file", str(envfile),
                   "--entrypoint", "node", image, "--input-type=module", "-e", STAGE)
            staged = True
            check(port, ident)
            print("Candidat privé prêt.")
        finally:
            if staged:
                podman("rm", "-f", candidate)
            else:
                try:
                    labels = inspect(candidate).get("Config", {}).get("Labels") or {}
                    if labels.get("io.emmaus.release") == ident:
                        podman("rm", "-f", candidate)
                except RuntimeError:
                    pass
        renamed = False
        try:
            podman("stop", "-t", "5", "emmaus")
            podman("rename", "emmaus", rollback)
            renamed = True
            podman("run", "-d", "--name", "emmaus", "--restart=always", "--network", "emmaus-net",
                   "-p", "5019:5000", "--env-file", str(envfile), image)
            check(5019, ident)
            podman("exec", "emmaus", "node", "--input-type=module", "-e", INVALIDATE)
            check(5019, ident)
        except Exception:
            if renamed:
                try:
                    podman("rm", "-f", "emmaus")
                except RuntimeError:
                    pass
                podman("rename", rollback, "emmaus")
                podman("start", "emmaus")
            else:
                podman("start", "emmaus")
            raise
    print("API publiée. Conteneur précédent conservé sous " + rollback + ".")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print("Publication interrompue : " + (str(error) if isinstance(error, RuntimeError) else type(error).__name__), file=sys.stderr)
        sys.exit(1)
