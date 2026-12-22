'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { appliquer, choix, description, verifierProjet } = require('../web/edition');

const texte = [
  '---', 'type: projet', 'maj: 2026-12-20', 'echeance: 2027-01-04', 'prochaine_etape: Relire', '---',
  '# Site vitrine', '## Jalons', '- [x] Cadrage · 2026-10-15', '  - [x] Réunion',
  '- [ ] Recette', '  - [x] Vérifier', '  - [ ] Corriger', '- [ ] Lancement', '',
  '## Tâches', '- [X] Relancer', '- [ ] Annoncer', '', '## Décisions', '- Garder Astro  ',
  '## Sources', '- [Maquette](../savoir/plan.md)', ''
].join('\n');
const projet = {
  slug: 'site-vitrine', maj: '2026-12-20', prochaine: 'Relire', echeance: '2027-01-04',
  jalons: [
    { ligne: 8, fait: true, nom: 'Cadrage', date: '2026-10-15', taches: [
      { ligne: 9, fait: true, texte: 'Réunion' }
    ] },
    { ligne: 10, fait: false, nom: 'Recette', date: '', taches: [
      { ligne: 11, fait: true, texte: 'Vérifier' }, { ligne: 12, fait: false, texte: 'Corriger' }
    ] },
    { ligne: 13, fait: false, nom: 'Lancement', date: '', taches: [] }
  ],
  taches: [{ ligne: 16, fait: true, texte: 'Relancer' }, { ligne: 17, fait: false, texte: 'Annoncer' }]
};

const jour = '2026-12-22';
const attendu = texte.replace(projet.maj, jour).replace('Relire', 'Corriger');
const modifier = op => appliquer(texte, projet, op, jour);

test('cocher, décocher et préserver les autres octets, même en CRLF sans saut final', () => {
  const op = { type: 'cocher', ligne: 12, fait: true };
  const coche = attendu.replace('etape: Corriger', 'etape: Annoncer').replace('[ ] Corriger', '[x] Corriger');
  assert.equal(modifier(op), coche);
  assert.equal(modifier({ type: 'cocher', ligne: 16, fait: false }), attendu.replace('[X]', '[ ]'));
  const crlf = s => s.slice(0, -1).replaceAll('\n', '\r\n');
  assert.equal(appliquer(crlf(texte), projet, op, jour), crlf(coche));
  assert.equal(modifier({ ...op, fait: false }), texte);
});

test('ajouter, renommer et déplacer dans les deux sens en conservant la coche', () => {
  const op = { type: 'tache', ligne: null, jalon: null, texte: 'Écrire' };
  assert.equal(modifier(op), attendu.replace('Annoncer', 'Annoncer\n- [ ] Écrire'));
  assert.equal(modifier({ ...op, jalon: 13 }), attendu.replace('Lancement', 'Lancement\n  - [ ] Écrire'));
  assert.equal(modifier({ ...op, ligne: 11, jalon: 10 }), attendu.replace('Vérifier', 'Écrire'));
  assert.equal(modifier({ ...op, ligne: 11 }), attendu.replace('  - [x] Vérifier\n', '')
    .replace('Annoncer', 'Annoncer\n- [x] Écrire'));
  assert.equal(modifier({ ...op, ligne: 16, jalon: 10 }), attendu.replace('- [X] Relancer\n', '')
    .replace('[ ] Corriger', '[ ] Corriger\n  - [X] Écrire'));
  assert.equal(modifier({ ...op, ligne: 12, jalon: 13 }), attendu.replace('etape: Corriger', 'etape: Écrire').replace('  - [ ] Corriger\n', '')
    .replace('Lancement', 'Lancement\n  - [ ] Écrire'));
});

test('changer l’ordre seulement entre voisins d’un même groupe', () => {
  const op = { type: 'ordre', ligne: 12, sens: -1 };
  const inverse = attendu.replace('  - [x] Vérifier\n  - [ ] Corriger', '  - [ ] Corriger\n  - [x] Vérifier');
  assert.equal(modifier(op), inverse);
  assert.equal(modifier({ ...op, ligne: 11, sens: 1 }), inverse);
  assert.equal(modifier({ ...op, ligne: 17 }), attendu.replace('- [X] Relancer\n- [ ] Annoncer',
    '- [ ] Annoncer\n- [X] Relancer'));
  assert.throws(() => modifier({ ...op, sens: 1 }), /limite/);
  assert.throws(() => modifier({ ...op, sens: 0 }), /Sens/);
});

test('créer un jalon daté, renommer et retirer la date sans toucher aux tâches', () => {
  const op = { type: 'jalon', nom: 'Suivi', date: '2028-02-29', ligne: null };
  assert.equal(modifier(op), attendu.replace('Lancement', 'Lancement\n- [ ] Suivi · 2028-02-29'));
  assert.equal(modifier({ ...op, ligne: 10 }), attendu.replace('Recette', 'Suivi · 2028-02-29'));
  assert.equal(modifier({ ...op, ligne: 8, date: '' }), attendu.replace('Cadrage · 2026-10-15', 'Suivi'));
  assert.throws(() => modifier({ ...op, date: '2027-02-29' }), /date/);
  assert.throws(() => modifier({ ...op, nom: 'Étape · 50 %' }), /séparateur/);
});

test('clôture explicite, tâches terminées requises et réouverture avant modification', () => {
  const op = { type: 'clore', ligne: 10, fait: true };
  assert.throws(() => modifier(op), /Termine toutes/);
  assert.equal(modifier({ ...op, ligne: 13 }), attendu.replace('[ ] Lancement', '[x] Lancement'));
  assert.equal(modifier({ ...op, ligne: 8, fait: false }), attendu.replace('[x] Cadrage', '[ ] Cadrage'));
  const fini = structuredClone(projet);
  fini.jalons[1].taches[1].fait = true;
  const cocher = s => s.replace('[ ] Corriger', '[x] Corriger');
  assert.equal(appliquer(cocher(texte), fini, op, jour), cocher(attendu).replace('etape: Corriger', 'etape: Annoncer').replace('[ ] Recette', '[x] Recette'));
  for (const action of [
    { type: 'cocher', ligne: 9, fait: false },
    { type: 'ordre', ligne: 9, sens: -1 },
    { type: 'tache', ligne: 9, jalon: null, texte: 'Déplacer' },
    { type: 'tache', ligne: 11, jalon: 8, texte: 'Importer' },
    { type: 'tache', ligne: null, jalon: 8, texte: 'Ajouter' }
  ]) assert.throws(() => modifier(action), /Rouvre/);
});

const marque = '<!-- atelier-projets:prochaine -->';

test('le calcul suit la fiche même sans texte, avec dates inversées, homonymes et ancienne priorité', () => {
  const p = structuredClone(projet);
  p.prochaine = 'Annoncer';
  p.jalons[0].taches[0].fait = false; // Incohérence historique, le jalon clos reste exclu.
  p.jalons[1].date = '2028-01-01';
  p.jalons[2].date = '2027-01-01';
  p.jalons[2].taches = [{ ligne: 14, texte: 'Corriger', fait: false }];
  const plan = choix(null, p);
  assert.deepEqual(plan.ouvertes.map(({ t, g }) => [t.ligne, g.ligne]), [[12, 10], [14, 13], [17, null]]);
  assert.equal(plan.cible, plan.ouvertes[0]);
  assert.equal(plan.cible.t, p.jalons[1].taches[1]);
  assert.equal(plan.cible.g, p.jalons[1]);
  assert.deepEqual(choix(texte.replace('Annoncer', 'Annoncer\n  ' + marque), p), plan);
  assert.deepEqual(choix(undefined, { jalons: [], taches: [] }), { cible: null, ouvertes: [] });
});

test('la fiche ne choisit plus la priorité, seule une échéance modifiée déclenche une écriture', () => {
  const op = { type: 'fiche', suivante: 17, prochaine: 'Ancien choix', echeance: '' };
  assert.equal(modifier(op), attendu.replace(' 2027-01-04', ''));
  assert.equal(modifier({ ...op, echeance: projet.echeance }), texte);
  assert.throws(() => modifier({ ...op, echeance: '2027-02-29' }), /date/);
  assert.equal(modifier({ type: 'tache', ligne: 12, texte: 'Corriger', jalon: 10 }), texte);
});

test('la migration corrige uniquement prochaine_etape et efface les repères sans modifier les notes', () => {
  const op = { type: 'synchroniser' };
  const notes = '  Vérifier la page mobile.  \n  Exemple ' + marque + ' conservé.';
  const origine = texte.replace('Annoncer', 'Annoncer\n  ' + marque + '\n' + notes);
  const resultat = texte.replace('Relire', 'Corriger').replace('Annoncer', 'Annoncer\n' + notes);
  assert.equal(description(origine, 17), notes.split('\n').map(l => l.trim()).join('\n'));
  assert.equal(appliquer(origine, projet, op), resultat);
  assert.equal(appliquer(resultat, { ...projet, prochaine: 'Corriger' }, op, jour), resultat);
  const crlf = s => s.replaceAll('\n', '\r\n');
  assert.equal(appliquer(crlf(origine), projet, op, jour), crlf(resultat));
  assert.equal(appliquer(origine, projet, { type: 'cocher', ligne: 12, fait: false }, jour), origine);
  assert.equal(appliquer(origine, projet, { type: 'fiche', echeance: '' }, jour),
    resultat.replace(projet.maj, jour).replace(' 2027-01-04', ''));
});

test('décocher, réordonner ou renommer modifie immédiatement la première tâche publiée', () => {
  const decoche = modifier({ type: 'cocher', ligne: 11, fait: false });
  assert.equal(decoche, attendu.replace('etape: Corriger', 'etape: Vérifier').replace('[x] Vérifier', '[ ] Vérifier'));
  const p = structuredClone(projet);
  p.maj = jour;
  p.prochaine = 'Vérifier';
  p.jalons[1].taches[0].fait = false;
  const ordre = appliquer(decoche, p, { type: 'ordre', ligne: 12, sens: -1 }, jour);
  assert.ok(ordre.includes('prochaine_etape: Corriger\n'));
  assert.ok(ordre.includes('[ ] Corriger\n  - [ ] Vérifier'));
  assert.equal(choix(null, p).cible.t.texte, 'Vérifier');
  assert.equal(modifier({ type: 'tache', ligne: 12, jalon: 10, texte: 'Retester' }),
    attendu.replaceAll('Corriger', 'Retester'));
});

test('les notes suivent la tâche lors d’un transfert et d’une permutation, sans ancien marqueur', () => {
  const origine = texte.replace('Annoncer', 'Annoncer\n  ' + marque + '\n  Relire la page.\n  Confirmer.');
  const transfert = appliquer(origine, projet, { type: 'tache', ligne: 17, jalon: 10, texte: 'Diffuser' }, jour);
  assert.equal(transfert, attendu.replace('- [ ] Annoncer\n', '')
    .replace('[ ] Corriger', '[ ] Corriger\n  - [ ] Diffuser\n    Relire la page.\n    Confirmer.'));
  const ordre = appliquer(origine, projet, { type: 'ordre', ligne: 17, sens: -1 }, jour);
  assert.equal(ordre, attendu.replace('- [X] Relancer\n- [ ] Annoncer',
    '- [ ] Annoncer\n  Relire la page.\n  Confirmer.\n- [X] Relancer'));
  const versLibres = modifier({ type: 'tache', ligne: 12, jalon: null, texte: 'Corriger' });
  assert.ok(versLibres.includes('prochaine_etape: Annoncer\n'));
  assert.ok(versLibres.includes('Annoncer\n- [ ] Corriger'));
});

test('passer aux transversales puis vider le champ, ou ajouter une tâche dans un jalon prioritaire', () => {
  const p = structuredClone(projet);
  p.jalons[1].taches[1].fait = true;
  const base = texte.replace('[ ] Corriger', '[x] Corriger');
  assert.equal(choix(null, p).cible.g.ligne, null);
  const fin = appliquer(base, p, { type: 'cocher', ligne: 17, fait: true }, jour);
  assert.equal(fin, base.replace('prochaine_etape: Relire', 'prochaine_etape:').replace(projet.maj, jour)
    .replace('[ ] Annoncer', '[x] Annoncer'));
  const ajout = appliquer(base, p, { type: 'tache', ligne: null, jalon: 13, texte: 'Lancer' }, jour);
  assert.ok(ajout.includes('prochaine_etape: Lancer\n'));
  p.taches[1].fait = true;
  assert.deepEqual(choix(null, p), { cible: null, ouvertes: [] });
  assert.equal(appliquer(base.replace('[ ] Annoncer', '[x] Annoncer'), p, { type: 'synchroniser' }),
    fin.replace(jour, projet.maj));
});

test('rouvrir un jalon réintègre ses éventuelles tâches ouvertes', () => {
  const p = structuredClone(projet);
  p.jalons[0].taches[0].fait = false;
  const origine = texte.replace('[x] Réunion', '[ ] Réunion');
  const ouvert = appliquer(origine, p, { type: 'clore', ligne: 8, fait: false }, jour);
  assert.equal(ouvert, origine.replace('[x] Cadrage', '[ ] Cadrage').replace(projet.maj, jour)
    .replace('Relire', 'Réunion'));
});

test('refuser les références périmées, les slugs invalides et les opérations mal formées', () => {
  const op = { type: 'cocher', ligne: 11, fait: false };
  for (const modifie of [
    texte.replace('Vérifier', 'Valider'), texte.replace('Relire', 'Tester'),
    texte.replace('Recette', 'Publication'), texte.replace('Lancement', 'Lancement\n- [ ] Nouveau'),
    texte.replace('## Jalons', '## Autre'), texte.replace('[x] Vérifier', '[ ] Vérifier')
  ]) assert.throws(() => appliquer(modifie, projet, op, jour), /Recharge/);
  assert.throws(() => appliquer(texte, { ...projet, slug: '../autre' }, op, jour), /Identifiant/);
  assert.throws(() => appliquer(texte, projet, op, ''), /date/);
  for (const invalide of [
    { ...op, ligne: '11' }, { ...op, ligne: 20 }, { ...op, fait: 'false' }, { type: 'supprimer' },
    { type: 'tache', ligne: 11, jalon: 42, texte: 'Erreur' },
    { type: 'tache', ligne: null, jalon: null, texte: '<modèle>' },
    { type: 'tache', ligne: 11, jalon: 10, texte: 'Mal\n## Sources' }
  ]) assert.throws(() => modifier(invalide));
});

test('fiche minimale sans sections, échéance ou date de mise à jour', () => {
  const contenu = '---\r\ntype: projet\r\nstatut: abandonne\r\n---\r\n# Piste audio\r\n\r\n## Décisions\r\n- Arrêt';
  const p = {slug:'idee-service',jalons:[],taches:[]};
  const action = op => appliquer(contenu, p, op, jour);
  const avecMaj = contenu.replace('statut: abandonne', 'statut: abandonne\r\nmaj: '+jour);
  assert.doesNotThrow(() => verifierProjet(contenu, p));
  assert.equal(action({type:'fiche',echeance:''}),contenu);
  assert.equal(action({type:'fiche',echeance:jour}), avecMaj.replace('maj:', 'echeance: '+jour+'\r\nmaj:'));
  assert.equal(action({type:'jalon',ligne:null,nom:'Essai',date:''}),avecMaj+'\r\n\r\n## Jalons\r\n- [ ] Essai');
  assert.equal(action({type:'tache',ligne:null,jalon:null,texte:'Relancer'}),
    avecMaj.replace('maj:', 'prochaine_etape: Relancer\r\nmaj:')+'\r\n\r\n## Tâches\r\n- [ ] Relancer');
  const avecNote = contenu.replace('statut:', 'prochaine_etape: Dossier arrêté\r\nstatut:');
  assert.ok(appliquer(avecNote, {...p,prochaine:'Dossier arrêté'}, {type:'fiche',echeance:jour},jour)
    .includes('prochaine_etape: Dossier arrêté'));
  for (const slug of ['', ['nom'], '../nom', 'nom/nom', 'nom.md', '-nom', 'nom-', 'a'.repeat(181)]) {
    assert.throws(() => verifierProjet(contenu, {...p,slug}));
  }
  assert.throws(() => verifierProjet(contenu+'\r\n## Tâches\r\n## Taches supplémentaires', p));
  assert.throws(() => verifierProjet(contenu.replace('statut:', 'maj:\r\nmaj:\r\nstatut:'), p));
});

test('financement bloqué, pourcentage manuel, sous-tâche et autres rubriques préservés', () => {
  const contenu = ['---','type: projet','statut: bloque','maj: '+jour,'prochaine_etape: Revoir','---',
    '## Jalons','- [ ] Pièces · 35 % · 2026-12-18','## Tâches',
    '- [ ] Revoir','  - [ ] Rapprocher','- [ ] Demander','## Autre','- [ ] Hors liste',''].join('\n');
  const p = {slug:'financement',maj:jour,prochaine:'Revoir',
    jalons:[{ligne:7,nom:'Pièces',date:'2026-12-18',pct:35,fait:false,taches:[]}],
    taches:[{ligne:9,texte:'Revoir',fait:false},{ligne:11,texte:'Demander',fait:false}]};
  const action = op => appliquer(contenu,p,op,jour);
  const jalon = {type:'jalon',ligne:7,nom:'Pièces à fournir',date:'2026-12-28'};
  assert.equal(action(jalon), contenu.replace('Pièces',jalon.nom).replace('2026-12-18',jalon.date));
  assert.equal(action({...jalon,date:''}), contenu.replace('Pièces',jalon.nom).replace(' · 2026-12-18',''));
  assert.equal(action({type:'priorite',ligne:11,rang:1}),contenu.replace('etape: Revoir','etape: Demander')
    .replace('- [ ] Revoir\n  - [ ] Rapprocher\n- [ ] Demander','- [ ] Demander\n- [ ] Revoir\n  - [ ] Rapprocher'));
  assert.equal(action({type:'tache',ligne:9,jalon:null,texte:'Vérifier'}),contenu.replaceAll('Revoir','Vérifier'));
  assert.throws(()=>action({type:'tache',ligne:9,jalon:7,texte:'Revoir'}),/sous-tâches/);
});

test('gabarit avec exemples laissés en place, détection des sections sans accents', () => {
  const contenu = ['---','type: projet','---','# Exemple','## Jalons','- [ ] <un jalon>',
    '## Taches à faire','- [ ] <une tâche>',''].join('\n');
  const p={slug:'demonstration-2',jalons:[],taches:[]};
  const r=appliquer(contenu,p,{type:'tache',ligne:null,jalon:null,texte:'Test'},jour);
  assert.ok(r.endsWith('## Taches à faire\n- [ ] Test\n- [ ] <une tâche>\n'));
  assert.equal(r.match(/## T/g).length,1);
});

const ressources = [
  '### Outils et ressources', '', '- Un outil', '- [Notice](notice.md) · à consulter',
  '#### Pour aller plus loin', '* [Exemple](https://example.org/)', '+ Conseils', '  - Détails', '- [X](x.md)', ''
].join('\n');

test('conserver les listes documentaires après les tâches, en LF et CRLF', () => {
  for (const sep of ['\n', '\r\n']) {
    const avecRessources = s => s.replace('## Décisions', ressources + '\n## Décisions').replaceAll('\n', sep);
    const original = avecRessources(texte);
    const ops = [
      { type: 'cocher', ligne: 17, fait: true },
      { type: 'tache', ligne: 17, jalon: null, texte: 'Relire la notice' },
      { type: 'tache', ligne: null, jalon: null, texte: 'Ajouter une photo' },
      { type: 'tache', ligne: 17, jalon: 13, texte: 'Annoncer' },
      { type: 'tache', ligne: 12, jalon: null, texte: 'Corriger' },
      { type: 'ordre', ligne: 17, sens: -1 }
    ];
    for (const op of ops) {
      assert.equal(appliquer(original, projet, op, jour), avecRessources(modifier(op)));
    }
    const ouvertes = { ...projet, taches: projet.taches.map(t => ({ ...t, fait: false })) };
    const priorite = { type: 'priorite', ligne: 17, rang: 1 };
    const base = texte.replace('[X]', '[ ]');
    assert.equal(appliquer(avecRessources(base), ouvertes, priorite, jour),
      avecRessources(appliquer(base, ouvertes, priorite, jour)));
  }
});

test('insérer la première tâche avant les ressources, sans saut final', () => {
  const contenu = '---\ntype: projet\n---\n## Tâches\n\n' + ressources.trimEnd();
  const p = { slug: 'documentation', jalons: [], taches: [] };
  const op = { type: 'tache', ligne: null, jalon: null, texte: 'Préparer' };
  const ajoute = appliquer(contenu, p, op, jour);
  assert.ok(ajoute.endsWith('## Tâches\n- [ ] Préparer\n\n' + ressources.trimEnd()));
});

test('refuser les cases inconnues et les listes ambiguës en dehors des ressources finales', () => {
  const apres = suite => texte.replace('## Décisions', suite + '\n## Décisions');
  for (const ligne of ['- [ ] Oubli', '* [x] Fait', '+ [X] Fait', '  - [ ] Oubli', '-   [ ] Oubli']) {
    assert.throws(() => verifierProjet(apres(ressources + ligne), projet), /Recharge/);
  }
  for (const suite of ['- Liste sans titre', '###Sans espace\n- Liste', '####### Titre\n- Liste']) {
    assert.throws(() => verifierProjet(apres(suite), projet), /Recharge/);
  }
  assert.throws(() => verifierProjet(texte.replace('## Tâches', ressources + '## Tâches'), projet), /Recharge/);
});
const enCours = '<!-- projet-plus:en-cours -->';

test('Kanban, démarrer et remettre à faire sans changer la prochaine action ni les notes', () => {
  const op = { type: 'cocher', ligne: 17, fait: false, enCours: true };
  const notes = '  - [ ] Appeler\n  Note avec ' + enCours + ' dans le texte.';
  const source = texte.replace('Annoncer', 'Annoncer\n' + notes).replaceAll('\n', '\r\n');
  const debut = appliquer(source, projet, op, jour);
  const base = source.replace(projet.maj, jour);
  assert.equal(debut, base.replace('Annoncer', 'Annoncer\r\n  ' + enCours));
  assert.equal(description(debut, 17), notes.split('\n').map(l => l.trim()).join('\n'));
  const p = structuredClone(projet);
  p.maj = jour;
  p.taches[1].enCours = true;
  assert.equal(appliquer(debut, p, op, jour), debut);
  assert.equal(appliquer(debut, p, { ...op, enCours: false }, jour), base);
  assert.equal(appliquer(debut, p, { type: 'cocher', ligne: 17, fait: true }, jour),
    base.replace('Relire', 'Corriger').replace('[ ] Annoncer', '[x] Annoncer'));
});

test('Kanban, rouvrir dans En cours, terminer et clore explicitement le jalon', () => {
  const op = { type: 'cocher', ligne: 12, fait: false, enCours: true };
  const fini = structuredClone(projet);
  fini.jalons[1].taches[1].fait = true;
  const debut = appliquer(texte.replace('[ ] Corriger', '[x] Corriger'), fini, op, jour);
  assert.equal(debut, attendu.replace('[ ] Corriger', '[ ] Corriger\n    ' + enCours));
  const p = structuredClone(projet);
  p.maj = jour;
  p.prochaine = 'Corriger';
  p.jalons[1].taches[1].enCours = true;
  p.jalons[2].ligne++;
  p.taches.forEach(t => t.ligne++);
  const terminer = { type: 'cocher', ligne: 12, fait: true };
  assert.equal(appliquer(debut, p, terminer, jour), modifier(terminer));
  assert.equal(appliquer(debut, p, { ...terminer, clore: true }, jour),
    modifier(terminer).replace('[ ] Recette', '[x] Recette'));
  assert.throws(() => modifier({ ...op, ligne: 9 }), /Rouvre/);
  assert.throws(() => modifier({ ...op, fait: true }));
  assert.throws(() => modifier({ ...op, enCours: 'false' }));
});

test('Kanban, le marqueur suit uniquement la bonne tâche homonyme après déplacement et renommage', () => {
  const p = structuredClone(projet);
  p.taches = [{ ligne: 16, fait: false, texte: 'Annoncer' }, { ...p.taches[1], enCours: true }];
  const suite = '\n  ' + enCours + '\n  Prévenir Camille.';
  const deux = '- [ ] Annoncer\n- [ ] Annoncer';
  const base = texte.replace('- [X] Relancer\n- [ ] Annoncer', deux + suite);
  const maj = base.replace(projet.maj, jour).replace('Relire', 'Corriger');
  const permutation = maj.replace(deux + suite, '- [ ] Annoncer' + suite + '\n- [ ] Annoncer');
  for (const op of [{ type: 'ordre', sens: -1 }, { type: 'priorite', rang: 1 }]) {
    assert.equal(appliquer(base, p, { ...op, ligne: 17 }, jour), permutation);
  }
  const transfert = { type: 'tache', ligne: 17, jalon: 13, texte: 'Diffuser' };
  assert.equal(appliquer(base, p, transfert, jour), maj.replace(deux + suite, '- [ ] Annoncer')
    .replace('Lancement', 'Lancement\n  - [ ] Diffuser' + suite.replaceAll('\n', '\n  ')));
});

test('Kanban, la relecture distingue les tâches en cours sur une fiche en lecture seule', () => {
  const { detail } = require('../lib/projets');
  const contenu = texte.replace('Annoncer', 'Annoncer\n  ' + enCours);
  const d = { ...structuredClone(projet), header: { type: 'projet', statut: 'actif' }, livrables: [], sources: [] };
  const o = { cible: rel => ({ rel }), lire: () => ({ content: contenu }), lireProjet: () => d };
  const relu = detail({ o, statuts: ['actif'] }, projet.slug, { p: 'projets/site-vitrine.md' }, false);
  assert.equal(relu.taches[1].enCours, true);
  assert.equal(relu.taches[1].fait, false);
  assert.ok(!relu.jalons[1].taches[1].enCours);
  assert.equal(relu.faites, 3);
  assert.deepEqual(d.taches, projet.taches);
});
