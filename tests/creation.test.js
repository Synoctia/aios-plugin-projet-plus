'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {domaines,publier}=require('../lib/creation');
const routes=require('../routes');

function espace(t){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'projet-plus-test-'));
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
  fs.symlinkSync(cible,path.join(e.root,'projets/lien.md'));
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
