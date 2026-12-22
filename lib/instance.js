'use strict';
// État local hors des fichiers synchronisés par Git. Relire à chaque requête.
const fs=require('node:fs');
const path=require('node:path');
function instance(root){
  if(process.platform!=='linux'||!path.isAbsolute(root)||fs.realpathSync(root)!==root)throw Error('Racine invalide.');
  const dir=path.join(root,'.git/projets-plus');
  const file=path.join(dir,'activation.json');
  const uid=process.getuid();
  for(const name of [dir,file]){
    const st=fs.lstatSync(name);
    if(fs.realpathSync(name)!==name||st.uid!==uid||(st.mode&0o077)||
       (name===dir?!st.isDirectory():!st.isFile()||st.nlink!==1||st.size>65536))
      throw Error('Activation locale invalide.');
  }
  const cfg=JSON.parse(fs.readFileSync(file,'utf8'));
  const st=fs.statSync(root,{bigint:true});
  if(cfg.format!==1||cfg.racine!==root||cfg.uid!==uid||cfg.identite!==st.dev+':'+st.ino||
      !Number.isInteger(cfg.port)||cfg.port<1024||cfg.port>65535||typeof cfg.smarty!=='boolean')
    throw Error('Instance non autorisée.');
  return cfg;
}
function autorisee(root,req,smarty=false){
  try{
    const cfg=instance(root);
    return (!smarty||cfg.smarty)&&cfg.port===req?.socket?.localPort&&
      ['localhost:'+cfg.port,'127.0.0.1:'+cfg.port].includes(req.headers?.host);
  }catch{return false;}
}
module.exports={instance,autorisee};
