"""Tester une instance jetable de Projets+ démarrée dans TEMP/aios-client-…/AIOS.

La fiche atelier-photo doit exister avant activation. Cette recette crée
essai-equipe via la skill et la laisse verrouillée pour tester un redémarrage.
"""
import argparse
import datetime
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
from urllib.error import HTTPError
from urllib.request import build_opener, HTTPRedirectHandler, ProxyHandler, Request


class SansRedirection(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def tester_synthese(page, origine):
    from playwright.sync_api import expect

    base = origine + "/plugins/projet-plus/"
    fiche = page.locator("a.pp-row[data-slug=atelier-photo]")
    page.goto(base)
    expect(fiche).to_be_visible()
    expect(page.locator("#mode")).to_be_hidden()
    expect(page.locator(".pp-summary button, .pp-summary input")).to_have_count(0)
    page.locator("#query").fill("photo")
    page.locator("#filters-toggle").click()
    page.locator("#filter-status").select_option("actif")
    total = page.locator(".pp-total")
    expect(total).to_have_text(str(page.locator("a.pp-row").count()))
    fiche.press("Enter")
    expect(page.locator("#project-title")).to_be_visible()
    page.locator("#all-projects").click()
    expect(fiche).to_be_visible()
    expect(page.locator("#query")).to_have_value("photo")
    expect(page.locator("#filter-status")).to_have_value("actif")
    page.locator("#query").fill("recherche-sans-correspondance-98247")
    expect(total).to_have_text("0")
    page.locator("#clear-search").click()
    expect(fiche).to_be_visible()
    page.set_viewport_size({"width": 360, "height": 780})
    expect(fiche).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.set_viewport_size({"width": 1280, "height": 800})
    fiche.click()
    expect(page.locator("#project-title")).to_be_visible()
    page.go_back()
    expect(fiche).to_be_visible()
    print("Synthèse, filtres, ouverture au clavier, retour et affichage mobile OK")


def tester_statut(origine):
    from playwright.sync_api import sync_playwright, expect

    with sync_playwright() as pw:
        navigateur = pw.chromium.launch()
        page = navigateur.new_page()
        page.set_default_timeout(6000)
        ecritures = []
        page.on("request", lambda r: ecritures.append(r.url) if r.method == "POST" else None)
        tester_synthese(page, origine)
        assert not ecritures
        page.goto(origine + "/plugins/projet-plus/?slug=atelier-photo")
        statut = page.locator(".edit-state")
        mode = page.locator("#mode")
        editeur = page.locator("#editor")
        expect(mode).to_have_attribute("aria-checked", "false")
        expect(statut.locator("svg")).to_be_visible()
        statut.click()
        page.locator("#ap-conserver").click()
        expect(page.locator("#ap-confirm")).to_have_count(0)
        expect(editeur).to_be_hidden()
        assert not ecritures

        # Une fiche modifiée ailleurs doit rester verrouillée.
        route = "**/local/projet-plus/mode"
        page.route(route, lambda r: r.fulfill(status=409, json={"error": "Conflit de version"}))
        statut.click()
        page.locator("#ap-confirmer").click()
        expect(page.locator("#status")).to_have_text("Conflit de version")
        expect(mode).to_have_attribute("aria-checked", "false")
        expect(editeur).to_be_hidden()
        page.unroute(route)

        statut.click()
        page.locator("#ap-confirmer").click()
        choix = editeur.locator("[name=statut]")
        expect(choix).to_have_value("actif")
        expect(mode).to_have_attribute("aria-checked", "true")
        choix.select_option("clos")
        expect(page.locator("#apply")).to_have_text("Clore et archiver")
        page.locator("#cancel").click()
        statut.click()
        expect(choix).to_have_value("actif")
        page.locator("#cancel").click()
        mode.click()
        expect(mode).to_have_attribute("aria-checked", "false")
        assert ecritures == [origine + "/local/projet-plus/mode"] * 3, ecritures
        navigateur.close()
    print("Statut en lecture seule, annulation, conflit et activation sans écriture de la fiche OK")


def tester(root, reprise, navigateur=False):
    if not __debug__:
        raise SystemExit("Exécuter sans optimisation Python.")
    root = root.resolve(strict=True)
    temp = Path(tempfile.gettempdir()).resolve()
    if not any(p.is_relative_to(temp) and p.name.startswith("aios-client-") for p in root.parents):
        raise SystemExit("La recette exige un laboratoire temporaire aios-client-*.")
    port = json.loads((root / "systeme/interface/os-config.json").read_text(encoding="utf-8-sig"))["port"]
    assert type(port) is int and 1024 <= port <= 65535
    origine = f"http://127.0.0.1:{port}"
    http = build_opener(ProxyHandler({}), SansRedirection())

    def api(route, corps=None, attendu=200):
        requete = Request(origine + route, data=json.dumps(corps).encode() if corps is not None else None,
                          headers={"Origin": origine, "Content-Type": "application/json"})
        try:
            reponse = http.open(requete, timeout=40)
        except HTTPError as exc:
            reponse = exc
        with reponse:
            contenu = reponse.read()
            assert reponse.status == attendu, (route, reponse.status, contenu[:300])
            return json.loads(contenu)

    assert Path(api("/api/health")["kit"]).resolve(strict=True) == root / "plugins/interface"
    pp = "/local/projet-plus"
    slug = "essai-equipe"
    temoin = root / "projets/atelier-photo.md"
    initial = temoin.read_bytes()
    fichier = root / f"projets/{slug}.md"
    registre = root / ".git/projets-plus/verrous/verrous.json"

    def lire(nom=slug):
        projet = api(pp + "/lire?slug=" + nom)
        assert projet["slug"] == nom and projet["smarty"] is False
        assert projet.get("edition"), projet["avertissements"]
        return projet

    def version(projet):
        return dict(slug=projet["slug"], base=projet["edition"]["hash"])

    def bloquee(nom):
        projet = lire(nom)
        assert projet["verrouille"]
        api(pp + "/enregistrer", dict(**version(projet), op={"type": "synchroniser"}), 423)

    def persistance():
        bloquee(slug)
        assert slug in json.loads(registre.read_bytes())["projets"]
        assert lire()["edition"]["content"].encode() == fichier.read_bytes()
        assert temoin.read_bytes() == initial

    bloquee("atelier-photo")
    if navigateur:
        tester_statut(origine)
        bloquee("atelier-photo")
        assert temoin.read_bytes() == initial
    if reprise:
        persistance()
        print("Verrous et relecture après redémarrage OK")
        return

    def node(args, donnees=None):
        p = subprocess.run(["node", *args], cwd=root, input=json.dumps(donnees).encode(),
                           capture_output=True, timeout=60)
        assert p.returncode == 0, p.stderr.decode("utf-8", "replace")[:500]
        return json.loads(p.stdout)

    skill = "skills/creer-projet/scripts/projet.js"
    assert "operations" in node([skill, "domaines"])["domaines"]
    plan = dict(titre="Essai équipe", domaine="operations", taches=["Préparer le matériel"],
                jalons=[dict(nom="Séance", date="", taches=["Réserver la salle"])])
    apercu = node([skill, "apercu"], plan)
    assert apercu["slug"] == slug and not fichier.exists()
    creation = node([skill, "creer", apercu["empreinte"]], plan)
    assert creation["slug"] == slug and creation["indexe"], creation
    assert hashlib.sha256(fichier.read_bytes()).hexdigest() == apercu["empreinte"]
    assert slug in {p["slug"] for p in api(pp)["projets"]}
    assert not lire()["verrouille"]

    # Une liste de références après les tâches ne doit ni compter comme une
    # tâche ni empêcher l'édition de la fiche créée pour cette recette.
    ressources = "### Ressources\n\n- Appareil photo\n- [Notice](notice.md) · à lire\n\n".encode()
    decisions = "## Décisions".encode()
    fichier.write_bytes(fichier.read_bytes().replace(decisions, ressources + decisions))
    assert len(lire()["taches"]) == 1

    # Calculer l'aperçu avec la même fonction que le navigateur.
    calcul = """
    const {appliquer} = require('./plugins/projet-plus/web/edition');
    const {p, op, date} = JSON.parse(require('node:fs').readFileSync(0,'utf8'));
    process.stdout.write(JSON.stringify(appliquer(p.edition.content, p, op, date)));
    """

    def modifier(op):
        p = lire()
        jour = datetime.date.today().isoformat()
        contenu = node(["-e", calcul], dict(p=p, op=op, date=jour)).encode()
        corps = dict(**version(p), op=op, date=jour, hash=hashlib.sha1(contenu).hexdigest())
        enregistre = api(pp + "/enregistrer", corps)
        assert enregistre["index"]["ok"] and enregistre["hash"] == corps["hash"], enregistre
        assert fichier.read_bytes() == contenu
        assert ressources + decisions in contenu
        return corps

    # Le Kanban et la liste partagent la même fiche et la même route.
    initial_kanban = lire()
    ligne = initial_kanban["jalons"][0]["taches"][0]["ligne"]
    marque = b"<!-- projet-plus:en-cours -->"
    modifier(dict(type="cocher", ligne=ligne, fait=False, enCours=True))
    en_cours = lire()
    assert en_cours["jalons"][0]["taches"][0]["enCours"]
    assert en_cours["prochaine"] == initial_kanban["prochaine"]
    assert en_cours["avancement"] == initial_kanban["avancement"]
    assert fichier.read_bytes().count(marque) == 1
    perime = modifier(dict(type="cocher", ligne=ligne, fait=True))
    assert marque not in fichier.read_bytes()
    assert lire()["prochaine"] == plan["taches"][0]
    apres = fichier.read_bytes()
    api(pp + "/enregistrer", perime, 409)
    assert fichier.read_bytes() == apres

    modifier(dict(type="tache", ligne=None, jalon=None, texte="Lire la notice"))
    assert b"- [ ] Lire la notice\n\n" + ressources in fichier.read_bytes()
    p = lire()
    assert len(p["taches"]) == 2
    modifier(dict(type="tache", ligne=p["taches"][1]["ligne"], jalon=p["jalons"][0]["ligne"],
                  texte="Lire la notice"))
    p = lire()
    assert len(p["taches"]) == 1 and p["jalons"][0]["taches"][-1]["texte"] == "Lire la notice"
    apres = fichier.read_bytes()

    modifier(dict(type="statut", statut="abandonne", motif="Fin de la séance"))
    archive = lire()
    assert archive["archive"] and archive["statut"] == "abandonne"
    api(pp + "/enregistrer", dict(**version(archive), op={"type": "synchroniser"}), 423)
    modifier(dict(type="statut", statut="actif"))
    assert not lire()["archive"] and fichier.read_bytes() == apres

    api(pp + "/mode", dict(**version(lire()), verrouille=True))
    persistance()
    print("Skill, index, tâche, conflit, archivage, restauration, verrous et absence de Smarty OK")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--reprise", action="store_true", help="Relire après redémarrage sans nouvelle création")
    parser.add_argument("--navigateur", action="store_true", help="Tester la synthèse et le menu de statut avec Playwright et Chromium")
    args = parser.parse_args()
    tester(args.root, args.reprise, args.navigateur)
