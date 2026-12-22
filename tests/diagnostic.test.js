'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const script=fs.readFileSync(require.resolve('../web/smarty.js'),'utf8');

// Exercer l’ouverture et le bouton Actualiser sans serveur ni appel fournisseur.
async function ouvrir(agents){
  const boutons=['codex','claude'].map(agent=>({dataset:{agent},setAttribute(){}}));
  const elements=new Map();
  function element(){
    return {
      contenu:[],parentElement:{},setAttribute(){},addEventListener(){},showModal(){this.open=true;},
      querySelector:element,querySelectorAll:s=>s==='[data-agent]'?boutons:[],
      replaceChildren(...enfants){this.contenu=enfants;},
      set textContent(s){this.contenu=[s];},
      get textContent(){return this.contenu.map(n=>typeof n==='string'?n:n.textContent).join(' ');},
      set innerHTML(_){throw Error('HTML interdit');}
    };
  }
  function champ(id){
    if(!elements.has(id))elements.set(id,element());
    return elements.get(id);
  }
  const window={},appels=[];
  async function fetch(url){
    appels.push(url);
    const data=url.includes('/etat?')?{agents,sources:[]}:{messages:[]};
    return {ok:true,json:async()=>data};
  }
  const document={getElementById:champ,createElement:element};
  const SuiviSmarty={actif:()=>true,rafraichir:async()=>{}};
  vm.runInNewContext(script,{window,document,SuiviSmarty,fetch,URLSearchParams,AbortSignal,clearTimeout});
  window.ProjetPlusSmarty.open({slug:'essai'});
  await new Promise(resolve=>setImmediate(resolve));
  return {boutons,appels,motif:champ('smarty-motif'),refresh:champ('smarty-refresh'),question:champ('smarty-question')};
}

test('La cause utile est affichée en texte, puis disparaît à la reconnexion',async()=>{
  const agents={codex:{motif:'Reconnecte <Codex>.'},claude:{motif:'Non pris en charge.',nonPrisEnCharge:true}};
  const {motif,boutons,refresh,question,appels}=await ouvrir(agents);
  assert.equal(motif.textContent,'Aucun agent disponible. Codex · Reconnecte <Codex>.');
  assert.match(boutons[1].title,/Non pris en charge/);
  assert.ok(boutons.every(b=>b.disabled)&&question.disabled&&!refresh.hidden);
  assert.equal(appels.length,1);
  agents.codex={disponible:true};
  await refresh.onclick();
  assert.equal(motif.textContent,'');
  assert.ok(!boutons[0].disabled&&boutons[1].disabled&&!question.disabled&&refresh.hidden);
  assert.match(appels.at(-1),/fil\?.*agent=codex/);
});

test('Les causes distinctes restent lisibles et les motifs identiques sont regroupés',async()=>{
  const agents={codex:{motif:'Connexion absente.'},claude:{motif:'Application absente.'}};
  const {motif,refresh}=await ouvrir(agents);
  assert.match(motif.textContent,/Codex · Connexion absente.*Claude Code · Application absente/);
  agents.claude.motif=agents.codex.motif;
  await refresh.onclick();
  assert.equal(motif.textContent,'Aucun agent disponible. Codex et Claude Code · Connexion absente.');
});

test('Ancienne réponse sans motif, le conseil générique et Actualiser restent disponibles',async()=>{
  const {motif,refresh}=await ouvrir({codex:{disponible:false}});
  assert.match(motif.textContent,/Vérifie l’installation et la connexion/);
  assert.equal(refresh.hidden,false);
});
