"""Projets+ et Smarty facultatif pour Linux et Windows natif. Toujours indiquer la racine AIOS explicitement."""
import argparse
from contextlib import ExitStack
import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import socket
import subprocess
import sys
import tempfile

BASE = Path(__file__).resolve().parent
WINDOWS = sys.platform == "win32"
if WINDOWS:
    sys.path.insert(0, str(BASE / "lib"))
    import windows_native as win
    sys.path.pop(0)
else:
    import fcntl

PP, SM = "projet-plus", "smarty"
LIEN = "../plugins/projet-plus/skills/creer-projet"
INDEX = ("skills/_index.md", "outbox/index.html")
PRIVE = ".git/projets-plus"


def exiger(ok, message):
    if not ok:
        raise ValueError(message)


def empreinte(data):
    return hashlib.sha256(data).hexdigest()


def direct(path, dossier=False):
    st = path.lstat()
    if WINDOWS:
        win.proprietaire(path)
    exiger(path.resolve(strict=True) == path and (WINDOWS or st.st_uid == os.getuid()) and
           (path.is_dir() if dossier else path.is_file() and st.st_nlink == 1),
           f"Propriétaire, type ou lien inattendu pour {path}")
    return path


def texte(path):
    return direct(path).read_text(encoding="utf-8")


def charger(path):
    return json.loads(texte(path).removeprefix("\ufeff"))


CAT = "plugins/catalogue.json"
ENTREES = {
    "projet-plus": {
        "nom": "projet-plus",
        "titre": "Projets+",
        "description": "Créer, piloter, archiver et restaurer des projets depuis le Pont.",
        "poids": "111 Ko",
        "depot": "Synoctia/aios-plugin-projet-plus",
        "version": "0.22.1",
        "signes": [],
        "requiert": [
            "interface"
        ]
    },
    "smarty": {
        "nom": "smarty",
        "titre": "Smarty",
        "description": "Discuter d’un projet et examiner les modifications proposées par un agent.",
        "poids": "26 Ko",
        "depot": "Synoctia/aios-plugin-smarty",
        "version": "0.10.1",
        "signes": [],
        "requiert": [
            "interface",
            "projet-plus"
        ]
    }
}


def version_catalogue(nom, data):
    # plugins.py réécrit VERSION en mode texte après extraction de l’archive.
    # N’accepter que la version publiée suivie d’une seule fin de ligne CRLF.
    version = ENTREES[nom]["version"].encode("ascii")
    return version + b"\n" if data == version + b"\r\n" else data


def paquet(nom, base=BASE):
    """Ne lire que les fichiers publiés. Le manifeste contrôle la copie, pas l'identité de l'auteur."""
    direct(base, True)
    manifest = direct(base / "empreintes.json").read_bytes()
    attendu = json.loads(manifest)
    exiger(isinstance(attendu, dict) and {"VERSION", "PLUGIN.md", "routes.js"} <= attendu.keys(),
           f"Manifeste incomplet pour {nom}")
    fichiers = {"empreintes.json": manifest}
    for cle, digest in attendu.items():
        exiger(re.fullmatch(r"[a-zA-Z0-9._/-]+", cle) and cle not in fichiers and
               not any(not part or part.startswith(".") or part == "data" for part in cle.split("/")),
               "Chemin inattendu dans le manifeste")
        data = direct(base / cle).read_bytes()
        if cle == "VERSION":
            data = version_catalogue(nom, data)
        exiger(empreinte(data) == digest, f"Fichier altéré {nom}/{cle}")
        fichiers[cle] = data
    exiger(fichiers["VERSION"].decode().strip() == ENTREES[nom]["version"] and
           f"name: {nom}" in fichiers["PLUGIN.md"].decode().splitlines(), f"Version ou plugin incorrect pour {nom}")
    return fichiers


def smarty(source, stack):
    if source is None:
        source = Path(stack.enter_context(tempfile.TemporaryDirectory())) / SM
        try:
            subprocess.run(["git", "clone", "--depth", "1", "--single-branch", "--branch",
                            "v" + ENTREES[SM]["version"], "git@github.com:Synoctia/aios-plugin-smarty.git",
                            str(source)], stdin=subprocess.DEVNULL, env=dict(os.environ, GIT_TERMINAL_PROMPT="0"),
                           check=True, timeout=60, capture_output=True)
        except subprocess.SubprocessError as exc:
            raise ValueError("Téléchargement de Smarty impossible. Vérifie ton accès SSH au dépôt privé "
                             "ou indique --source-smarty avec une copie autorisée.") from exc
    return paquet(SM, source.expanduser().absolute())


def catalogue(data):
    doc = json.loads(data)
    exiger(isinstance(doc, dict) and isinstance(doc.get("plugins"), list), "Catalogue invalide")
    connus = {}
    for item in doc["plugins"]:
        exiger(isinstance(item, dict) and isinstance(item.get("nom"), str), "Entrée du catalogue invalide")
        nom = item["nom"]
        if nom in ENTREES:
            exiger(nom not in connus and item.get("depot") == ENTREES[nom]["depot"],
                   f"Doublon ou dépôt inattendu pour {nom} dans {CAT}")
            connus[nom] = item
    return doc, connus


def preparer_catalogue(data, meta, nouveaux):
    doc, connus = catalogue(data)
    liste = doc["plugins"]
    origines = {}
    for nom, modele in ENTREES.items():
        actuel = connus.get(nom)
        origine = meta.get("avant_catalogue", {}).get(nom, actuel)
        if nom in nouveaux:
            origines[nom] = origine
            entree = {**modele, **(actuel or {}), "version": nouveaux[nom]["VERSION"].decode().strip(),
                      "requiert": modele["requiert"]}
            if actuel is None:
                liste.append(entree)
            else:
                liste[liste.index(actuel)] = entree
        elif nom in meta.get("avant_catalogue", {}) and actuel is not None:
            if origine is None:
                liste.remove(actuel)
            else:
                liste[liste.index(actuel)] = origine
    resultat = data if doc == json.loads(data) else (json.dumps(doc, ensure_ascii=False, indent=2) + "\n").encode()
    return resultat, origines


def verifier_catalogue(data, plugins):
    _, connus = catalogue(data)
    for nom, fichiers in plugins.items():
        item = connus.get(nom, {})
        exiger(item.get("version") == fichiers["VERSION"].decode().strip() and
               item.get("requiert") == ENTREES[nom]["requiert"], f"Référencement incomplet pour {nom}. Relancer maj.")


def inventaire(folder):
    direct(folder, True)
    fichiers = {}
    for p in folder.rglob("*"):
        direct(p, p.is_dir())
        if p.is_file():
            fichiers[p.relative_to(folder).as_posix()] = p.read_bytes()
    return fichiers


def signature(plugins):
    return {nom: {k: empreinte(v) for k, v in contenu.items()} for nom, contenu in plugins.items()}


def verifier_interface(kit):
    # Accepter les correctifs des branches testées. Rejouer la recette
    # de lecture et d’écriture avant d’ouvrir une nouvelle branche mineure.
    version = texte(kit / "VERSION").strip()
    stable = re.fullmatch(r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}", version)
    exiger(stable and (1, 2, 1) <= tuple(map(int, version.split("."))) < (1, 4, 0),
           f"Interface {version} non prise en charge. Versions stables de 1.2.1 à 1.3.x requises.")
    manifeste = texte(kit / "PLUGIN.md").removeprefix("\ufeff")
    entete = re.split(r"^---[ \t]*$", manifeste, maxsplit=2, flags=re.MULTILINE)
    champs = re.findall(r"^contrat:[ \t]*(.*)$", entete[1], re.MULTILINE) if len(entete) == 3 and not entete[0] else []
    contrat = re.fullmatch(r"([0-9]+)(?:\s*-\s*([0-9]+))?", champs[0].strip()) if len(champs) == 1 else None
    exiger(contrat and int(contrat[1]) <= 1 <= int(contrat[2] or contrat[1]),
           "Interface doit déclarer la prise en charge du contrat AIOS 1.")
    direct(kit / "server.js")


def cible(root):
    exiger(sys.platform in ("linux", "win32") and sys.version_info >= (3, 10),
           "Linux ou Windows avec Python 3.10+ requis")
    if WINDOWS:
        exiger(re.fullmatch(r"[a-zA-Z]:", root.drive), "Choisir un dossier local sur NTFS.")
        win.verifier_volume(root)
        exiger(win.UID != "S-1-5-18", "Lancer depuis la session de l’utilisateur.")
    else:
        exiger(os.getuid() != 0, "Lancer depuis le compte propriétaire, sans sudo")
    for rel in (".", ".git", "plugins", "projets", "skills", "outbox"):
        direct(root / rel, True)
    direct(root / ".git/HEAD")
    direct(root / "systeme/scripts/index.py")
    contrat = charger(root / "systeme/contrat.json").get("contrat")
    exiger(type(contrat) is int and contrat == 1, "Contrat AIOS 1 requis")
    kit = root / "plugins/interface"
    verifier_interface(kit)
    exiger((kit / charger(kit / "config/workspace.json")["root"]).resolve() == root,
           "Interface pointe vers un autre AIOS")
    port = charger(root / "systeme/interface/os-config.json").get("port", 50000)
    exiger(type(port) is int and 1024 <= port <= 65535, "Port local invalide")
    version = subprocess.check_output(["node", "--version"], text=True, timeout=5)
    exiger(int(version.lstrip("v").split(".")[0]) >= 18, "Node 18+ requis")
    st = root.stat()
    return dict(format=1, racine=str(root), uid=win.UID if WINDOWS else os.getuid(), identite=f"{st.st_dev}:{st.st_ino}", port=port)


def verifier_prive(path):
    if WINDOWS:
        win.proprietaire(path, True)
    else:
        exiger(not path.stat().st_mode & 0o077, f"Permissions trop larges pour {path}")


def lien_valide(lien, root):
    if WINDOWS:
        return (getattr(lien.lstat(), "st_reparse_tag", 0) == stat.IO_REPARSE_TAG_MOUNT_POINT
                and lien.resolve(strict=True) == (root / "plugins/projet-plus/skills/creer-projet"))
    return lien.is_symlink() and os.readlink(lien) == LIEN


def verifier_duo_windows(plugins):
    # Une restauration contourne la sélection des tags. Elle ne doit jamais
    # réactiver sous Windows un lanceur conçu uniquement pour Bubblewrap.
    if SM in plugins:
        versions = tuple(plugins.get(n, {}).get("VERSION", b"").strip() for n in (PP, SM))
        cible = tuple(ENTREES[n]["version"].encode("ascii") for n in (PP, SM))
        exiger(versions in (cible, (b"0.22.0", b"0.10.1"), (b"0.21.0", b"0.10.1"), (b"0.20.0", b"0.10.1"), (b"0.18.3", b"0.10.1"), (b"0.18.2", b"0.10.1"), (b"0.18.1", b"0.10.1"), (b"0.18.0", b"0.10.0")),
               "Versions de Projets+ et Smarty incompatibles sous Windows. Mets à jour les deux plugins.")


def diagnostic_smarty(root, plugins):
    # Contrôle facultatif après validation du manifeste. L’absence de session
    # ne doit pas faire échouer une installation ni bloquer Projets+.
    if not WINDOWS or SM not in plugins:
        return
    if plugins[SM]["VERSION"].strip() != ENTREES[SM]["version"].encode("ascii"):
        print("Smarty · Mets les deux plugins à jour pour obtenir le diagnostic.")
        return
    try:
        resultat = subprocess.run(["node", str(root / "plugins/smarty/windows.js"), "--diagnostic"],
                                  cwd=root, stdin=subprocess.DEVNULL, capture_output=True,
                                  timeout=18, check=True)
        print("Smarty ·", resultat.stdout.decode("utf-8").strip())
    except (OSError, UnicodeError, subprocess.SubprocessError):
        print("Smarty · Diagnostic indisponible. Relance Interface puis ouvre le dialogue.")


def installation(root, cfg):
    etat = root / PRIVE
    if os.path.lexists(etat):
        direct(etat, True)
        verifier_prive(etat)
        for nom in ("verrous", "smarty", "sauvegardes"):
            if os.path.lexists(etat / nom):
                direct(etat / nom, True)
                if WINDOWS:
                    verifier_prive(etat / nom)
        if WINDOWS and (etat / SM).exists():
            win.verifier_propositions(etat / SM)
    activation = etat / "activation.json"
    plugins = {nom: inventaire(root / "plugins" / nom) for nom in (PP, SM)
               if os.path.lexists(root / "plugins" / nom)}
    lien = root / "skills/creer-projet"
    if not os.path.lexists(activation):
        if PP in plugins and "VERSION" in plugins[PP]:
            plugins[PP]["VERSION"] = version_catalogue(PP, plugins[PP]["VERSION"])
        exiger(not plugins or plugins == {PP: paquet(PP)}, "Plugin existant non géré. Aucun remplacement automatique.")
        exiger(not os.path.lexists(lien), "Skill creer-projet déjà occupée")
        return plugins, {}
    if WINDOWS:
        win.verifier_instance(root)
        verifier_duo_windows(plugins)
        exiger(SM not in plugins or (etat / SM).is_dir(), "Dossier de propositions absent")
    verrous = charger(etat / "verrous/verrous.json")
    exiger(verrous.get("version") == 1 and isinstance(verrous.get("projets"), list), "Registre de verrous invalide")
    meta = charger(activation)
    exiger(all(meta.get(k) == v for k, v in cfg.items() if k != "port"), "Activation d’une autre instance")
    exiger(PP in plugins and meta.get("fichiers") == signature(plugins) and
           meta.get("smarty") == (SM in plugins), "Installation modifiée ou incomplète")
    exiger(lien_valide(lien, root) and (lien / "SKILL.md").is_file(),
           "Lien de skill inattendu")
    verifier_prive(activation)
    return plugins, meta


def deposer(folder, plugins):
    for nom, contenu in plugins.items():
        for rel, data in contenu.items():
            dest = folder / nom / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            with dest.open("xb") as f:
                f.write(data)


def sauvegarder(root, courants):
    etat = root / PRIVE
    backups = etat / "sauvegardes"
    backups.mkdir(exist_ok=True)
    rep = Path(tempfile.mkdtemp(prefix=datetime.datetime.now().strftime("%Y%m%d-%H%M%S-"), dir=backups))
    deposer(rep, courants)
    for rel in (*INDEX, CAT):
        if os.path.lexists(root / rel):
            shutil.copyfile(direct(root / rel), rep / Path(rel).name)
    if (etat / "activation.json").exists():
        shutil.copyfile(etat / "activation.json", rep / "activation.json")
    for nom in ("verrous", "smarty"):
        if (etat / nom).exists():
            inventaire(etat / nom)
            shutil.copytree(etat / nom, rep / "donnees" / nom)
    (rep / "empreintes.json").write_text(json.dumps(signature(courants)))
    print("Sauvegarde locale des plugins", rep, flush=True)
    return rep


def retour(etat, nom):
    exiger(nom and re.fullmatch(r"[0-9]{8}-[0-9]{6}-[a-z0-9_]+", nom), "Indiquer le nom de la sauvegarde")
    rep = direct(etat / "sauvegardes" / nom, True)
    attendu = charger(rep / "empreintes.json")
    exiger(PP in attendu and set(attendu) <= {PP, SM}, "Sauvegarde sans plugins. Utiliser retirer.")
    plugins = {n: inventaire(rep / n) for n in attendu}
    exiger(signature(plugins) == attendu, "Sauvegarde altérée")
    return plugins


def indexer(root):
    # N'appeler que les deux générateurs concernés. Ne jamais purger les vues AIOS.
    source = """import runpy, json
i=runpy.run_path('systeme/scripts/index.py')
print(json.dumps([i['index_skills'](),i['page_outbox']()]))"""
    result = subprocess.run([sys.executable, "-I", "-B", "-X", "utf8", "-c", source], cwd=root,
                            check=True, timeout=60, capture_output=True)
    return [s.encode() for s in json.loads(result.stdout)]


def remplacer(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as t:
        if path.exists():
            previous = direct(path)
            if not WINDOWS:
                os.fchmod(t.fileno(), previous.stat().st_mode & 0o777)
        t.write(data)
        t.flush()
        os.fsync(t.fileno())
    os.replace(t.name, path)


def appliquer(root, cfg, courants, nouveaux, meta, data):
    if WINDOWS:
        verifier_duo_windows(nouveaux)
    cat = root / CAT
    rendu, origines = preparer_catalogue(data, meta, nouveaux)
    verifier_catalogue(rendu, nouveaux)
    etat = root / PRIVE
    if not etat.exists():
        if WINDOWS:
            win.creer_prive(etat)
        else:
            etat.mkdir(mode=0o700)
    activation = etat / "activation.json"
    lien = root / "skills/creer-projet"
    sauvegarde = sauvegarder(root, courants)
    with tempfile.TemporaryDirectory(dir=etat) as tmp:
        stage = Path(tmp)
        deposer(stage, nouveaux)
        if nouveaux:
            (stage / "activation.json").write_text(json.dumps(dict(cfg, smarty=SM in nouveaux,
                fichiers=signature(nouveaux), avant_catalogue=origines), ensure_ascii=False), encoding="utf-8")
            exiger((stage / "activation.json").stat().st_size <= 65536, "Métadonnées d’activation trop longues")
            if WINDOWS:
                # Une jonction de dossier ne requiert ni élévation ni mode développeur.
                cible_skill = root / "plugins/projet-plus/skills/creer-projet"
                subprocess.run(["node", "-e", "require('node:fs').symlinkSync(process.argv[1],process.argv[2],'junction')",
                                str(cible_skill), str(stage / "lien")], check=True, timeout=15)
            else:
                (stage / "lien").symlink_to(LIEN)
        # Les fiches préexistantes commencent verrouillées. Leurs droits sont
        # conservés pendant les mises à jour. Aucun Markdown de projet n'est écrit.
        verrous = etat / "verrous"
        verrous.mkdir(exist_ok=True)
        if WINDOWS and SM in nouveaux and not (etat / SM).exists():
            win.creer_prive(etat / SM)
        fichier = verrous / "verrous.json"
        if nouveaux and not meta:
            slugs = sorted(p.stem for p in (root / "projets").glob("*.md")
                           if len(p.stem) <= 180 and not (WINDOWS and re.fullmatch(r"con|prn|aux|nul|com[1-9]|lpt[1-9]", p.stem))
                           and re.fullmatch("[a-z0-9]+(?:-[a-z0-9]+)*", p.stem))
            (stage / "verrous.json").write_text(json.dumps(dict(version=1, projets=slugs)))
        avant = {root / rel: direct(root / rel).read_bytes() if os.path.lexists(root / rel) else None
                 for rel in INDEX}
        exiger(installation(root, cfg) == (courants, meta), "Installation modifiée pendant la préparation")
        operations = []
        def bouger(src, dest):
            exiger(not os.path.lexists(dest), f"Destination occupée {dest}")
            src.rename(dest)
            operations.append((dest, src))
        ecrits = []
        try:
            if meta:
                bouger(activation, stage / "activation-avant")
                bouger(lien, stage / "lien-avant")
            for nom in courants:
                bouger(root / "plugins" / nom, stage / ("avant-" + nom))
            for nom in nouveaux:
                bouger(stage / nom, root / "plugins" / nom)
            if nouveaux:
                if not meta:
                    if fichier.exists():
                        bouger(fichier, stage / "verrous-avant")
                    bouger(stage / "verrous.json", fichier)
                bouger(stage / "lien", lien)
                bouger(stage / "activation.json", activation)
            exiger(direct(cat).read_bytes() == data, "Catalogue modifié pendant la préparation")
            if rendu != data:
                avant[cat] = data
                remplacer(cat, rendu)
                ecrits.append(cat)
            for rel, data in zip(INDEX, indexer(root), strict=True):
                path = root / rel
                if avant[path] == data:
                    continue
                exiger((direct(path).read_bytes() if os.path.lexists(path) else None) == avant[path],
                       "Index modifié pendant la pose")
                remplacer(path, data)
                ecrits.append(path)
            verifier_catalogue(direct(cat).read_bytes(), nouveaux)
            exiger(installation(root, cfg)[0] == nouveaux, "Contrôle final en échec")
        except BaseException:
            for dest, src in reversed(operations):
                dest.rename(src)
            for path in ecrits:
                if avant[path] is None:
                    path.rename(stage / path.name)
                else:
                    remplacer(path, avant[path])
            print("Installation précédente rétablie.", file=sys.stderr)
            raise
    print("Plugins actifs", ", ".join(nouveaux) or "aucun. Les données locales sont conservées.")
    print("Redémarre Interface après l’opération.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("diagnostic", "installer", "maj", "verifier", "retirer", "restaurer", "exemple"))
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--avec-smarty", action="store_true", help="Inclure Smarty à l’installation ou lors de la mise à jour")
    parser.add_argument("--source-smarty", type=Path, help="Dossier local de la version autorisée de Smarty")
    parser.add_argument("--smarty-seul", action="store_true", help="Retirer uniquement Smarty")
    parser.add_argument("--sauvegarde", help="Nom affiché lors de la mise à jour à annuler")
    parser.add_argument("--domaine", help="Domaine AIOS pour l’exemple facultatif")
    args = parser.parse_args()
    action = args.action
    exiger(not args.avec_smarty or action in ("installer", "maj"), "Option --avec-smarty incompatible")
    exiger(not args.source_smarty or args.avec_smarty, "Précise --avec-smarty")
    exiger(not args.smarty_seul or action == "retirer", "Option --smarty-seul incompatible")
    exiger(not args.sauvegarde or action == "restaurer", "Option --sauvegarde incompatible")
    exiger(not args.domaine or action == "exemple", "Option --domaine incompatible")
    root = args.root.expanduser().absolute()
    cfg = cible(root)
    with ExitStack() as stack:
        if WINDOWS:
            win.verrou(root, stack)
        else:
            fd = os.open(root / ".git", os.O_DIRECTORY)
            stack.callback(os.close, fd)
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        courants, meta = installation(root, cfg)
        data = direct(root / CAT).read_bytes()
        catalogue(data)
        if action in ("diagnostic", "verifier", "exemple"):
            interface = texte(root / "plugins/interface/VERSION").strip()
            print(f"AIOS {root} · Interface {interface} · port {cfg['port']}")
            for name in (PP, SM):
                if name in courants:
                    print(name, courants[name]["VERSION"].decode().strip())
            if action == "diagnostic":
                paquet(PP)
                print("Installation active" if meta else "Activation requise")
                if WINDOWS:
                    print("Projets+ vérifié sur NTFS.")
                    diagnostic_smarty(root, courants)
                else:
                    print("Paquets vérifiés. Bubblewrap", "présent" if os.access("/usr/bin/bwrap", os.X_OK) else "absent, Smarty indisponible")
                if meta and meta["port"] != cfg["port"]:
                    print("Port modifié. Relancer maj avant usage.")
                return
            exiger(meta and meta["port"] == cfg["port"], "Installation ou mise à jour requise")
            verifier_catalogue(data, courants)
            if action == "exemple":
                exemple(root, args.domaine)
            else:
                exiger("creer-projet/SKILL.md" in texte(root / INDEX[0]), "Index de la skill incomplet")
                print("Installation vérifiée")
                diagnostic_smarty(root, courants)
            return
        if action == "installer":
            exiger(not meta, "Installation existante. Utiliser maj.")
        elif action != "restaurer":
            exiger(meta, "Aucune installation active")
        if action == "retirer":
            exiger(not args.smarty_seul or SM in courants, "Smarty absent")
            nouveaux = {PP: courants[PP]} if args.smarty_seul else {}
        elif action == "restaurer":
            nouveaux = retour(root / PRIVE, args.sauvegarde)
        else:
            nouveaux = {PP: paquet(PP)}
            if args.avec_smarty:
                nouveaux[SM] = smarty(args.source_smarty, stack)
            elif SM in courants:
                exiger(courants[SM]["VERSION"].decode().strip() == ENTREES[SM]["version"],
                       "Relance maj avec --avec-smarty pour mettre à jour les deux plugins.")
                nouveaux[SM] = courants[SM]
            for nom in courants:
                version = courants[nom]["VERSION"].decode().strip()
                exiger(tuple(map(int, version.split("."))) <= tuple(map(int, ENTREES[nom]["version"].split("."))),
                       "Version plus récente déjà installée. Utiliser restaurer pour un retour arrière.")
        # Réserver les ports jusqu’à la fin. Aucune écoute ni requête réseau.
        for port in {cfg["port"], meta.get("port", cfg["port"])}:
            controle = stack.enter_context(socket.socket())
            controle.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE if WINDOWS else socket.SO_REUSEADDR, 1)
            try:
                controle.bind(("127.0.0.1", port))
            except OSError:
                raise ValueError(f"Port {port} occupé ou indisponible. Arrête Interface avant toute modification.")
        appliquer(root, cfg, courants, nouveaux, meta, data)
        if action in ("installer", "maj"):
            diagnostic_smarty(root, nouveaux)


def exemple(root, domaine):
    cmd = ["node", "skills/creer-projet/scripts/projet.js"]
    def client(*args, plan=None):
        p = subprocess.run([*cmd, *args], cwd=root, input=json.dumps(plan), encoding="utf-8", stdout=subprocess.PIPE, timeout=45)
        exiger(p.returncode == 0, "Service indisponible ou demande refusée.")
        return json.loads(p.stdout)
    domaines = client("domaines")["domaines"]
    if domaine is None:
        print("Choisir --domaine parmi " + ", ".join(domaines))
        return
    exiger(domaine in domaines, "Choisir --domaine parmi " + ", ".join(domaines))
    plan = charger(BASE / "exemple.json")
    jour = datetime.date.today()
    plan["domaine"] = domaine
    for j in plan["jalons"]:
        j["date"] = (jour + datetime.timedelta(days=j.pop("delai"))).isoformat()
    plan["echeance"] = plan["jalons"][-1]["date"]
    apercu = client("apercu", plan=plan)
    resultat = client("creer", apercu["empreinte"], plan=plan)
    print(resultat["lien"])
    if not resultat.get("indexe"):
        print("Fiche créée. Vérifier l’indexation.")


if __name__ == "__main__":
    if WINDOWS:
        for flux in (sys.stdout, sys.stderr):
            flux.reconfigure(encoding="utf-8")
    os.umask(0o077)
    try:
        main()
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as exc:
        sys.exit(f"Opération interrompue · {exc}")
