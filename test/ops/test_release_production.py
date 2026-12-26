"""Vérifie le retour arrière sans appeler Podman ni un service distant."""
import contextlib
import importlib.util
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import MagicMock, patch


SPEC = importlib.util.spec_from_file_location(
    "release_production", Path(__file__).resolve().parents[2] / "deploy" / "release-production.py"
)
release = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(release)
IDENT = "r20261226180000-12345678"
STAGE = "emmaus-stage-" + IDENT
ROLLBACK = "emmaus-rollback-" + IDENT


class ReleaseTests(unittest.TestCase):
    def exercise(self, failure=None):
        calls, checks = [], []

        def podman(*args, **_kwargs):
            calls.append(args)
            if args[0] == "port":
                return "0.0.0.0:5019"
            if args[0] == "ps":
                return STAGE if failure == "collision" else "emmaus\nemmaus-redis"
            if failure == "stage-run" and args[0] == "run" and STAGE in args:
                raise RuntimeError("Démarrage du candidat impossible.")
            return ""

        def inspect(name):
            if name == STAGE:
                return {"Config": {"Labels": {"io.emmaus.release": IDENT}}}
            return {"State": {"Status": "running"}, "Config": {"Env": [
                "MONGO_URI=mongodb://test", "JWT_SECRET=test", "REDIS_URL=redis://test"
            ]}}

        def check(port, _ident):
            checks.append(port)
            if failure == "stage" and port != 5019 or failure == "live" and port == 5019:
                raise RuntimeError("Contrôle en échec.")

        sock = MagicMock()
        sock.__enter__.return_value.getsockname.return_value = ("127.0.0.1", 32123)
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "src").mkdir()
            (root / "src" / "test.js").write_text("test", encoding="utf-8")
            previous = Path.cwd()
            try:
                os.chdir(root)
                digest = release.fingerprint(root)
                with patch.object(release, "podman", side_effect=podman), \
                     patch.object(release, "inspect", side_effect=inspect), \
                     patch.object(release, "check", side_effect=check), \
                     patch.object(release.socket, "socket", return_value=sock), \
                     patch.object(sys, "argv", ["release", IDENT, digest]), \
                     contextlib.redirect_stdout(__import__("io").StringIO()):
                    if failure:
                        with self.assertRaises(RuntimeError):
                            release.main()
                    else:
                        release.main()
            finally:
                os.chdir(previous)
        return calls, checks

    def test_success_preserves_previous_container(self):
        calls, checks = self.exercise()
        self.assertIn(("rename", "emmaus", ROLLBACK), calls)
        self.assertIn(("rm", "-f", STAGE), calls)
        self.assertTrue(any(c[:2] == ("exec", "emmaus") for c in calls))
        self.assertEqual(checks[-2:], [5019, 5019])
        self.assertNotIn(("rm", "-f", "emmaus"), calls)

    def test_failed_stage_keeps_live_service(self):
        for failure in ("stage", "stage-run", "collision"):
            with self.subTest(failure=failure):
                calls, _ = self.exercise(failure)
                self.assertFalse(any(c[0] in ("stop", "rename") for c in calls))
                if failure != "collision":
                    self.assertIn(("rm", "-f", STAGE), calls)

    def test_failed_live_check_restores_previous_container(self):
        calls, _ = self.exercise("live")
        self.assertIn(("rm", "-f", "emmaus"), calls)
        self.assertIn(("rename", ROLLBACK, "emmaus"), calls)
        self.assertIn(("start", "emmaus"), calls)


if __name__ == "__main__":
    unittest.main()
