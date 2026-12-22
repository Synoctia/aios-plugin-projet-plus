'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { catalogue, preparer, normaliser } = require('../lib/propositions');
const { appliquer } = require('../web/edition');
const jour = '2026-12-21';
const libres = 'Tâches transversales';
const contenu = [
  '---','type: projet','maj: 2026-12-19','echeance: 2027-01-04','prochaine_etape: Installer Astro','---',
  '## Jalons', '- [x] Cadrage','  - [x] Choisir la charte','- [ ] Intégration · 2026-12-22',
  '  - [ ] Installer Astro','    Vérifier la version.','  - [x] Photos','    Conserver les originaux.',
  '  - [ ] Intégrer les pages','  - [ ] Finaliser le formulaire', '    Tester.', '    Vérifier.',
  '- [ ] Recette', '  - [ ] Tester sur mobile', '','## Tâches',
  '- [ ] Préparer l’annonce', '  Prévenir Camille.','- [ ] Relire le devis', '', '## Décisions', 'Attendre la recette.'
].join('\r\n');
const tache = (ligne, texte, fait=false) => ({ ligne, texte, fait });
const p = {
  slug:'site-vitrine', maj:'2026-12-19', echeance:'2027-01-04', prochaine:'Installer Astro',
  jalons:[
    { ligne:7, nom:'Cadrage', fait:true, taches:[tache(8,'Choisir la charte',true)] },
    { ligne:9, nom:'Intégration', fait:false, date:'2026-12-22', taches:[
      tache(10,'Installer Astro'),tache(12,'Photos',true),tache(14,'Intégrer les pages'),tache(15,'Finaliser le formulaire')
    ] },
    { ligne:18, nom:'Recette', fait:false, taches:[tache(19,'Tester sur mobile')] }
  ],
  taches:[tache(22,'Préparer l’annonce'),tache(24,'Relire le devis')],
  edition:{content:contenu,hash:'test'}
};
const op = {type:'ajouter',jalon:'Recette',tache:'',texte:'Simuler une erreur réseau',cible:'',rang:0};
const rank = {type:'priorite',jalon:'Intégration',tache:'Finaliser le formulaire',texte:'',cible:'',rang:1};
const sim = mod => preparer(p, {...op,...mod},jour);
const lignes = r => r.content.split('\r\n');

test('catalogue des seules tâches et destinations ouvertes',()=>{
  assert.deepEqual(catalogue(p),[
    {nom:'Intégration',ouvertes:['Installer Astro','Intégrer les pages','Finaliser le formulaire']},
    {nom:'Recette',ouvertes:['Tester sur mobile']},
    {nom:libres,ouvertes:['Préparer l’annonce','Relire le devis']}
  ]);
});

test('aperçu d’ajout et modification, mise à jour de la prochaine étape sans mutation de la fiche',()=>{
  const avant=structuredClone(p);
  const a=sim({});
  assert.equal(a.avant,'');
  assert.equal(a.apres,op.texte);
  assert.equal(a.ligne,20);
  assert.equal(lignes(a)[a.ligne],'  - [ ] '+op.texte);
  const b=sim({type:'modifier',jalon:'Intégration',tache:p.prochaine,texte:'Vérifier Astro'});
  assert.equal(b.avant,p.prochaine);
  assert.equal(b.apres,b.prochaine);
  assert.equal(b.prochaine,'Vérifier Astro');
  assert.equal(b.content,contenu.replaceAll('Installer Astro','Vérifier Astro').replace(p.maj,jour));
  assert.deepEqual(p,avant);
});

test('rang absolu entre tâches ouvertes avec notes et tâches terminées intercalées',()=>{
  const r=sim(rank);
  assert.equal(r.prochaine,rank.tache);
  assert.equal(r.avant,'Priorité 3 sur 3');
  assert.equal(r.apres,'Priorité 1 sur 3');
  assert.equal(r.ligne,10);
  const original=contenu.split('\r\n');
  assert.deepEqual(lignes(r).slice(10,18),[15,16,17,12,13,10,11,14].map(i=>original[i]));
  const fin=sim({...rank,tache:p.prochaine,rang:3});
  assert.equal(fin.prochaine,'Intégrer les pages');
  assert.equal(fin.ligne,16);
  const transverse=sim({...rank,jalon:libres,tache:'Relire le devis'});
  assert.equal(transverse.ligne,22);
  assert.equal(transverse.prochaine,p.prochaine);
  assert.equal(lignes(transverse)[24],'  Prévenir Camille.');
  for(const [ligne,rang] of [[12,1],[10,0],[10,4],[10,1.5],[10,'1']])
    assert.throws(()=>appliquer(contenu,p,{type:'priorite',ligne,rang},jour));
});

test('déplacement avec notes dans les deux sens et entre jalons',()=>{
  const opMove={type:'deplacer',tache:p.prochaine,jalon:'Intégration',cible:libres,texte:''};
  const r=sim(opMove);
  assert.equal(r.avant,opMove.jalon);
  assert.equal(r.apres,libres);
  assert.equal(r.prochaine,'Intégrer les pages');
  assert.deepEqual(lignes(r).slice(r.ligne,r.ligne+2),['- [ ] Installer Astro','  Vérifier la version.']);
  const rev=sim({...opMove,tache:'Préparer l’annonce',jalon:libres,cible:'Recette'});
  assert.equal(rev.ligne,20);
  assert.equal(lignes(rev)[21],'    Prévenir Camille.');
  const phase=sim({...opMove,cible:'Recette'});
  assert.equal(phase.ligne,18);
  assert.equal(lignes(phase)[19],'    Vérifier la version.');
});

test('détection des doublons et références ambiguës, périmées ou terminées',()=>{
  assert.equal(normaliser('PRÉPARER L’ANNONCE.'),normaliser("Préparer  l'annonce"));
  for (const mod of [
    {texte:'preparer l annonce!'}, {texte:'choisir-la-charte'}, {texte:'PHOTOS'},
    {jalon:'Cadrage'}, {jalon:'recette'}, {...rank,tache:'Photos'}, {...rank,tache:'Installer ASTRO'},
    {...rank,rang:3}, {...rank,rang:4}, {type:'modifier',tache:'Tester sur mobile',texte:'Tester sur mobile'},
    {type:'deplacer',tache:'Tester sur mobile',texte:'',cible:'Recette'}
  ]) assert.throws(()=>sim(mod));
  const clone=structuredClone(p);
  clone.jalons[1].nom='Recette';
  assert.throws(()=>preparer(clone,op,jour),/ambigu/);
  const stale=structuredClone(p);
  stale.edition.content=contenu.replace('Tester sur mobile','Tester sur grand écran');
  assert.throws(()=>preparer(stale,op,jour),/Recharge/);
});

test('aucune opération libre, insertion hors liste ou injection de balisage',()=>{
  for (const mod of [
    {type:'cocher'},{type:'supprimer'},{jalon:null},{tache:'Autre'},{cible:'Recette'},{rang:'0'},
    {ligne:1},{__proto__:null,autre:false},{texte:'A\n## Décisions'}, {texte:'\u202eRisque'},
    {texte:'---'},{texte:'Tester # tag'},{texte:'<em>Urgent</em>'},{texte:'[page](https://exemple.fr)'},
    {texte:' '},{texte:'X'.repeat(241)},{texte:234}
  ]) assert.throws(()=>sim(mod));
  assert.throws(()=>preparer({...p,slug:'autre/projet'},op,jour));
});

test('une proposition pour un nouveau projet crée la première section de tâches', () => {
  const nouveau = { slug:'projet-2', jalons:[], taches:[], edition:{content:'---\ntype: projet\n---\n# Exemple\n'} };
  const suggestion = preparer(nouveau,{...op,jalon:libres},jour);
  assert.equal(suggestion.prochaine,op.texte);
  assert.equal(suggestion.content.split('\n')[suggestion.ligne],'- [ ] '+op.texte);
  assert.ok(suggestion.content.endsWith('## Tâches\n- [ ] '+op.texte+'\n'));
  assert.equal(catalogue(nouveau).length,1);
});

test('destination avec pourcentage manuel et date préservée', () => {
  const projet = structuredClone(p);
  projet.slug='financement';
  projet.edition.content=contenu.replace('Intégration ·','Intégration · 35 % ·');
  const suggestion=preparer(projet,{...op,jalon:'Intégration'},jour);
  assert.ok(suggestion.content.includes('Intégration · 35 % · 2026-12-22'));
  assert.equal(lignes(suggestion)[suggestion.ligne],'  - [ ] '+op.texte);
});

test('terminer une tâche actualise la suite et laisse son jalon ouvert',()=>{
  const terminer={type:'terminer',texte:'',tache:p.prochaine,jalon:'Intégration'};
  const vue=sim(terminer);
  assert.equal(vue.prochaine,'Intégrer les pages');
  assert.match(vue.content,/  - \[x\] Installer Astro/);
  const fin=sim({...terminer,jalon:'Recette',tache:'Tester sur mobile'});
  assert.match(fin.content,/- \[ \] Recette\r\n  - \[x\] Tester sur mobile/);
  assert.ok(fin.impact.length);
  assert.throws(()=>sim({...terminer,tache:'Photos'}));
  assert.throws(()=>sim({...terminer,texte:'Renommer'}));
});

test('Smarty termine la bonne tâche en cours et préserve la suivante',()=>{
  const source=structuredClone(p);
  source.edition.content=contenu.replace('  Prévenir Camille.', '  <!-- projet-plus:en-cours -->');
  const vue=preparer(source,{...op,type:'terminer',jalon:libres,tache:'Préparer l’annonce',texte:''},jour);
  assert.equal(vue.avant,'En cours');
  assert.equal(vue.apres,'Terminée');
  assert.ok(!vue.content.includes('projet-plus:en-cours'));
  assert.ok(vue.content.includes('- [x] Préparer l’annonce\r\n- [ ] Relire le devis'));
});

test('cases indépendantes, parent exact, fins de ligne et autres champs préservés',()=>{
  const source=structuredClone(p);
  const avant=source.edition.content=contenu.replace('  Prévenir Camille.','  - [ ] Relire la pièce');
  const op={type:'terminer-sous-tache',jalon:libres,tache:'Préparer l’annonce',texte:'',cible:'Relire la pièce',rang:0};
  const enfant=preparer(source,op,jour);
  assert.equal(enfant.content,avant.replace(p.maj,jour).replace('[ ] Relire la pièce','[x] Relire la pièce'));
  assert.equal(enfant.prochaine,p.prochaine);
  const parent=preparer(source,{...op,type:'terminer',cible:''},jour);
  assert.match(parent.content,/\[x\] Préparer l’annonce\r\n  - \[ \] Relire la pièce/);
  assert.throws(()=>preparer(source,{...op,tache:'Relire le devis'},jour));
  assert.throws(()=>preparer(source,{...op,cible:'Relire'},jour));
  for(const cellule of ['    - [ ]','  - [x]','  * [ ]']){
    source.edition.content=avant.replace('  - [ ] Relire la pièce',cellule+' Relire la pièce');
    assert.throws(()=>preparer(source,op,jour));
  }
});
