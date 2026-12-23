"""Recette du calque natif dans un AIOS jetable avec le Pont."""
import argparse
from datetime import date
import json
from pathlib import Path
import subprocess
import sys
import tempfile

from playwright.sync_api import expect, sync_playwright

SLUG = 'integration-de-mistral-vibe'
TITLE = 'Intégration de Mistral Vibe'
MESSAGE = 'Message à Camille pour proposer Vibe CLI'
SECOND = 'Note de cadrage de Vibe CLI'
MAIN = 'domaines/operations/message-camille-vibe-cli.md'
NOTE = 'domaines/operations/cadrage-vibe-cli.md'
PROJECT = f'projets/{SLUG}.md'


def fixtures(today):
    base = f"""domaine: operations
cree: {today}
maj: {today}"""

    def doc(title, text):
        return f"""---
type: livrable
resume: {title}
statut: a-valider
{base}
projet: {SLUG}
---
# {title}

{text}
"""

    project = f"""---
type: projet
resume: Préparer une proposition d’intégration de Vibe CLI dans SMART AIOS.
statut: actif
{base}
prochaine_etape: Relire le message de proposition
---
# {TITLE}

## Le projet

Examiner les deux livrables de démonstration. Aucun envoi prévu.

## Jalons
- [ ] Proposition
  - [ ] Relire le message de proposition

## Tâches

## Décisions

## Livrables
- [{SECOND}](../{NOTE}) · à valider
- [{MESSAGE}](../{MAIN}) · à valider

## Sources

## Historique
"""
    return {PROJECT: project, MAIN: doc(MESSAGE, 'Salut Camille,\n\nEst-ce que tu serais ouvert à l’ajout de Vibe CLI dans le socle de SMART AIOS ?'),
            NOTE: doc(SECOND, 'Préciser les usages possibles de Vibe CLI avant toute intégration.')}


def test(page, app):
    temp = Path(tempfile.gettempdir()).resolve()
    if not any(p.is_relative_to(temp) and p.name.startswith('aios-client-') for p in app.parents):
        raise SystemExit('La recette exige un laboratoire temporaire aios-client-* avec Interface démarrée.')
    port = json.loads((app / 'systeme/interface/os-config.json').read_text(encoding='utf-8-sig'))['port']
    assert type(port) is int and 1024 <= port <= 65535
    url = f'http://127.0.0.1:{port}'
    health = page.request.get(url + '/api/health', max_redirects=0).json()
    assert Path(health['kit']).resolve() == app / 'plugins/interface'
    registry = app / '.git/projets-plus/verrous/verrous.json'
    assert registry.resolve() == registry
    locks = json.loads(registry.read_bytes())
    assert locks['version'] == 1 and SLUG not in locks['projets']
    for rel, content in fixtures(date.today().isoformat()).items():
        target = app / rel
        assert target.resolve() == target
        with target.open('x', encoding='utf-8') as stream:
            stream.write(content)
    subprocess.run([sys.executable, '-B', 'systeme/scripts/index.py'], cwd=app, check=True)

    def outbox():
        return [x['p'] for x in page.request.get(url + '/local/outbox').json()['entrees']]

    page.goto(url + '/plugins/pont/?sans-intro#projet-plus')
    f = page.frame_locator('#page-corps iframe[title="Projets+"]')
    loc = f.locator
    loc(f'[data-slug="{SLUG}"]:visible').first.click()
    expect(loc('#project-title')).to_have_text(TITLE)
    review = loc('.review-panel section:first-child [data-doc]').filter(has_text=MESSAGE)
    review.click()
    expect(loc('#reader-title')).to_have_text(MESSAGE)
    expect(loc('.doc-state')).to_have_text('À valider')
    assert MAIN in outbox() and NOTE in outbox()
    edit = loc('[data-review=edit]')
    editor = f.frame_locator('#calque iframe')

    def start(path):
        edit.click()
        expect(loc('#calque iframe')).to_have_attribute('title', path)
        expect(editor.locator('#done')).to_be_visible(timeout=8000)
        expect(editor.locator('#doc-name')).to_contain_text(path.split('/')[-1])

    def change(old, new):
        editor.locator('#modes [data-mode=source]').click()
        src = editor.locator('#src')
        before = src.input_value()
        assert old in before
        src.fill(before.replace(old, new))

    def done():
        editor.locator('#done').click()
        expect(editor.locator('#edit')).to_be_visible()
        editor.locator('#calque-fermer').click()
        expect(loc('#reader[open]')).to_be_visible()

    start(MAIN)
    paragraph = editor.locator('#preview p').filter(has_text='Salut Camille')
    paragraph.select_text()
    page.keyboard.insert_text('Bonjour Camille,')
    done()
    expect(loc('.doc-page')).to_contain_text('Bonjour Camille')
    expect(loc('.doc-state')).to_have_text('À valider')
    assert 'statut: a-valider' in (app / MAIN).read_text() and MAIN in outbox()
    print('Ouverture native, enregistrement et retour dans le Pont OK')
    loc('[data-review=validate]').click()
    assert MAIN in outbox()
    loc('[data-review=confirm]').click()
    expect(loc('.doc-state')).to_have_text('Validé')
    assert 'statut: clos' in (app / MAIN).read_text() and MAIN not in outbox() and NOTE in outbox()
    loc('#close').click()
    expect(review).to_have_count(0)
    loc('.tabs').get_by_text('Documents', exact=True).click()
    docs = loc('.docs [data-doc]')
    docs.filter(has_text=MESSAGE).click()
    expect(loc('.doc-page')).to_contain_text('Bonjour Camille')
    print('Validation explicite, retrait Outbox et À examiner, Documents OK')
    loc('#close').click()
    docs.filter(has_text=SECOND).click()
    expect(loc('#reader-title')).to_have_text(SECOND)
    page.set_viewport_size(dict(width=390, height=844))
    expect(edit).to_be_in_viewport()
    page.set_viewport_size(dict(width=1366, height=820))
    initial = (app / NOTE).read_bytes()
    first = (app / MAIN).read_bytes()
    start(NOTE)
    change('Préciser', 'Effacer')
    close = editor.locator('#calque-fermer')
    drop = editor.locator('#modal-actions [data-k=drop]')
    close.click()
    editor.locator('#modal-actions [data-k=cancel]').click()
    assert 'Effacer' in editor.locator('#src').input_value()
    page.keyboard.press('Escape')
    drop.click()
    expect(edit).to_be_visible()
    assert (app / NOTE).read_bytes() == initial
    start(NOTE)
    change('Préciser', 'Ignorer')
    editor.locator('#cancel').click()
    drop.click()
    expect(editor.locator('#edit')).to_be_visible()
    close.click()
    expect(loc('.doc-page')).to_contain_text('Préciser')
    assert (app / NOTE).read_bytes() == initial
    print('Sortie sans enregistrer et annulation OK')
    start(NOTE)
    change('Préciser', 'Décrire')
    done()
    expect(loc('.doc-page')).to_contain_text('Décrire')
    expect(loc('.doc-state')).to_have_text('À valider')
    frame = next(fr for fr in page.frames if '/plugins/projet-plus/' in fr.url)
    assert 'vue=docs' in frame.url and (app / MAIN).read_bytes() == first and NOTE in outbox()
    expect(edit).to_be_focused()
    print('Deuxième fiche depuis Documents, contexte conservé OK')
    registry.write_text(json.dumps({**locks, 'projets': locks['projets'] + [SLUG]}))
    edit.click()
    expect(edit).to_have_count(0)
    expect(loc('#calque')).to_have_count(0)
    expect(loc('[data-review=validate]')).to_have_count(0)
    loc('#close').click()

    def readonly():
        frame.goto(frame.url)
        docs.filter(has_text=SECOND).click()
        expect(loc('.doc-page')).to_contain_text('Décrire')
        expect(loc('[data-review=edit],[data-review=validate]')).to_have_count(0)
        loc('#close').click()

    readonly()
    registry.write_text(json.dumps(locks))
    # Une Interface plus ancienne ne doit pas bloquer les autres actions.
    page.route('**/assets/calque.js', lambda route: route.abort())
    frame.goto(frame.url)
    docs.filter(has_text=SECOND).click()
    expect(loc('.doc-page')).to_contain_text('Décrire')
    expect(edit).to_have_count(0)
    expect(loc('[data-review=comment]')).to_be_visible()
    expect(loc('[data-review=validate]')).to_be_visible()
    loc('#close').click()
    page.unroute('**/assets/calque.js')

    project = app / PROJECT
    project.write_text(project.read_text().replace('statut: actif', 'statut: clos'))
    readonly()
    expect(loc('.project-note').filter(has_text='Projet archivé')).to_be_visible()
    print('Verrou posé avant ouverture ou en cours de consultation, archives OK')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, required=True)
    args = parser.parse_args()
    if not __debug__:
        raise SystemExit('Exécuter sans optimisation Python.')
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(locale='fr-FR', reduced_motion='reduce', viewport=dict(width=1366, height=820))
        page.set_default_timeout(12000)
        test(page, args.root.resolve(strict=True))
        browser.close()
