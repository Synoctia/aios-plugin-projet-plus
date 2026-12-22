'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {appliquer,suivi,incidence}=require('../web/edition');
const jour='2026-12-22';
const fiche=['---','type: projet','statut: actif','maj: 2026-12-21','prochaine_etape: Libre','---',
  '## Jalons','- [x] Budget','- [ ] Pièces · 35 %','- [ ] Dépôt','## Tâches','- [ ] Libre','  - [ ] Note',''].join('\n');
const projet={slug:'essai',statut:'actif',maj:'2026-12-21',prochaine:'Libre',
  jalons:['Budget','Pièces','Dépôt'].map((nom,i)=>({ligne:i+7,nom,fait:!i,taches:[],pct:[100,35,0][i]})),
  taches:[{ligne:11,texte:'Libre',fait:false}],edition:{content:fiche}};
const statut=(statut,motif,reprise)=>appliquer(fiche,projet,{type:'statut',statut,motif,reprise},jour);
test('Statut, motif et date de reprise relus sans champ inconnu, conservation du corps et des fins de ligne',()=>{
  const text=appliquer(fiche.replaceAll('\n','\r\n'),projet,{type:'statut',statut:'en-pause',motif:'Délai fournisseur',reprise:'2027-01-03'},jour);
  assert(!text.replaceAll('\r\n','').includes('\n'));
  assert(text.startsWith(fiche.replace('actif','en-pause').replace('2026-12-21',jour).replaceAll('\n','\r\n')));
  assert.equal(suivi(text,'en-pause').reprise,'2027-01-03');
  assert.equal(suivi(text,'en-pause').motif,'Délai fournisseur');
  assert.equal(suivi(text,'bloque').motif,'');
  const actif=appliquer(text,{...projet,statut:'en-pause',maj:jour},{type:'statut',statut:'actif'},jour);
  assert.equal(actif,fiche.replace('2026-12-21',jour).replaceAll('\n','\r\n'));
});
test('Refus des statuts inconnus, motifs invalides ou absents, dates hors format et doublons',()=>{
  for(const s of ['en-pause','bloque','abandonne']){
    for(const m of ['','  ','x'.repeat(401),'test\n## Tâches','<b>abc</b>'])assert.throws(()=>statut(s,m));
  }
  assert.throws(()=>statut('archive'));
  assert.throws(()=>statut('bloque','Pièce','2027-01-01'));
  assert.throws(()=>statut('en-pause','Motif','2026-02-29'));
  for(const t of [fiche.replace('statut: actif','statut: actif\nstatut: clos'),fiche+'## Suivi du statut (Projets+)\nMes notes\n'])
    assert.throws(()=>appliquer(t,projet,{type:'statut',statut:'clos'},jour));
});
test('Modification du motif puis levée du blocage sans toucher aux annotations ni aux tâches',()=>{
  const original=statut('bloque','Document manquant')+'\n## Notes\nTexte libre\n';
  const p={...projet,statut:'bloque',maj:jour};
  const b=appliquer(original,p,{type:'statut',statut:'bloque',motif:'Attente du devis'},jour);
  assert.equal(b,original.replace('Document manquant','Attente du devis'));
  const r=appliquer(b,p,{type:'statut',statut:'actif'},jour);
  assert(r.includes('## Notes\nTexte libre\n'));
  assert(r.includes('prochaine_etape: Libre'));
  assert(!r.includes('Attente du devis'));
});
test('Ajout, déplacement, retour au pourcentage manuel, avertissement avant écriture',()=>{
  const op={type:'tache',ligne:null,jalon:8,texte:'Retrouver'};
  assert.deepEqual(incidence(projet,op),['Pièces · 35 % → 0 % (calcul sur les tâches)','Projet · 45 % → 33 %']);
  const p=structuredClone(projet);
  p.edition.content=appliquer(fiche,p,op,jour);
  p.jalons[1].taches=[{ligne:9,texte:'Retrouver',fait:false}];
  p.jalons[1].pct=0;
  assert.deepEqual(incidence(p,{...op,ligne:9,jalon:null}),['Pièces · 0 % → 35 % (taux manuel)','Projet · 33 % → 45 %']);
});
test('Clôture simultanée réservée à la dernière tâche du jalon et facultative',()=>{
  const p=structuredClone(projet);
  const t=fiche.replace('## Tâches','  - [ ] Valider\n## Tâches');
  p.jalons[2].taches=[{ligne:10,texte:'Valider',fait:false}];
  p.taches[0].ligne++;
  const op={type:'cocher',ligne:10,fait:true,clore:true};
  assert(appliquer(t,p,op,jour).includes('- [x] Dépôt\n  - [x] Valider'));
  assert(appliquer(t,p,{...op,clore:false},jour).includes('- [ ] Dépôt\n  - [x] Valider'));
  assert.throws(()=>appliquer(t,p,{...op,ligne:12},jour));
  p.jalons[2].taches.push({ligne:11,texte:'Autre',fait:false});
  p.taches[0].ligne++;
  assert.throws(()=>appliquer(t.replace('## Tâches','  - [ ] Autre\n## Tâches'),p,op,jour),/dernière tâche/);
});
