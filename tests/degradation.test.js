'use strict';
// Aucune création de dépôt, aucune modification du lab. Git lit le dossier choisi.
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const exec = promisify(execFile);
const { historique } = require('../lib/historique');
const projet = { slug: 'controle-p0-sans-historique', livrables: [], sources: [] };
const rel = 'projets/controle-p0-sans-historique.md';
const outils = {
  git: async (root,args) => (await exec('git',['-C',root,...args], {
    env: { PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_TERMINAL_PROMPT:'0', GIT_CEILING_DIRECTORIES:'/tmp' }
  })).stdout
};

test('sans dépôt ni journal, aucune entrée artificielle', async () => {
  const etat = await historique({root:'/tmp', o:outils, fichiers:new Map()}, projet, rel);
  assert.equal(etat.git,false);
  assert.deepEqual(etat.fil,[]);
  assert.equal(etat.avertissements.length,2);
});

test('projet jamais versionné dans le lab restauré, journal sans entrée liée', {
  skip: !process.env.AIOS_P0_COPIE
}, async () => {
  const root=process.env.AIOS_P0_COPIE;
  assert.match(root,/^\/tmp\/[a-zA-Z0-9._/-]+\/aios-lab-[a-zA-Z0-9-]+$/);
  const etat = await historique({root, o:{...outils,lire:()=>({content:'# Journal\n'})},
    fichiers:new Map([['journal/log.md',{}]])}, projet, rel);
  assert.equal(etat.git,true);
  assert.deepEqual(etat.fil,[]);
  assert.deepEqual(etat.avertissements,[]);
});
