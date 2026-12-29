"""Contrôles du catalogue, de l’activation et des registres privés de Smarty."""
import json
import os
from pathlib import Path
import runpy
import subprocess
import tempfile
import unittest

outil = runpy.run_path(str(Path(__file__).resolve().parents[1] / "installer.py"))
nom = outil["PP"]


class Catalogue(unittest.TestCase):
    def test_interface(self):
        verifier = outil["verifier_interface"]
        with tempfile.TemporaryDirectory() as dossier:
            kit = Path(dossier).resolve()
            (kit / "server.js").touch()
            manifeste = kit / "PLUGIN.md"
            version = kit / "VERSION"
            manifeste.write_bytes(b"---\nname: interface\ncontrat: 1\n---\n")
            for v in ("1.2.1", "1.2.10", "1.3.0", "1.3.1", "1.3.2", "1.3.10"):
                with self.subTest(version=v):
                    version.write_bytes((v + "\r\n").encode())
                    verifier(kit)
            for v in ("", "1.2.0", "1.1.9", "1.4.0", "2.0.0", "1.3", "1.3.02", "1.3.2-rc.1", "1.3.2.1"):
                with self.subTest(version=v):
                    version.write_bytes(v.encode())
                    with self.assertRaisesRegex(ValueError, "Interface"):
                        verifier(kit)
            version.write_bytes(b"1.3.2\n")
            manifeste.write_bytes(b"---\r\ncontrat: 1-2\r\n---\r\n")
            verifier(kit)
            for champ in ("", "contrat: 2", "contrat: 1-0", "contrat: 1bis", "contrat: 1\ncontrat: 2"):
                with self.subTest(contrat=champ):
                    manifeste.write_bytes(f"---\n{champ}\n---\ncontrat: 1\n".encode())
                    with self.assertRaisesRegex(ValueError, "contrat"):
                        verifier(kit)

    def test_versions_windows(self):
        pp, sm = nom, outil["SM"]
        verifier = outil["verifier_duo_windows"]
        duo = {n: {"VERSION": (outil["ENTREES"][n]["version"] + "\n").encode()} for n in (pp, sm)}
        verifier(duo)
        verifier({pp: {"VERSION": b"0.22.0"}, sm: {"VERSION": b"0.10.1"}})
        verifier({pp: {"VERSION": b"0.21.0"}, sm: {"VERSION": b"0.10.1"}})
        verifier({pp: {"VERSION": b"0.20.0"}, sm: {"VERSION": b"0.10.1"}})
        verifier({pp: {"VERSION": b"0.18.3"}, sm: {"VERSION": b"0.10.1"}})
        verifier({pp: {"VERSION": b"0.18.2"}, sm: {"VERSION": b"0.10.1"}})
        verifier({pp: {"VERSION": b"0.18.1"}, sm: {"VERSION": b"0.10.1"}})
        precedente = {pp: {"VERSION": b"0.18.0"}, sm: {"VERSION": b"0.10.0"}}
        verifier(precedente)
        for nom_plugin in (pp, sm):
            with self.assertRaisesRegex(ValueError, "incompatibles"):
                verifier({**duo, nom_plugin: precedente[nom_plugin]})
        verifier({pp: {"VERSION": b"0.17.1\n"}})
        for plugin, ancien in ((pp, b"0.17.1\n"), (sm, b"0.9.0\n")):
            with self.assertRaisesRegex(ValueError, "incompatibles"):
                verifier({**duo, plugin: {"VERSION": ancien}})
        self.assertEqual(outil["version_catalogue"](sm, duo[sm]["VERSION"].strip() + b"\r\n"),
                         duo[sm]["VERSION"])

    def test_autorisation_smarty(self):
        # La même requête est rejouée après retrait de Smarty et changement
        # d'ACL, sans redémarrage du serveur ni modification des fiches.
        with tempfile.TemporaryDirectory() as dossier:
            root = Path(dossier).resolve()
            (root / ".git").mkdir()
            etat = root / outil["PRIVE"]
            if outil["WINDOWS"]:
                win = outil["win"]
                win.creer_prive(etat)
                uid = win.UID
            else:
                etat.mkdir(mode=0o700)
                uid = os.getuid()
            (etat / "verrous").mkdir(mode=0o700)
            (etat / "verrous/verrous.json").write_bytes(b'{"version":1,"projets":[]}')
            (etat / "smarty").mkdir(mode=0o700)
            registre = etat / "smarty/propositions.json"
            registre.write_bytes(b"{}")
            st = root.stat()
            cfg = dict(format=1, racine=str(root), uid=uid, identite=f"{st.st_dev}:{st.st_ino}",
                       port=51003, smarty=True)
            activation = etat / "activation.json"
            activation.write_text(json.dumps(cfg), encoding="utf-8")
            if not outil["WINDOWS"]:
                activation.chmod(0o600)

            def verifier(autorise):
                code = """
                const {autorisee}=require('./lib/instance');
                const req={socket:{localPort:51003},headers:{host:'localhost:51003'}};
                const oui=flag=>autorisee(process.argv[1],req,flag);
                console.log(JSON.stringify([oui(false),oui(true)]));
                """
                data = subprocess.check_output(["node", "-e", code, root], cwd=outil["BASE"], timeout=25)
                self.assertEqual(json.loads(data), [True, autorise])

            verifier(True)
            if outil["WINDOWS"]:
                lien = root / "autre.json"
                os.link(registre, lien)
                verifier(False)
                lien.unlink()
                for cible in (registre, registre.parent):
                    subprocess.run(["icacls", cible, "/grant", "*S-1-1-0:(R)"],
                                   check=True, stdout=subprocess.DEVNULL)
                    verifier(False)
                    subprocess.run(["icacls", cible, "/remove:g", "*S-1-1-0"],
                                   check=True, stdout=subprocess.DEVNULL)
                    verifier(True)
            cfg["smarty"] = False
            activation.write_text(json.dumps(cfg), encoding="utf-8")
            verifier(False)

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
