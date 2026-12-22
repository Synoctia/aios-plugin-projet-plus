'use strict';
// Le serveur local héberge Projets+ et Smarty dans le même processus.
// Ce module partagé reste en cache pendant les rechargements de routes.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const enCours=new Set();
const erreur=(message,status=409)=>Object.assign(Error(message),{status,public:message});
const {slugValide:identifiant}=require('../web/edition');
function cle(root,slug){
  if(!identifiant(slug))throw erreur('Identifiant de projet invalide.',400);
  return path.join(root,'projets',slug+'.md');
}

function lire(root){
  const plugin=path.join(root,'.git/projets-plus');
  const dossier=path.join(plugin,'verrous');
  const fichier=path.join(dossier,'verrous.json');
  try{
    if(fs.realpathSync(plugin)!==plugin)throw Error();
    const d=fs.lstatSync(dossier,{throwIfNoEntry:false});
    if(d&&(!d.isDirectory()||(process.platform!=="win32"&&d.uid!==process.getuid())))throw Error();
    const s=fs.lstatSync(fichier,{throwIfNoEntry:false});
    if(!s&&fs.existsSync(path.join(plugin,'activation.json')))throw Error();
    let liste=[];
    if(s){
      if(!s.isFile()||s.nlink!==1||(process.platform!=="win32"&&s.uid!==process.getuid())||s.size>1048576)throw Error();
      const data=JSON.parse(fs.readFileSync(fichier,'utf8'));
      if(data.version!==1||!Array.isArray(data.projets)||!data.projets.every(identifiant))throw Error();
      liste=data.projets;
    }
    return {dossier,fichier,projets:new Set(liste)};
  }catch{throw erreur('Impossible de vérifier le verrou du projet. Édition suspendue.',503);}
}
function verrouille(root,slug){
  cle(root,slug);
  return lire(root).projets.has(slug);
}
function regler(root,slug,valeur){
  if(enCours.has(cle(root,slug)))throw erreur('Enregistrement en cours. Réessaie dans un instant.');
  if(typeof valeur!=='boolean')throw erreur('Mode invalide.',400);
  const {dossier,fichier,projets}=lire(root);
  if(projets.has(slug)===valeur)return;
  if(valeur)projets.add(slug);else projets.delete(slug);
  const json=JSON.stringify({version:1,projets:[...projets].sort()});
  try{
    if(Buffer.byteLength(json)>1048576)throw Error();
    if(!fs.existsSync(dossier))fs.mkdirSync(dossier,{mode:0o700});
    const tmp=fichier+'.'+crypto.randomUUID()+'.tmp';
    fs.writeFileSync(tmp,json,{flag:'wx',mode:0o600,flush:true});
    fs.renameSync(tmp,fichier);
  }catch{throw erreur('Impossible de mémoriser le mode du projet.',503);}
}
async function avecEcriture(root,slug,action){
  const id=cle(root,slug);
  if(verrouille(root,slug))throw erreur('Projet verrouillé en lecture seule. Relis le projet.',423);
  if(enCours.has(id))throw erreur('Enregistrement en cours. Réessaie dans un instant.');
  enCours.add(id);
  try{return await action();}finally{enCours.delete(id);}
}
module.exports={identifiant,verrouille,regler,avecEcriture};
