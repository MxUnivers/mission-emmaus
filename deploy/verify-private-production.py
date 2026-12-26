"""Vérifie une archive sur l’hôte de production sans remplacer le service public."""
import importlib.util
import os
from pathlib import Path
import re
import socket
import subprocess
import sys
import tempfile
from urllib.request import Request, urlopen

spec = importlib.util.spec_from_file_location("release", Path(__file__).with_name("release-production.py"))
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)

# Le serveur de contrôle n’exécute pas le worker SMTP et refuse toute écriture HTTP.
READ_ONLY = """
import express from 'express';
import {env} from './src/config/env.js';
import {connectDB,checkCollections} from './src/config/db.js';
import {createApp} from './src/app.js';
import {connectRedis} from './src/services/redis.js';
await connectDB(env.mongoUri);
const app=createApp();
app.locals.missingCollections=await checkCollections();
if(app.locals.missingCollections.length)throw Error('Collections manquantes');
await connectRedis();
const guard=express();
guard.use((req,res,next)=>['GET','HEAD','OPTIONS'].includes(req.method)?next():res.sendStatus(405));
guard.use(app);
guard.listen(env.port);
"""


def verify_stream(port):
    with urlopen(Request("http://127.0.0.1:" + str(port) + "/api/content/stream"), timeout=8) as response:
        if response.headers.get_content_type() != "text/event-stream":
            raise RuntimeError("Flux public invalide.")
        lines = [response.readline() for _ in range(4)]
        if b'data: {"resource":"*"}\n' not in lines:
            raise RuntimeError("Initialisation du flux public absente.")


def verify_services(container):
    # La commande vérifie SMTP sans envoyer de message et ImageKit sans téléverser de fichier.
    result = subprocess.run(["podman", "exec", container, "node", "src/ops/check-deployment.js"],
                            capture_output=True, text=True, timeout=90)
    names = ("MongoDB", "Redis", "SMTP", "ImageKit")
    failed = [name for name in names if not re.search(r"(?m)^" + name + r" : OK ·", result.stdout)]
    if result.returncode or failed:
        raise RuntimeError("Services à vérifier : " + (", ".join(failed) or "contrôle indisponible") + ".")
    print("MongoDB, Redis, SMTP et ImageKit vérifiés sans envoi ni téléversement.")


def main():
    if len(sys.argv) != 3 or not re.fullmatch(r"r[0-9]{14}-[a-f0-9]{8}", sys.argv[1]) or not re.fullmatch(r"[a-f0-9]{64}", sys.argv[2]):
        raise RuntimeError("Paramètres de vérification invalides.")
    ident, expected = sys.argv[1:]
    root = Path.cwd()
    if release.fingerprint(root) != expected:
        raise RuntimeError("Empreinte du code incorrecte.")
    podman, inspect = release.podman, release.inspect
    live, redis = inspect("emmaus"), inspect("emmaus-redis")
    if any(item["State"]["Status"] != "running" for item in (live, redis)):
        raise RuntimeError("Les services de référence doivent être actifs.")
    redis_image = redis.get("Image")
    if not redis_image:
        raise RuntimeError("Image Redis de référence absente.")
    env = dict(item.split("=", 1) for item in live["Config"]["Env"] if "=" in item)
    if not all(env.get(key) for key in ("MONGO_URI", "JWT_SECRET", "REDIS_URL")):
        raise RuntimeError("Configuration de référence incomplète.")
    if any(any(c in value for c in ("\n", "\r", "\0")) for value in env.values()):
        raise RuntimeError("Configuration incompatible.")
    for key in ("PATH", "HOME", "HOSTNAME", "NODE_VERSION", "YARN_VERSION"):
        env.pop(key, None)

    stage, cache, network = ("emmaus-verify-" + name + "-" + ident for name in ("api", "redis", "net"))
    image = "localhost/emmaus:verify-" + ident
    if (set(podman("ps", "--all", "--format", "{{.Names}}").splitlines()) & {stage, cache} or
            network in podman("network", "ls", "--format", "{{.Name}}").splitlines() or
            image in podman("images", "--format", "{{.Repository}}:{{.Tag}}").splitlines()):
        raise RuntimeError("Un nom de vérification existe déjà.")

    label = "io.emmaus.verify=" + ident
    built = network_created = False
    with tempfile.TemporaryDirectory(prefix="emmaus-private-verify-") as private:
        env["REDIS_URL"] = "redis://" + cache + ":6379/0"
        env["PORT"] = "5000"
        envfile = Path(private) / "runtime.env"
        fd = os.open(envfile, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            handle.write("".join(key + "=" + value + "\n" for key, value in env.items()))
        try:
            with (Path(private) / "build.log").open("w", encoding="utf-8") as log:
                podman("build", "--label", label, "-t", image, ".", cwd=root, output=log)
            built = True
            podman("network", "create", "--internal", "--label", label, network)
            network_created = True
            podman("run", "-d", "--name", cache, "--label", label, "--network", network,
                   "--read-only", "--tmpfs", "/data", redis_image, "redis-server", "--save", "", "--appendonly", "no")
            with socket.socket() as sock:
                sock.bind(("127.0.0.1", 0))
                port = sock.getsockname()[1]
            podman("run", "-d", "--name", stage, "--label", label, "--network", "emmaus-net", "--network", network,
                   "--read-only", "--tmpfs", "/tmp", "-p", "127.0.0.1:" + str(port) + ":5000", "--env-file", str(envfile),
                   "--entrypoint", "node", image, "--input-type=module", "-e", READ_ONLY)
            release.check(port, ident)
            verify_stream(port)
            verify_services(stage)
            print("API privée vérifiée avec MongoDB en lecture seule et Redis isolé. Site public inchangé.")
        finally:
            for name in (stage, cache):
                try:
                    item = inspect(name)
                except RuntimeError:
                    continue
                if (item.get("Config", {}).get("Labels") or {}).get("io.emmaus.verify") == ident:
                    podman("rm", "-f", name)
            if network_created:
                podman("network", "rm", network)
            if built:
                podman("image", "rm", image)


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print("Vérification interrompue : " + (str(error) if isinstance(error, RuntimeError) else type(error).__name__), file=sys.stderr)
        sys.exit(1)
