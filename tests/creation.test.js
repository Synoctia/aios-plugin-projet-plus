'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {domaines,publier,preparer,disponible}=require('../lib/creation');
const routes=require('../routes');

function espace(t){
  const root=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'projet-plus-test-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,'projets'));
  return {root,projets:new Map()};
}

test('Domaines du socle et du workspace, sans les autres tables',()=>{
  const content=['| Domaine | Description |','| --- | --- |','| operations | Administration |','',
    '| Type | Description |','| note | Notes |','','| Domaine | Description |','| operations | Admin |',
    '| site-web | Site |','| ../test | Test |'].join('\r\n');
  assert.deepEqual(domaines({lire:()=>({content})}),['operations','site-web']);
});
test('Une publication concurrente, même invisible dans l’inventaire, reste intacte',t=>{
  const e=espace(t),slug='test';
  publier(e,{slug,content:'première fiche'});
  assert.throws(()=>publier(e,{slug,content:'seconde fiche'}),{status:409});
  assert.equal(fs.readFileSync(path.join(e.root,'projets/test.md'),'utf8'),'première fiche');
  assert.deepEqual(fs.readdirSync(path.join(e.root,'projets')),['test.md']);
});
test('Un titre déjà utilisé par une archive au nom court reste réservé',t=>{
  const e=espace(t);
  e.projets.set('audio',{t:'Idée d’œuvre',h:{statut:'abandonne'}});
  assert.throws(()=>publier(e,{slug:'idee-d-oeuvre',content:'autre'}),{status:409});
});
test('Aucune écriture indirecte ou hors du dossier des projets',t=>{
  const e=espace(t),cible=path.join(e.root,'externe');
  const lien=path.join(e.root,'projets/lien.md');
  if(process.platform==='win32'){
    const vide=path.join(e.root,'vide');
    fs.mkdirSync(vide);
    fs.symlinkSync(vide,lien,'junction');
  }
  else fs.symlinkSync(cible,lien);
  assert.throws(()=>publier(e,{slug:'lien',content:'test'}),{status:409});
  assert.throws(()=>publier(e,{slug:'../externe',content:'test'}),{status:403});
  assert.equal(fs.existsSync(cible),false);
  assert.deepEqual(fs.readdirSync(path.join(e.root,'projets')),['lien.md']);
});
test('La création est indisponible hors du laboratoire même en accès local',async t=>{
  const {root}=espace(t);
  const outils={fichiers:()=>({root,files:[]}),statutsProjet:()=>({statuts:['actif'],fin:['clos']})};
  const req={method:'POST',socket:{localPort:50002},headers:{host:'localhost:50002',
    origin:'http://localhost:50002','content-type':'application/json'}};
  await assert.rejects(routes({outils}).post.creer({},{req}),{status:403});
  assert.deepEqual(fs.readdirSync(path.join(root,'projets')),[]);
});
test('Une jonction du dossier projets ne redirige aucune écriture',t=>{
  const e=espace(t),dossier=path.join(e.root,'projets'),cible=path.join(e.root,'à côté');
  fs.renameSync(dossier,cible);
  fs.symlinkSync(cible,dossier,process.platform==='win32'?'junction':'dir');
  assert.throws(()=>disponible(e,'test'),{status:403});
  assert.throws(()=>publier(e,{slug:'test',content:'test'}),{status:403});
  assert.deepEqual(fs.readdirSync(cible),[]);
});
test('Les nouveaux projets évitent les noms de périphériques Windows, même après normalisation',t=>{
  const e=espace(t);
  for(const titre of ['CON','Prn','Âux','Nul','COM1','lpt9','COM²']){
    const q={titre,domaine:'operations',resume:'',echeance:'',premiere:'Commencer'};
    assert.throws(()=>preparer(q,{}),{status:422,message:/réservé sous Windows/});
  }
  assert.throws(()=>publier(e,{slug:'aux',content:'test'}),{status:403});
  publier(e,{slug:'aux-arts',content:'test'});
  assert.deepEqual(fs.readdirSync(path.join(e.root,'projets')),['aux-arts.md']);
});
