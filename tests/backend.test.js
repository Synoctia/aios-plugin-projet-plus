'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path').posix;
const routes = require('../routes');

const GET = { req: { method: 'GET' } };
const query = { slug: 'processus' };
const rel = 'projets/processus.md';
const annexe = 'domaines/operations/Annexe été.txt';
const log = 'journal/log.md';
const cible = '../domaines/operations/Annexe%20%C3%A9t%C3%A9.txt';

function espace() {
  const contenu = {
    [rel]: ['## Jalons', '- [ ] Phase', '  - [x] Essai', '## Tâches', '- [ ] Relecture',
      '## Cas spécial', '- [ ] Hors liste', '~~~', '- [ ] Exemple', '~~~'].join('\n'),
    [log]: '- 2026-12-11 · processus installation | À exclure\n- 2026-12-11 · processus | À 10 h, deux processus',
    [annexe]: '---\nclé: en-tête\n---\nAnnexe de démonstration'
  };
  const projet = {
    header: { type: 'projet', statut: 'actif', prochaine_etape: 'Relire' },
    titre: 'Atelier', avancement: 100,
    jalons: [{ ligne: 1, nom: 'Phase', taches: [{ ligne: 2, fait: true, texte: 'Essai' }] }],
    taches: [{ ligne: 4, fait: false, texte: 'Relecture' }], decisions: [],
    livrables: [{ ligne: 10, nom: 'Synthèse', cible, etat: 'a-valider' }],
    sources: [cible, '../savoir/absente.txt', 'https://exemple.invalid/guide'].map(cible => ({ cible }))
  };
  const files = Object.keys(contenu).map(p => ({
    p, s: contenu[p].length, m: Date.parse('2026-12-11T11:00:00Z'),
    k: 'md', h: { type: p === rel ? 'projet' : 'note' }
  }));
  const commandes = [], lectures = [];
  const outils = {
    fichiers: () => ({ root: '/lab', files }),
    cible: rel => ({ rel }),
    lire: p => { lectures.push(p); return { content: contenu[p] }; },
    lireProjet: () => projet,
    statutsProjet: () => ({ statuts: ['actif', 'clos'], fin: ['clos'] }),
    lien: (p, cible) => ({ chemin: path.join(path.dirname(p), decodeURIComponent(cible)), genre: 'fichier' }),
    git: async (root, args) => {
      commandes.push(args);
      if (args.includes('rev-parse')) return '\ntrue\n';
      if (args.includes('status')) return ' M ' + annexe + '\0';
      if (args.includes('log')) return '\x1e' + 'a'.repeat(40) +
        '\0' + '2026-12-11T10:00:00+01:00\0Camille\0Décision\0\0\r\n' + annexe + '\0';
    }
  };
  return { get: routes({ outils }).get, outils, contenu, files, projet, commandes, lectures };
}

test('trois routes GET et écritures limitées à un projet identifié', async () => {
  const { get, outils, lectures } = espace();
  assert.deepEqual(Object.keys(routes({ outils })), ['get','post']);
  assert.deepEqual(Object.keys(get), ['', 'lire', 'historique']);
  assert.deepEqual(Object.keys(routes({ outils }).post), ['mode','enregistrer','document','creer','preparer']);
  for (const action of Object.values(get)) {
    for (const method of ['HEAD', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      await assert.rejects(action(query, { req: { method } }), { status: 405 });
    }
  }
  for (const slug of [undefined, '../chemin', '/lab', ['processus']]) {
    await assert.rejects(get.lire({ slug }, GET), { status: 400 });
  }
  await assert.rejects(get.historique({ slug: 'inconnu' }, GET), { status: 404 });
  assert.deepEqual(lectures, []);
});

test('la liste indique la version chargée de Projets+', async () => {
  const { get } = espace();
  const liste = await get['']({}, GET);
  const attendu = require('node:fs').readFileSync(path.join(__dirname, '../VERSION'), 'utf8').trim();
  assert.ok(attendu);
  assert.equal(liste.version, attendu);
});

test('la synthèse affiche la première tâche ouverte sans remplacer la prochaine étape de la fiche', async () => {
  const { get } = espace();
  const { projets: [p] } = await get['']({}, GET);
  assert.equal(p.action, 'Relecture');
  assert.equal(p.prochaine, 'Relire');
  assert.equal(p.edition, undefined);
});

test('avancement officiel, jalons, sous-tâches et cases hors calcul sans doublons', async () => {
  const { get } = espace();
  const { projets: [p] } = await get['']({}, GET);
  assert.deepEqual([p.prochaine, p.avancement, p.jalons, p.taches, p.faites, p.horsCalcul, p.aValider],
    ['Relire', 100, 1, 2, 1, 1, 1]);
  const d = await get.lire(query, GET);
  assert.deepEqual(d.horsCalcul, [{ ligne: 6, section: 'Cas spécial', texte: 'Hors liste', fait: false }]);
  assert.equal(d.livrables[0].etat, 'a-valider');
  assert.equal(d.sources[0].chemin, annexe);
  assert.equal(d.sources[0].apercu, 'Annexe de démonstration');
  assert.equal(d.sources[1].disponible, false);
  assert.equal(d.sources[2].url, 'https://exemple.invalid/guide');
});

test('seuls les documents métier inventoriés et autorisés sont prévisualisés', async () => {
  const { get, files, projet, lectures, contenu } = espace();
  files.push({ p: 'systeme/interface/config.md', s: 8 }, { p: 'savoir/.cache.md', s: 8 });
  projet.livrables = [];
  projet.sources = ['../systeme/interface/config.md', '../savoir/.cache.md', '../../' + annexe,
    '../%2E%2E/' + annexe, '/lab/file.md', 'javascript:alert(1)', 'https://u:p@exemple.invalid',
    'file:///etc/hosts', 'C:/projets/test.md', '\\\\serveur\\partage\\test.md', '../savoir/doc.md%3Aflux', '%zz'].map(cible => ({ cible }));
  const d = await get.lire(query, GET);
  assert.ok(d.sources.every(s => !s.disponible && !s.apercu && !s.url));
  assert.deepEqual(lectures, [rel]);
  projet.sources = [{ cible }];
  contenu[annexe] = 'a'.repeat(10000);
  assert.equal((await get.lire(query, GET)).sources[0].apercu.length, 8001);
});

test('Git limité aux pièces liées, sans verrou optionnel, journal filtré et état local distinct', async () => {
  const { get, commandes, lectures } = espace();
  const { git, fil, avertissements } = await get.historique(query, GET);
  assert.equal(git, true);
  assert.deepEqual(avertissements, []);
  assert.deepEqual(fil.map(x => x.source), ['local', 'git', 'journal']);
  assert.equal(fil[2].message, 'À 10 h, deux processus');
  assert.equal(fil[1].message, 'Décision');
  assert.deepEqual(fil[1].fichiers, [annexe]);
  assert.deepEqual(lectures, [rel, log]);
  for (const args of commandes) {
    assert.deepEqual(args.slice(0, 2), ['--no-optional-locks', '--literal-pathspecs']);
    if (!args.includes('rev-parse')) assert.deepEqual(args.slice(args.indexOf('--') + 1), [rel, annexe]);
  }
});

test('journal et Git facultatifs, dépôt parent ignoré, aucun événement inventé', async () => {
  const { get, files, outils } = espace();
  outils.git = async () => 'sous-dossier/\ntrue\n';
  const sansGit = await get.historique(query, GET);
  assert.equal(sansGit.git, false);
  assert.equal(sansGit.fil.length, 1);
  files.splice(files.findIndex(f => f.p === log), 1);
  delete outils.git;
  const vide = await get.historique(query, GET);
  assert.deepEqual(vide.fil, []);
  assert.equal(vide.avertissements.length, 2);
});

test('fiche illisible isolée, outil absent, aucune erreur système divulguée', async () => {
  const { get, outils } = espace();
  outils.lire = () => { throw new Error('/lab/inaccessible'); };
  const liste = await get['']({}, GET);
  assert.deepEqual(liste.projets, []);
  assert.doesNotMatch(JSON.stringify(liste), /\/lab/);
  await assert.rejects(get.lire(query, GET), e => e.status === 503 && !e.message.includes('/lab'));
  delete outils.lireProjet;
  await assert.rejects(get['']({}, GET), { status: 503 });
});
