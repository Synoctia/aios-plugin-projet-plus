"""Recette croisée dans un AIOS jetable. Les sources Clients doivent être de confiance."""
import argparse
import json
from pathlib import Path
import runpy
import shutil
import tempfile
from urllib.error import HTTPError

PP = Path(__file__).resolve().parents[1]
NAME = 'Atelier Écume'
PROJECT = 'Projet témoin'


def browser_tests(browser, url, api, root, client_id):
    from playwright.sync_api import expect
    ctx = browser.new_context(locale='fr-FR')
    ctx.set_default_timeout(10000)
    customer = url + '/plugins/clients/?client=' + client_id
    projects = url + '/plugins/projet-plus/'
    page = ctx.new_page()
    page.goto(customer)
    page.click('#projects summary')
    page.fill('[name=subject]', 'Modification locale')
    page.click('#create-project')
    expect(page.locator('#warning')).to_contain_text('Enregistre')
    page.reload()
    page.click('#projects summary')
    with ctx.expect_page() as created:
        page.click('#create-project')
    project = created.value
    expect(project.locator('#fields [name=client]')).to_have_value(client_id)
    domain = project.get_by_role('combobox', name='Domaine d’activité', exact=True)
    expect(domain).to_have_value('operations')
    expect(project.locator('#domain-help')).to_be_visible()
    assert not api()['rows'][0]['projects']
    project.fill('[name=titre]', PROJECT)
    project.fill('[name=premiere]', 'Préparer un essai')
    project.click('#apply')
    expect(project.locator('#client-lie')).to_contain_text(NAME)
    file = root / 'projets/projet-temoin.md'
    raw = file.read_bytes()
    assert b'domaine: operations' in raw.splitlines()
    assert client_id.encode() not in raw and NAME.encode() not in raw
    with ctx.expect_page() as opened:
        project.click('#client-lie')
    linked = opened.value
    expect(linked.locator('#heading')).to_have_text(NAME)
    expect(linked.locator('#linked a')).to_contain_text(PROJECT)
    assert linked.url == customer
    page.bring_to_front()
    expect(page.locator('#linked a')).to_contain_text(PROJECT)
    project.set_viewport_size(dict(width=360, height=780))
    assert project.evaluate('document.documentElement.scrollWidth <= innerWidth')
    print('Création, client présélectionné, aller-retour, actualisation et mobile OK')

    page.goto(projects + '?nouveau=1&client=inconnu')
    expect(page.locator('#status')).to_contain_text('introuvable')
    expect(page.locator('#editor')).to_be_hidden()
    page.goto(projects)
    page.click('#new-project')
    expect(page.locator('[name=client]')).to_have_value('')
    page.select_option('[name=client]', client_id)
    page.fill('[name=titre]', 'Aucun doublon')
    page.fill('[name=premiere]', 'Vérifier')
    page.route('**/local/clients/resume', lambda r: r.fulfill(json={'clients': [], 'epoch': 'new'}))
    page.click('#apply')
    expect(page.locator('#form-error')).to_contain_text('indisponible')
    assert not (root / 'projets/aucun-doublon.md').exists()
    page.unroute('**/local/clients/resume')
    page.route('**/local/clients/lier', lambda r: r.fulfill(status=409, json={'error': 'Conflit'}))
    page.click('#apply')
    expect(page.locator('#status')).to_contain_text('Projet créé. Vérifie le lien')
    assert (root / 'projets/aucun-doublon.md').exists()
    assert len(api()['rows'][0]['projects']) == 1
    print('Client absent, disparition pendant la saisie et échec du rattachement OK')

    page.goto(customer)
    page.select_option('#project-picker', 'aucun-doublon')
    page.click('#save')
    expect(page.locator('#detail')).to_be_hidden()
    assert len(api()['rows'][0]['projects']) == 2
    assert file.read_bytes() == raw
    page.goto(projects + '?slug=projet-temoin')
    expect(page.locator('#client-lie')).to_contain_text(NAME)
    page.route('**/local/clients/resume', lambda r: r.fulfill(status=503, json={}))
    page.evaluate("window.dispatchEvent(new Event('focus'))")
    expect(page.locator('#client-lie')).to_have_count(0)
    page.click('#new-project')
    expect(page.locator('#editor')).to_be_visible()
    expect(page.locator('[name=client]')).to_have_count(0)
    page.unroute('**/local/clients/resume')
    page.route('**/local/projet-plus', lambda r: r.fulfill(status=503, json={}))
    page.goto(customer)
    expect(page.locator('#project-info')).to_contain_text('indisponible')
    expect(page.locator('#create-project')).to_be_hidden()
    expect(page.locator('#linked a')).to_have_count(0)
    page.unroute('**/local/projet-plus')
    print('Rattachement manuel et indisponibilité de chaque API OK')

    # Le futur Clients+ autonome est simulé, sans installation d’une extension privée.
    fake = ctx.new_page()
    fake.route('**/assets/menu.js', lambda r: r.fulfill(content_type='application/javascript',
               body="window.SM4RT_PAGES_PLUGINS=[{id:'clients-plus'}]"))
    fake.route('**/local/clients-plus/resume', lambda r: r.fulfill(json=api('/local/clients/resume')))
    fake.goto(projects + '?slug=projet-temoin')
    expect(fake.locator('#client-lie')).to_have_attribute('href', '/plugins/clients-plus/?client=' + client_id)
    fake.goto(projects + '?nouveau=1&carnet=clients-plus&client=' + client_id)
    expect(fake.locator('[name=client]')).to_have_value(client_id)
    fake.route('**/local/clients-plus/lier',
               lambda r: r.fulfill(json=api('/local/clients/lier', r.request.post_data_json)))
    fake.fill('[name=titre]', 'Essai extension')
    fake.fill('[name=premiere]', 'Préparer un essai')
    fake.click('#apply')
    expect(fake.locator('#client-lie')).to_have_attribute('href', '/plugins/clients-plus/?client=' + client_id)
    fake.unroute('**/assets/menu.js')
    fake.route('**/assets/menu.js', lambda r: r.fulfill(content_type='application/javascript',
               body="window.SM4RT_PAGES_PLUGINS=[{id:'clients-plus'},{id:'clients'}]"))
    fake.reload()
    expect(fake.locator('#client-lie')).to_have_attribute('href', '/plugins/clients/?client=' + client_id)
    fake.click('#new-project')
    expect(fake.locator('[name=client] option')).to_have_count(2)
    fake.close()
    print('Clients+ simulé, création, destination et absence de doublon avec les deux carnets OK')

    page.goto(customer)
    page.on('dialog', lambda d: d.accept())
    page.click('#archive')
    expect(page.locator('#detail')).to_be_hidden()
    page.goto(projects + '?nouveau=1&client=' + client_id)
    expect(page.locator('#status')).to_contain_text('archivée')
    page.goto(projects + '?slug=projet-temoin')
    expect(page.locator('#client-lie')).to_contain_text('Archivé')
    assert file.read_bytes() == raw
    ctx.close()
    print('Client archivé consultable et nouvelle liaison refusée OK')


def test(crm, browser):
    helpers = runpy.run_path(str(crm / 'tests/parcours.py'))
    run, py, interface = helpers['run'], helpers['PY'], helpers['interface']
    with tempfile.TemporaryDirectory(prefix='aios-client-') as name:
        tmp = Path(name).resolve()
        root = tmp / 'AIOS'
        run(tmp, 'git', 'clone', '-q', '--depth', '1', 'https://github.com/thomrichard/aios-V2.git', root)
        if helpers['WIN']:
            run(root, Path(shutil.which('git')).parent.parent / 'bin/bash.exe', 'systeme/scripts/liens.sh')
        port, brain = helpers['ports']()
        url = f'http://127.0.0.1:{port}'
        cfg = root / 'systeme/interface/os-config.json'
        cfg.write_text(json.dumps(dict(json.loads(cfg.read_bytes()), port=port, brainPort=brain)), encoding='utf8')
        run(root, *py, 'systeme/scripts/plugins.py', 'telecharger', 'interface')
        base = helpers['fingerprint'](root)

        def install(repo, action, *options):
            run(root, *py, '-I', repo / 'installer.py', action, '--root', root, *options)

        install(crm, 'installer', '--domaine', 'operations')
        with interface(root, port) as api:
            script = 'plugins/clients/skills/creer-client/scripts/client.js'
            data = json.dumps(dict(nom=NAME))
            preview = json.loads(run(root, 'node', script, 'apercu', data=data))
            run(root, 'node', script, 'creer', preview['empreinte'], data=data)
            client_id = api()['rows'][0]['id']
            if browser:
                page = browser.new_page()
                page.goto(url + '/plugins/clients/?client=' + client_id)
                page.wait_for_selector('#detail')
                assert not page.is_visible('#projects')
                page.close()
            print('Clients seul OK')

        install(PP, 'installer')
        with interface(root, port) as api:
            pp = '/local/projet-plus'
            assert api(pp)['clients']
            if browser:
                browser_tests(browser, url, api, root, client_id)
            else:
                p = api(pp + '/creer', dict(titre=PROJECT, domaine='operations', resume='', premiere='Vérifier', echeance=''))
                state = api('/local/clients/resume')
                q = dict(id=client_id, rev=state['clients'][0]['rev'], epoch=state['epoch'], slug=p['slug'], hash=p['hash'])
                try:
                    api('/local/clients/lier', dict(q, hash='périmé'))
                    raise AssertionError('Empreinte invalide acceptée')
                except HTTPError as e:
                    assert e.code == 409
                assert api('/local/clients/lier', q)['ok']
                print('Contrôle de la version et liaison via API OK')
        with interface(root, port) as api:
            assert api('/local/clients/resume')['domain'] == 'operations'
            assert api('/local/clients/resume')['clients'][0]['projects'][0]['valid']
            print('Persistance après redémarrage OK')
        install(crm, 'retirer')
        with interface(root, port, initial=True) as api:
            assert api('/local/projet-plus/lire?slug=projet-temoin')['titre'] == PROJECT
            if browser:
                page = browser.new_page()
                page.goto(url + '/plugins/projet-plus/?slug=projet-temoin')
                page.wait_for_selector('#project-title')
                page.click('#new-project')
                page.wait_for_selector('#editor')
                assert not page.locator('#client-lie, [name=client]').count()
                page.close()
            print('Projets+ seul après retrait de Clients OK')
        run(root, *py, 'systeme/scripts/verifier.py')
        # Windows parcourt aussi les jonctions de répertoire dans Path.rglob.
        linked = root / 'skills/creer-projet'
        assert linked.resolve(strict=True) == root / 'plugins/projet-plus/skills/creer-projet'
        active = helpers['fingerprint'](root)
        changed = [str(k) for k in set(active) | set(base) if base.get(k) != active.get(k)]
        print('Écarts avant retrait de Projets+', changed)
        assert all(Path(k).parts[:2] == ('skills', 'creer-projet') and Path(k) not in base for k in changed)
        install(PP, 'retirer')
        assert not linked.exists()
        assert (root / 'projets/projet-temoin.md').exists()
        actual = helpers['fingerprint'](root)
        assert actual == base, [str(k) for k in set(actual) | set(base) if actual.get(k) != base.get(k)]
        print('Retrait des deux plugins, intégrité du socle et du code Interface OK')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--clients', type=Path, required=True)
    parser.add_argument('--navigateur', action='store_true')
    args = parser.parse_args()
    if not __debug__:
        raise SystemExit('Exécuter sans optimisation Python.')
    if args.navigateur:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            test(args.clients.resolve(), pw.chromium.launch())
    else:
        test(args.clients.resolve(), None)
