'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

// Reproduit les seules opérations DOM autorisées au moteur de rendu.
class Element {
  constructor(tag) { this.tag = tag; this.nodes = []; this.style = {}; }
  append(n) { this.nodes.push(n); }
  set textContent(s) { this.nodes = [s]; }
  get textContent() { return this.nodes.map(n => typeof n === 'string' ? n : n.textContent).join(''); }
  get tags() { return this.nodes.filter(n => n instanceof Element).map(n => n.tag); }
  set innerHTML(_) { throw Error('HTML interdit'); }
}
const document = {
  createElement: tag => new Element(tag),
  createDocumentFragment: () => new Element('fragment')
};
const window = {};
const path = require.resolve('../web/smarty-markdown.js');
vm.runInNewContext(fs.readFileSync(path,'utf8'), {window,document});
const render = window.smartyMarkdown;

test('Titres, gras, code, numérotation et paragraphes', () => {
  const frag = render('## **Essais**\r\n### Priorité\n3. Vérifier `envoi()`\n4) __Confirmer__\n* Mobile\n+ Bureau\n\nUne **seule** demande.\nPuis tester.');
  assert.deepEqual(frag.tags, ['h3','h4','ol','ul','p']);
  assert.deepEqual(frag.nodes[0].tags, ['strong']);
  const list = frag.nodes[2];
  assert.equal(list.start, 3);
  assert.deepEqual(list.tags, ['li','li']);
  assert.deepEqual(list.nodes[0].tags,['code']);
  assert.deepEqual(list.nodes[1].tags,['strong']);
  assert.deepEqual(frag.nodes[3].tags, ['li','li']);
  assert.deepEqual(frag.nodes[4].tags, ['strong','br']);
});

test('Les anciennes réponses retrouvent leurs intertitres sans promouvoir la prose', () => {
  const frag = render('Pas encore.\n\nContrôles réalisés\n- Accueil intégré.\n- Photos prêtes.\n\nDécision de lancement\nCamille décidera.\n\nLien avec le délai\n\nTout dépend du test.');
  assert.deepEqual(frag.tags, ['p','h3','ul','h3','p','h3','p']);
  assert.equal(frag.nodes[3].textContent,'Décision de lancement');
  assert.deepEqual(render('Un contrôle reste à faire.\n- Envoi').tags, ['p','ul']);
  assert.deepEqual(render('Décision de lancement : elle appartient à Camille.').tags,['p']);
});

test('HTML et URL restent du texte dans chaque bloc', () => {
  const unsafe = '<img src=x onerror=alert(1)> [lien](javascript:alert())';
  const frag = render('# '+unsafe+'\n- **'+unsafe+'**\n\n'+unsafe+'\n```html\n'+unsafe+'\n```');
  assert.deepEqual(frag.tags,['h3','ul','p','pre']);
  assert.equal(frag.textContent, unsafe.repeat(4));
  assert.deepEqual(frag.nodes[0].tags,[]);
  assert.deepEqual(frag.nodes[1].nodes[0].tags,['strong']);
  assert.deepEqual(frag.nodes[2].tags,[]);
  assert.deepEqual(frag.nodes[3].tags,['code']);
});

test('Les marqueurs incomplets restent lisibles', () => {
  assert.equal(render('Texte **incomplet et `ouvert').textContent,'Texte **incomplet et `ouvert');
  assert.equal(render('```\n- **texte**').textContent,'- **texte**');
  assert.deepEqual(render('').tags,[]);
});

function tableau(wrapper) {
  assert.equal(wrapper.tag, 'div');
  assert.deepEqual(wrapper.tags, ['table']);
  const table = wrapper.nodes[0];
  assert.deepEqual(table.tags, ['thead', 'tbody']);
  const [head, body] = table.nodes;
  assert.deepEqual(head.tags, ['tr']);
  return [head.nodes[0], ...body.nodes];
}

test('Site vitrine affiche les cinq risques et conserve les recommandations après le tableau', () => {
  const frag = render([
    '### Risques et blocages au 21 décembre',
    '| Priorité | Risque | Faits constatés |',
    '|---|---|---|',
    '| 🔴 Critique | Demande de devis mobile | Bouton corrigé, réception et confirmation encore à tester. |',
    '| 🔴 Critique | Retard d’intégration | Trois pages et le formulaire restent à finaliser avant le 22 décembre. |',
    '| 🟠 Élevée | Validation du lancement | Décision de Camille attendue le 29 décembre, sous réserve de la recette mobile. |',
    '| 🟠 Élevée | Mise en production | Procédure inachevée et retour arrière non vérifié. |',
    '| 🟡 Modérée | Conformité graphique | Version 3 de la maquette encore à comparer à la version retenue. |',
    '', '## Hypothèses à surveiller', '- Un retard pourrait réduire le temps disponible.',
    '', '## Recommandations', '1. **Finaliser immédiatement** l’intégration et le formulaire.'
  ].join('\r\n'));
  assert.deepEqual(frag.tags, ['h4', 'div', 'h3', 'ul', 'h3', 'ol']);
  const [header, ...rows] = tableau(frag.nodes[1]);
  assert.deepEqual(header.tags, ['th', 'th', 'th']);
  assert.ok(header.nodes.every(cell => cell.scope === 'col'));
  assert.deepEqual(header.nodes.map(cell => cell.textContent), ['Priorité', 'Risque', 'Faits constatés']);
  assert.equal(rows.length, 5);
  for (const row of rows) {
    assert.equal(row.tag, 'tr');
    assert.deepEqual(row.tags, ['td', 'td', 'td']);
  }
  assert.equal(rows[0].nodes[0].textContent, '🔴 Critique');
  assert.equal(rows[4].nodes[1].textContent, 'Conformité graphique');
  assert.equal(frag.nodes[5].textContent, 'Finaliser immédiatement l’intégration et le formulaire.');
});

test('Colonnes alignées sans barres extérieures, avec gras, code et barre échappée', () => {
  const frag = render('Risque | État | Cas\n:--- | :---: | ---:\n**Mobile** | A \\| B | `test()`\nSuite de la réponse.');
  assert.deepEqual(frag.tags, ['div', 'p']);
  const [header, row] = tableau(frag.nodes[0]);
  for (const tr of [header, row]) {
    assert.deepEqual(tr.nodes.map(cell => cell.style.textAlign), ['left', 'center', 'right']);
  }
  assert.deepEqual(row.nodes.map(cell => cell.textContent), ['Mobile', 'A | B', 'test()']);
  assert.deepEqual(row.nodes[0].tags, ['strong']);
  assert.deepEqual(row.nodes[2].tags, ['code']);
  assert.equal(frag.nodes[1].textContent, 'Suite de la réponse.');
});

test('Les cellules et les en-têtes gardent le HTML et les liens comme texte inerte', () => {
  const html = '<img src=x onerror=alert(1)>';
  const url = '[lien](javascript:alert())';
  const frag = render('| '+html+' | B |\n|---|---|\n| '+url+' | '+html+' |');
  const [header, row] = tableau(frag.nodes[0]);
  for (const cell of [...header.nodes, ...row.nodes]) assert.deepEqual(cell.tags, []);
  assert.equal(header.nodes[0].textContent, html);
  assert.equal(row.nodes[0].textContent, url);
  assert.equal(row.nodes[1].textContent, html);
});

test('Les blocs de code et les lignes sans séparateur valide restent lisibles', () => {
  const source = '| A | B |\n|---|---|\n| un | deux |';
  const code = render('```md\n'+source+'\n```');
  assert.deepEqual(code.tags, ['pre']);
  assert.equal(code.textContent, source);
  for (const texte of ['A | B\nC | D', '| A | B |\n|---|texte|', '| A | B |\n|---|---|---|']) {
    const frag = render(texte);
    assert.deepEqual(frag.tags, ['p']);
    assert.equal(frag.textContent, texte.replace('\n', ''));
  }
});
