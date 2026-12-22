'use strict';
// Client du service de Projets+. Ne lit aucun secret et ne modifie aucun fichier.
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../../../../..');
const [commande,empreinte,...reste]=process.argv.slice(2);

async function service(origin,route,body){
  const r=await fetch(origin+route,{
    redirect:'error',signal:AbortSignal.timeout(35000),
    ...(body?{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)}:{})
  });
  const result=await r.json();
  if(!r.ok||result.error)throw Error(result.error||'Service local indisponible.');
  return result;
}

async function main(){
  if(!['domaines','apercu','creer'].includes(commande)||reste.length||
    (commande==='creer'?!/^[a-f0-9]{64}$/.test(empreinte||''):empreinte!==undefined))
    throw Error('Commande attendue : domaines, apercu ou creer EMPREINTE.');
  if(fs.realpathSync.native(process.cwd())!==root)throw Error('Lance la commande depuis la racine de cet AIOS.');
  const {port}=require('../../../lib/instance').instance(root);
  if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Port local invalide.');
  const origin='http://127.0.0.1:'+port;
  const health=await service(origin,'/api/health');
  if(health.kit!==path.join(root,'plugins/interface'))throw Error('Ce serveur dessert un autre AIOS.');
  const base='/local/projet-plus';
  if(commande==='domaines'){
    const {domaines}=await service(origin,base);
    if(!domaines?.length)throw Error('Création indisponible dans cet AIOS.');
    return {domaines};
  }
  let plan;
  try{plan=JSON.parse(fs.readFileSync(0,'utf8').replace(/^\uFEFF/,''));}catch{throw Error('Plan JSON invalide.');}
  if(!plan||typeof plan!=='object'||Array.isArray(plan))throw Error('Objet JSON attendu.');
  plan={resume:'',echeance:'',jalons:[],taches:[],...plan};
  if(commande==='apercu')return service(origin,base+'/preparer',plan);
  const resultat=await service(origin,base+'/creer',{plan,empreinte});
  const lien=origin+'/plugins/projet-plus/?slug='+encodeURIComponent(resultat.slug);
  const fiche=await service(origin,base+'/lire?slug='+encodeURIComponent(resultat.slug));
  if(!fiche.edition||require('node:crypto').createHash('sha256').update(fiche.edition.content).digest('hex')!==empreinte)
    throw Error('Création signalée mais fiche différente à la relecture. Vérifie le projet.');
  return {...resultat,lien};
}
main().then(result=>console.log(JSON.stringify(result,null,2))).catch(e=>{
  console.error(e.message);
  if(commande==='creer')console.error('Vérifie la liste des projets avant toute nouvelle tentative.');
  process.exitCode=1;
});
