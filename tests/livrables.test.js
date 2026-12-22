'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const routes = require('../routes');
const { enrichir } = require('../lib/livrables');

const rel = 'projets/site-vitrine.md';
const fiche = 'domaines/communication/rapport.md';
const source = 'savoir/rapport.md';
const voisin = 'domaines/communication/rapport.html';
const attente = 'outbox/rapport.html';
const html = '<!doctype html><html lang="fr"><head><style>p{color:red}</style></head><body><p>Été</p></body></html>';

function contexte() {
  const root = '/espace-simule';
  const fichiers = new Map([
    [rel, { p: rel, k: 'md', s: 800, h: { type: 'projet', statut: 'actif' } }],
    [fiche, { p: fiche, k: 'md', s: 300, h: { type: 'livrable', projet: 'site-vitrine',
      statut: 'clos', cree: '2026-09-22', maj: '2026-12-21' } }],
    [source, { p: source, k: 'md', s: 150, h: { type: 'source', projet: 'site-vitrine',
      statut: 'lue', cree: '2026-09-23', maj: '2026-09-25' } }]
  ]);
  const lectures = [];
  const o = {
    fichiers: () => ({ root, files: [...fichiers.values()] }),
    cible: p => ({ rel: p, abs: path.join(root, p), st: { ino: 1, dev: 2 } }),
    lire: p => {
      lectures.push(p);
      return { path: p, content: JSON.stringify(fichiers.get(p).h), editable: true, hash: 'test' };
    },
    lireProjet: content => ({
      header: JSON.parse(content), jalons: [], taches: [], decisions: [],
      livrables: [{ cible: '../' + fiche, nom: 'Rapport', etat: 'a-valider' }],
      sources: [{ cible: '../' + source, nom: 'Source' }]
    }),
    statut: 'actif', statutsProjet: () => ({ statuts: ['actif'], fin: [] }),
    lien: (p, cible) => ({ chemin: path.posix.join(path.posix.dirname(p), cible), genre: 'md' })
  };
  const doc = chemin => ({ chemin, disponible: true });
  const projet = () => ({ slug: 'site-vitrine', edition: { hash: 'test' },
    livrables: [doc(fiche)], sources: [doc(source)] });
  const espace = { root, o, fichiers };
  return { espace, projet, lectures, h: fichiers.get(fiche).h,
    lire: () => enrichir(espace, projet()).livrables[0] };
}

// Simulation des lectures de pièce jointe. Aucun fichier temporaire, serveur ou dépôt requis.
function piece(t, ctx, p = attente, contenu = html) {
  const { espace, h } = ctx;
  const simulation = {
    buf: Buffer.from(contenu), reel: path.join(espace.root, p), ouvertures: 0,
    st: { isFile: () => true, nlink: 1, ino: 1, dev: 2, ctimeMs: 42 }
  };
  h.fichier = p;
  espace.fichiers.set(p, { p, s: simulation.buf.length });
  t.mock.method(fs.realpathSync, 'native', () => simulation.reel);
  t.mock.method(fs, 'openSync', () => { simulation.ouvertures++; return 51; });
  t.mock.method(fs, 'fstatSync', () => ({ size: simulation.buf.length, ...simulation.st }));
  t.mock.method(fs, 'readSync', (fd, buf, pos, len) => simulation.buf.copy(buf, pos, pos, pos + len));
  t.mock.method(fs, 'closeSync', () => {});
  return simulation;
}

test('liste et détail suivent la fiche exacte, jamais une source homonyme ni un statut périmé', async () => {
  const { espace, lectures, h } = contexte();
  const get = routes({ outils: espace.o }).get;
  const requete = { req: { method: 'GET' } };
  const compteur = async () => (await get['']({}, requete)).projets[0].aValider;
  const lire = () => get.lire({ slug: 'site-vitrine' }, requete);
  assert.equal(await compteur(), 0);
  assert.deepEqual(lectures, [rel]);
  lectures.length = 0;
  const p = await lire();
  assert.equal(p.aValider, 0);
  const [d] = p.livrables, [s] = p.sources;
  assert.deepEqual([d.chemin, d.statut, d.etat, d.divergence, d.maj, d.cree],
    [fiche, 'clos', 'livre', true, '2026-12-21', '2026-09-22']);
  assert.deepEqual([s.chemin, s.statut, s.maj, s.cree], [source, 'lue', '2026-09-25', '2026-09-23']);
  assert.equal(d.format, '');
  assert.equal(d.commentable, false);
  assert.equal(lectures.filter(p => p === fiche).length, 1);
  h.statut = 'a-valider';
  assert.equal(await compteur(), 1);
  const avant = await lire();
  assert.equal(avant.aValider, 1);
  assert.equal(avant.livrables[0].divergence, false);
  assert.notEqual(avant.livrables[0].hash, d.hash);
  h.statut = 'en-cours';
  assert.equal((await lire()).livrables[0].etat, 'en-cours');
});

test('commentaires réservés aux fiches éditables du projet concerné', () => {
  const { espace, projet, lire, h } = contexte();
  const p = enrichir(espace, projet());
  assert.ok(p.livrables[0].commentable && p.sources[0].commentable);
  assert.equal(enrichir(espace, { ...projet(), edition: null }).sources[0].commentable, false);
  h.projet = 'autre';
  assert.equal(lire().commentable, false);
  assert.equal(enrichir(espace, { ...projet(), slug: 'autre' }).livrables[0].commentable, true);
  h.projet = 'site-vitrine';
  const ancienneLecture = espace.o.lire;
  espace.o.lire = p => ({ ...ancienneLecture(p), editable: false });
  assert.equal(lire().commentable, false);
});

test('HTML local en attente, empreinte sensible au fichier et à la fiche', t => {
  const ctx = contexte();
  const sim = piece(t, ctx);
  const d = ctx.lire();
  assert.deepEqual([d.fichier, d.format, d.html], [attente, 'html', html]);
  assert.match(d.hash, /^[a-f0-9]{64}$/);
  assert.equal(ctx.lire().hash, d.hash);
  sim.buf = Buffer.from(html.replace('red', 'tan'));
  const edite = ctx.lire();
  assert.notEqual(edite.hash, d.hash);
  ctx.h.maj = '2026-12-22';
  assert.notEqual(ctx.lire().hash, edite.hash);
});

test('une page voisine reste lisible après validation, sans confusion avec la source', t => {
  const ctx = contexte();
  piece(t, ctx, voisin);
  assert.equal(ctx.lire().fichier, voisin);
  ctx.h.fichier = 'rapport.html';
  assert.equal(ctx.lire().fichier, voisin);
  delete ctx.h.fichier;
  const p = enrichir(ctx.espace, ctx.projet());
  assert.equal(p.livrables[0].html, html);
  assert.equal(p.sources[0].format, '');
});

test('refuser les chemins hors périmètre, cachés, générés et protocoles, signaler une pièce absente', t => {
  const ctx = contexte();
  const sim = piece(t, ctx);
  for (const p of ['../rapport.html', 'savoir/rapport.html', '/tmp/rapport.html',
    'outbox/sous/rapport.html', 'outbox/.html', 'outbox/.secret.html', 'outbox/index.html',
    'outbox/%2e%2e%2frapport.html', 'outbox/../outbox/rapport.html', 'https://exemple.invalid/a.html',
    'C:/outbox/rapport.html', '\\\\serveur\\partage\\rapport.html', 'outbox/rapport.html:flux.html',
    'outbox/rapport.svg', 'outbox/rapport.js', 'outbox/rapport.html?x', 'outbox/rapport\\autre.html']) {
    ctx.espace.fichiers.set(p, { p, s: 10 });
    ctx.h.fichier = p;
    const d = ctx.lire();
    assert.deepEqual([d.format, d.fichier, d.html, d.hash], ['unsupported', '', undefined, '']);
  }
  ctx.h.fichier = 'outbox/manquant.pdf';
  assert.equal(ctx.lire().format, 'missing');
  assert.equal(sim.ouvertures, 0);
});

test('refuser liens symboliques, liens physiques et substitution du fichier', t => {
  const ctx = contexte();
  const sim = piece(t, ctx);
  const chemin = sim.reel;
  sim.reel = '/autre/emplacement.html';
  assert.equal(ctx.lire().format, 'unsupported');
  assert.equal(sim.ouvertures, 0);
  sim.reel = chemin;
  sim.st.nlink = 2;
  assert.equal(ctx.lire().hash, '');
  sim.st.nlink = 1;
  sim.st.ino = 999;
  assert.equal(ctx.lire().format, 'unsupported');
});

test('refuser HTML actif, ressources externes, texte mal encodé et dépassement de 1 Mio', t => {
  const ctx = contexte();
  const sim = piece(t, ctx);
  for (const contenu of ['<script>test()</script>', '<meta http-equiv="refresh" content="0">',
    '<p onclick="test()">Texte</p>', '<img src="https://exemple.invalid">',
    '<style>p {background:url(a)}</style>', '<style>@import "x";</style>', Buffer.from([255]),
    '<p>' + 'a'.repeat(1024 * 1024) + '</p>']) {
    sim.buf = Buffer.from(contenu);
    const d = ctx.lire();
    assert.deepEqual([d.format, d.html, d.hash], ['unsupported', undefined, '']);
  }
});

for (const [ext, format, debut] of [['pdf', 'pdf', '%PDF-1.6'], ['png', 'image', '\x89PNG\r\n\x1a\n']]) {
  test('contrôler le contenu et limiter la taille de la pièce ' + ext, t => {
    const ctx = contexte();
    const p = 'outbox/Rapport été.' + ext;
    const sim = piece(t, ctx, p, Buffer.from(debut, 'latin1'));
    const d = ctx.lire();
    assert.deepEqual([d.fichier, d.format, d.html], [p, format, undefined]);
    assert.ok(d.hash);
    sim.buf = Buffer.from(html);
    assert.equal(ctx.lire().format, 'unsupported');
    ctx.espace.fichiers.get(p).s = 11 * 1024 * 1024;
    assert.equal(ctx.lire().format, 'unsupported');
    assert.equal(sim.ouvertures, 2);
  });
}
