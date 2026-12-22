'use strict';
// Sans copie du laboratoire, Git utilise un dépôt vide temporaire.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const temp = fs.realpathSync.native(os.tmpdir());
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const exec = promisify(execFile);
const { historique } = require('../lib/historique');
const projet = { slug: 'controle-p0-sans-historique', livrables: [], sources: [] };
const rel = 'projets/controle-p0-sans-historique.md';
const outils = {
  git: async (root,args) => (await exec('git',['-C',root,...args], {
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot,
      GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '',
      GIT_TERMINAL_PROMPT:'0', GIT_CEILING_DIRECTORIES:temp }
  })).stdout
};

function temporaire(t) {
  const root = fs.mkdtempSync(path.join(temp,'projet-plus-test-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  return root;
}

test('sans dépôt ni journal, aucune entrée artificielle', async t => {
  const root = temporaire(t);
  const etat = await historique({root, o:outils, fichiers:new Map()}, projet, rel);
  assert.equal(etat.git,false);
  assert.deepEqual(etat.fil,[]);
  assert.equal(etat.avertissements.length,2);
});

test('projet jamais versionné, journal sans entrée liée', async t => {
  let root;
  if (process.env.AIOS_P0_COPIE) {
    root=fs.realpathSync.native(process.env.AIOS_P0_COPIE);
    assert.ok(root.startsWith(temp+path.sep));
    assert.match(path.basename(root),/^aios-lab-[a-zA-Z0-9-]+$/);
  } else {
    root=temporaire(t);
    await outils.git(root,['init','-q','--template=']);
  }
  const etat = await historique({root, o:{...outils,lire:()=>({content:'# Journal\n'})},
    fichiers:new Map([['journal/log.md',{}]])}, projet, rel);
  assert.equal(etat.git,true);
  assert.deepEqual(etat.fil,[]);
  assert.deepEqual(etat.avertissements,process.env.AIOS_P0_COPIE ? [] : ['Aucun historique Git lisible pour ce projet.']);
});
