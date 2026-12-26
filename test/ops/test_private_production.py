"""Vérifie que le contrôle privé ne remplace aucun service de référence."""
import contextlib
import importlib.util
import io
import os
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import MagicMock, patch

spec = importlib.util.spec_from_file_location(
    "private_production", Path(__file__).resolve().parents[2] / "deploy" / "verify-private-production.py"
)
verify = importlib.util.module_from_spec(spec)
spec.loader.exec_module(verify)
IDENT = "r20261226180000-12345678"
STAGE = "emmaus-verify-api-" + IDENT
CACHE = "emmaus-verify-redis-" + IDENT


class PrivateVerificationTests(unittest.TestCase):
    def exercise(self, fail=False):
        calls, containers = [], {}

        def inspect(name):
            if name == "emmaus":
                return {"State": {"Status": "running"}, "Config": {"Env": [
                    "MONGO_URI=mongodb://test", "JWT_SECRET=test", "REDIS_URL=redis://live"
                ]}}
            if name == "emmaus-redis":
                return {"State": {"Status": "running"}, "Image": "redis-image"}
            if name not in containers:
                raise RuntimeError("Absent")
            return {"Config": {"Labels": {"io.emmaus.verify": IDENT}}}

        def podman(*args, **kwargs):
            calls.append(args)
            if args[0] == "run":
                name = args[args.index("--name") + 1]
                containers[name] = True
                if name == STAGE:
                    env = Path(args[args.index("--env-file") + 1]).read_text()
                    self.assertIn("REDIS_URL=redis://" + CACHE + ":6379/0", env)
                    self.assertNotIn("REDIS_URL=redis://live", env)
                    self.assertIn("--read-only", args)
                    self.assertIn("127.0.0.1:", next(a for a in args if a.startswith("127.0.0.1:"))[:10])
            if args[:2] == ("rm", "-f"):
                containers.pop(args[2], None)
            return ""

        sock = MagicMock()
        sock.__enter__.return_value.getsockname.return_value = ("127.0.0.1", 32123)
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "src").mkdir()
            (root / "src" / "test.js").write_text("test", encoding="utf-8")
            previous = Path.cwd()
            try:
                os.chdir(root)
                digest = verify.release.fingerprint(root)
                with patch.object(verify.release, "podman", side_effect=podman), \
                     patch.object(verify.release, "inspect", side_effect=inspect), \
                     patch.object(verify.release, "check", side_effect=RuntimeError("Échec") if fail else None), \
                     patch.object(verify, "verify_stream"), patch.object(verify, "verify_services"), \
                     patch.object(verify.socket, "socket", return_value=sock), \
                     patch.object(sys, "argv", ["verify", IDENT, digest]), contextlib.redirect_stdout(io.StringIO()):
                    if fail:
                        with self.assertRaises(RuntimeError):
                            verify.main()
                    else:
                        verify.main()
            finally:
                os.chdir(previous)
        self.assertFalse(containers)
        self.assertIn(("rm", "-f", STAGE), calls)
        self.assertIn(("rm", "-f", CACHE), calls)
        self.assertFalse(any(c[0] in ("stop", "rename", "start") for c in calls))

    def test_success_and_failure_clean_up_only_private_resources(self):
        for fail in (False, True):
            with self.subTest(fail=fail):
                self.exercise(fail)

    def test_services_report_status_without_revealing_output(self):
        good = "\n".join(name + " : OK · vérifié" for name in ("MongoDB", "Redis", "SMTP", "ImageKit"))
        with patch.object(verify.subprocess, "run", return_value=SimpleNamespace(returncode=0, stdout=good)), \
             contextlib.redirect_stdout(io.StringIO()):
            verify.verify_services(STAGE)
        with patch.object(verify.subprocess, "run", return_value=SimpleNamespace(returncode=1, stdout="SMTP : À corriger · secret")):
            with self.assertRaisesRegex(RuntimeError, "Services à vérifier") as error:
                verify.verify_services(STAGE)
            self.assertNotIn("secret", str(error.exception))


if __name__ == "__main__":
    unittest.main()
