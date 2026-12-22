'use strict';
// État local hors des fichiers synchronisés par Git. Relire à chaque requête.
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const windows=process.platform==='win32';

function identite(root,smarty){
  if(!windows){
    const st=fs.statSync(root,{bigint:true});
    return {uid:process.getuid(),identite:st.dev+':'+st.ino};
  }
  // Même identité NTFS et mêmes ACL que l'installateur. Aucun chemin exécutable
  // ne vient du fichier d'activation, de la requête HTTP ou du répertoire courant.
  const chemins=(process.env.PATH||'').split(path.delimiter).filter(d=>path.isAbsolute(d));
  for(const exe of ['python.exe','py.exe']){
    for(const dir of chemins){
      const python=path.join(dir,exe);
      if(!fs.existsSync(python))continue;
      const script=path.join(__dirname,'windows_native.py');
      const args=['-I','-B','-S',script,root];
      if(smarty)args.push('--smarty');
      const data=execFileSync(python,args,{encoding:'utf8',windowsHide:true,
        timeout:12000,stdio:['ignore','pipe','pipe']});
      return JSON.parse(data);
    }
  }
  throw Error('Python introuvable pour vérifier les droits Windows.');
}

function instance(root,smarty=false){
  if(!['linux','win32'].includes(process.platform)||!path.isAbsolute(root)||fs.realpathSync(root)!==root)
    throw Error('Racine invalide.');
  const dir=path.join(root,'.git/projets-plus');
  const file=path.join(dir,'activation.json');
  const id=identite(root,smarty);
  for(const name of [dir,file]){
    const st=fs.lstatSync(name);
    if(fs.realpathSync(name)!==name||(!windows&&(st.uid!==id.uid||(st.mode&0o077)))||
       (name===dir?!st.isDirectory():!st.isFile()||st.nlink!==1||st.size>65536))
      throw Error('Activation locale invalide.');
  }
  const cfg=JSON.parse(fs.readFileSync(file,'utf8'));
  if(cfg.format!==1||cfg.racine!==root||cfg.uid!==id.uid||cfg.identite!==id.identite||
      !Number.isInteger(cfg.port)||cfg.port<1024||cfg.port>65535||typeof cfg.smarty!=='boolean'||(smarty&&!cfg.smarty))
    throw Error('Instance non autorisée.');
  return cfg;
}
function autorisee(root,req,smarty=false){
  try{
    const cfg=instance(root,smarty);
    return cfg.port===req?.socket?.localPort&&
      ['localhost:'+cfg.port,'127.0.0.1:'+cfg.port].includes(req.headers?.host);
  }catch{return false;}
}
module.exports={instance,autorisee};
