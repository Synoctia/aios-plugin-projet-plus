"""Contrôle du paquet après la réécriture de VERSION par le socle."""
from pathlib import Path
import runpy
import tempfile
import unittest

outil = runpy.run_path(str(Path(__file__).resolve().parents[1] / "installer.py"))
nom = outil["PP"]


class Catalogue(unittest.TestCase):
    def test_version_socle(self):
        attendu = outil["paquet"](nom)
        version = attendu["VERSION"].removesuffix(b"\n")
        with tempfile.TemporaryDirectory() as dossier:
            racine = Path(dossier).resolve()
            outil["deposer"](racine, {nom: attendu})
            plugin = racine / nom
            for fin in (b"\n", b"\r\n"):
                (plugin / "VERSION").write_bytes(version + fin)
                self.assertEqual(outil["paquet"](nom, plugin), attendu)
            for incorrect in (version, version + b"\r\n\r\n", b"9.9.9\r\n"):
                (plugin / "VERSION").write_bytes(incorrect)
                with self.assertRaisesRegex(ValueError, "VERSION"):
                    outil["paquet"](nom, plugin)
            (plugin / "VERSION").write_bytes(version + b"\r\n")
            (plugin / "routes.js").write_bytes(attendu["routes.js"] + b"\r\n")
            with self.assertRaisesRegex(ValueError, "routes.js"):
                outil["paquet"](nom, plugin)


if __name__ == "__main__":
    unittest.main()
