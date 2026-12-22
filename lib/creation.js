'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {nomReserveWindows}=require('./projets');
const {randomUUID}=require('node:crypto');
const {slugValide,verifierProjet,date}=require('../web/edition');
const erreur=(status,message)=>Object.assign(Error(message),{status,public:message});
const conflit=()=>erreur(409,'Ce nom est déjà utilisé. Vérifie aussi les archives ou précise le nom du projet.');

function domaines(outils){
  const liste=new Set();
  let table=false;
  for(const ligne of outils.lire('systeme/metadonnees.md').content.split(/\r?\n/)){
    const cellule=/^\s*\|\s*([^|]+)\|/.exec(ligne)?.[1].trim();
    if(!cellule)table=false;
    else if(cellule==='Domaine')table=true;
    else if(table&&slugValide(cellule))liste.add(cellule);
  }
  return [...liste].sort((a,b)=>a.localeCompare(b,'fr'));
}

function identifiant(titre){
  return titre.toLowerCase().replace(/œ/g,'oe').replace(/æ/g,'ae').normalize('NFKD')
    .replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
}

const texte=v=>typeof v==='string'&&!/[\p{C}\u2028\u2029<>]/u.test(v);
const exact=(q,cles)=>q&&typeof q==='object'&&!Array.isArray(q)&&
  Object.keys(q).length===cles.length&&cles.every(k=>Object.hasOwn(q,k));
function listeTaches(liste){
  if(!Array.isArray(liste)||!liste.every(t=>texte(t)&&t.trim()&&t.trim().length<=240))
    throw erreur(422,'Chaque tâche demande un intitulé de 1 à 240 caractères sur une ligne.');
  return liste.map(t=>t.trim());
}
function verifierDate(valeur){
  try{date(valeur);}catch{throw erreur(422,'Indique une échéance valide.');}
}
function jalonsDuPlan(valeurs){
  if(!Array.isArray(valeurs))throw erreur(422,'Liste des jalons invalide.');
  const noms=new Set();
  return valeurs.map(j=>{
    if(!exact(j,['nom','date','taches'])||!texte(j.nom)||!j.nom.trim()||j.nom.length>200||j.nom.includes('·'))
      throw erreur(422,'Vérifie les noms des jalons et leurs champs.');
    const nom=j.nom.trim(),cle=nom.toLowerCase();
    if(noms.has(cle))throw erreur(422,'Deux jalons portent le même nom.');
    noms.add(cle);
    verifierDate(j.date);
    return {nom,date:j.date,taches:listeTaches(j.taches)};
  });
}

// Le formulaire fournit une première tâche. La skill peut préparer un plan complet.
function preparer(q,outils,plan=false){
  const commun=['titre','domaine','resume','echeance'];
  if(!exact(q,commun.concat(plan?['jalons','taches']:['premiere']))||!commun.every(k=>texte(q[k])))
    throw erreur(400,'Utilise des champs de texte sur une seule ligne, sans balise.');
  const titre=q.titre.trim(),resume=q.resume.trim()||titre;
  const jalons=plan?jalonsDuPlan(q.jalons):[],taches=listeTaches(plan?q.taches:[q.premiere]);
  const premiere=jalons.find(j=>j.taches.length)?.taches[0]||taches[0];
  const slug=identifiant(titre);
  if(!slugValide(slug)||titre.length>120||/(^|-)(secrets?|api-keys?)(-|$)|credential|apikey/.test(slug))
    throw erreur(422,'Choisis un autre nom de projet, avec des lettres ou des chiffres et 120 caractères maximum.');
  if(nomReserveWindows(slug))throw erreur(422,'Ce nom est réservé sous Windows. Précise le nom du projet.');
  if(!premiere||premiere.length>240||resume.length>300)
    throw erreur(422,'Indique une première tâche de 240 caractères au plus et limite l’objectif à 300 caractères.');
  if(!domaines(outils).includes(q.domaine))throw erreur(422,'Choisis un domaine existant.');
  verifierDate(q.echeance);
  const etapes=jalons.flatMap(j=>['- [ ] '+j.nom+(j.date?' · '+j.date:''),
    ...j.taches.map(t=>'  - [ ] '+t)]);
  const jour=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'});
  const content=['---','type: projet','resume: '+resume,'domaine: '+q.domaine,'statut: actif',
    ...(q.echeance?['echeance: '+q.echeance]:[]),'prochaine_etape: '+premiere,'cree: '+jour,'maj: '+jour,
    '---','# '+titre,'','## Le projet','',resume,'','## Jalons',...etapes,'','## Tâches',...taches.map(t=>'- [ ] '+t),'',
    '## Décisions','','## Livrables','','## Sources','','## Historique',''].join('\n');
  // Refuser une saisie que le lecteur d’Interface interpréterait autrement.
  if(Buffer.byteLength(content)>24576)throw erreur(422,'Réduis le plan pour garder une fiche de 24 Kio au maximum.');
  const p=outils.lireProjet(content);
  const conformes=(items,attendus)=>items.length===attendus.length&&items.every((t,i)=>!t.fait&&t.texte===attendus[i]);
  if(p.titre!==titre||p.header.resume!==resume||p.header.prochaine_etape!==premiere||
     !conformes(p.taches,taches)||p.jalons.length!==jalons.length||
     p.jalons.some((j,i)=>j.fait||j.nom!==jalons[i].nom||(j.date||'')!==jalons[i].date||!conformes(j.taches,jalons[i].taches)))
    throw erreur(422,'Vérifie les guillemets, les crochets et les signes # dans les champs.');
  verifierProjet(content,{slug,maj:jour,prochaine:premiere,echeance:q.echeance,jalons:p.jalons,taches:p.taches});
  return {slug,content};
}

function disponible(espace,slug){
  if(!slugValide(slug)||nomReserveWindows(slug))throw erreur(403,'Identifiant de projet invalide.');
  const dossier=path.join(espace.root,'projets');
  if(fs.realpathSync.native(dossier)!==dossier||!fs.lstatSync(dossier).isDirectory())
    throw erreur(403,'Dossier des projets indisponible.');
  for(const [id,f] of espace.projets){
    if(id===slug||identifiant(f.t||'')===slug)throw conflit();
  }
  if(fs.lstatSync(path.join(dossier,slug+'.md'),{throwIfNoEntry:false}))throw conflit();
}

function publier(espace,{slug,content}){
  const dossier=path.join(espace.root,'projets');
  const temporaire=path.join(dossier,'.projet-'+randomUUID()+'.tmp');
  let cree=false;
  try{
    disponible(espace,slug);
    const fd=fs.openSync(temporaire,'wx',0o600);
    cree=true;
    try{fs.writeFileSync(fd,content);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
    // Le lien publie une fiche complète, sans remplacer un fichier, même concurrent.
    fs.linkSync(temporaire,path.join(dossier,slug+'.md'));
  }catch(e){
    if(e.code==='EEXIST')throw conflit();
    if(e.public)throw e;
    throw erreur(503,'Impossible de créer la fiche dans le dossier des projets.');
  }finally{if(cree)fs.unlinkSync(temporaire);}
}
module.exports={domaines,preparer,disponible,publier};
