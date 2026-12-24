'use strict';
// Projets+, adaptation de Projets 1.0.0, Thomas Richard (MIT, voir LICENSE).
const fs=require('node:fs');
const path=require('node:path');
const version=fs.readFileSync(path.join(__dirname,'VERSION'),'utf8').trim();
const {createHash}=require('node:crypto');
// Interface recharge uniquement routes.js lors d'une livraison locale.
for(const nom of ['./lib/creation','./lib/livrables','./lib/projets','./lib/historique','./web/edition'])delete require.cache[require.resolve(nom)];
const creation=require('./lib/creation');
const {carte,enrichir}=require('./lib/livrables');
const {inventaire,detail,estArchive}=require('./lib/projets');
const {historique}=require('./lib/historique');
const {verifierProjet,appliquer,choix}=require('./web/edition');
const {identifiant,regler,verrouille,avecEcriture}=require('./lib/acces');

const {instance,autorisee}=require('./lib/instance');
// Smarty est facultatif. Vérifier ses fichiers à chaque lecture permet de
// détecter un retrait ou un ajout avec « Relire », sans charger le plugin.
function smartyInstalle(root){
  try{
    return ['PLUGIN.md','routes.js'].every(nom=>{
      const fichier=path.join(root,'plugins','smarty',nom);
      return fs.realpathSync.native(fichier)===fichier && fs.statSync(fichier).isFile();
    })&&instance(root,true).smarty;
  }catch{return false;}
}
function acces(espace,fiche,projet){
  if(!identifiant(projet.slug)||fiche.p!=='projets/'+projet.slug+'.md')return;
  const doc=espace.o.lire(fiche.p);
  projet.smarty=smartyInstalle(espace.root);
  projet.archive=estArchive(projet.statut,espace.fin);
  try{
    const chemin=path.join(espace.root,fiche.p);
    const st=fs.lstatSync(chemin);
    if(!doc.editable||doc.path!==fiche.p||!doc.hash||!st.isFile()||st.nlink!==1||
       fs.realpathSync.native(chemin)!==chemin)throw Error();
    verifierProjet(doc.content,projet);
    projet.verrouille=verrouille(espace.root,projet.slug);
    projet.edition={hash:doc.hash,content:doc.content};
  }catch(e){
    projet.verrouille=true;
    projet.avertissements.push(e.public||'Édition indisponible. Vérifie la structure de cette fiche projet.');
  }
}
function controleLocal(req){
  const port=req?.socket?.localPort;
  const h=req?.headers;
  if(req?.method!=='POST'||!Number.isInteger(port)||!['127.0.0.1:'+port,'localhost:'+port].includes(h?.host)||
     h.origin!=='http://'+h.host||!/^application\/json\b/i.test(h['content-type']||''))throw erreur(403,'Requête locale requise.');
}
function controle(req,q){
  controleLocal(req);
  if(!identifiant(q?.slug)||typeof q.base!=='string')throw erreur(400,'Projet ou version invalide.');
}
async function officiel(req,route,body){
  const origin='http://127.0.0.1:'+req.socket.localPort;
  const headers={'content-type':'application/json',origin};
  if(req.headers['x-sm4rt-token'])headers['x-sm4rt-token']=req.headers['x-sm4rt-token'];
  const r=await fetch(origin+'/local/'+route,{method:'POST',headers,body:JSON.stringify(body),
    signal:AbortSignal.timeout(25000),redirect:'error'});
  const data=await r.json();
  if(!r.ok||!data.ok)throw erreur(r.status===409?'La fiche a changé. Relis le projet.':data.error||'Écriture refusée.',r.status||503);
  return data;
}

module.exports=({outils,racine,dossier}={})=>{
  if(racine&&(dossier!==__dirname||dossier!==path.join(racine,'plugins/projet-plus')))
    throw Error('Emplacement de Projets+ invalide.');
  function actif(root,req){
    return racine===root&&autorisee(root,req);
  }
  const annulations=new Map();
  function lecture(action) {
    return async (query, contexte) => {
      // Interface 1.2.1 distribue aussi des verbes autres que GET vers routes.get.
      if (contexte?.req?.method !== 'GET') throw erreur(405, 'Projets+ accepte uniquement GET.');
      const necessaires = ['fichiers', 'cible', 'lire', 'lireProjet', 'statutsProjet', 'lien'];
      if (necessaires.some(n => typeof outils?.[n] !== 'function')) {
        throw erreur(503, 'Interface incompatible. Les outils de lecture des projets sont incomplets.');
      }
      try {
        const espace = inventaire(outils);
        const active=actif(espace.root,contexte.req);
        if(racine&&!active)throw erreur(403,'Instance de Projets+ non activée.');
        if (!action) {
          const projets = [];
          for (const [slug, fiche] of espace.projets) {
            try {
              const projet=detail(espace,slug,fiche,false);
              const action=choix(null,projet).cible?.t.texte||projet.prochaine;
              projets.push({...carte(espace,projet),action});
            } catch {
              espace.avertissements.push('Fiche illisible · ' + slug);
            }
          }
          let domaines=[];
          if(active&&espace.statuts.includes('actif')){
            try{domaines=creation.domaines(outils);}catch{}
            if(!domaines.length)espace.avertissements.push('Création indisponible. Vérifie les domaines dans les réglages.');
          }
          return { version, projets, domaines, clients:active&&domaines.length>0, statuts: espace.statuts, fin: espace.fin, avertissements: espace.avertissements };
        }
        const { slug } = query || {};
        if (typeof slug !== 'string' || !slug || /[\\/\x00-\x1f]/.test(slug)) {
          throw erreur(400, 'Identifiant de projet invalide.');
        }
        const fiche = espace.projets.get(slug);
        if (!fiche) throw erreur(404, 'Projet introuvable.');
        if (action === 'historique') return await historique(espace, detail(espace, slug, fiche, false), fiche.p);
        // Une seule lecture par fiche pour les aperçus, les statuts et les empreintes.
        // Durée de vie limitée à cette requête.
        const lectures = new Map();
        const o = { ...outils, lire(p) {
          if (!lectures.has(p)) lectures.set(p, outils.lire(p));
          return lectures.get(p);
        } };
        const lecture = { ...espace, o };
        const projet = detail(lecture, slug, fiche, true);
        if(active)acces(lecture,fiche,projet);
        return enrichir(lecture, projet);
      } catch (e) {
        // Ne pas faire remonter les chemins absolus, ni le détail d'une erreur système.
        if (e instanceof ErreurProjetPlus) throw e;
        throw erreur(503, 'Lecture du projet indisponible. Vérifie le dossier et la version d’Interface.');
      }
    };
  }
  async function creer(q,{req}={},apercu=false){
    controleLocal(req);
    try{
      const espace=inventaire(outils);
      if(!actif(espace.root,req)||!espace.statuts.includes('actif'))throw erreur(403,'Création indisponible.');
      const plan=apercu||Object.hasOwn(q||{},'plan');
      const fiche=creation.preparer(apercu?q:plan?q.plan:q,outils,plan);
      const {slug,content}=fiche;
      if(plan){
        const empreinte=createHash('sha256').update(content).digest('hex');
        if(apercu){
          creation.disponible(espace,slug);
          return {ok:true,slug,content,empreinte};
        }
        if(q.empreinte!==empreinte||Object.keys(q).length!==2)
          throw erreur(409,'Le plan a changé. Présente un nouvel aperçu avant de créer le projet.');
      }
      return await avecEcriture(espace.root,slug,async()=>{
        creation.publier(espace,fiche);
        // Interface exige un fichier existant. L’empreinte évite d’écraser une
        // modification concurrente et la sauvegarde déclenche l’index officiel.
        const rel='projets/'+slug+'.md',base=createHash('sha1').update(content).digest('hex');
        let indexe=false;
        try{
          const r=await officiel(req,'files/save',{path:rel,base,content});
          indexe=r.path===rel&&r.hash===base&&r.index?.ok===true;
        }catch{} // La création est acquise, même si l’indexation échoue.
        return {ok:true,slug,indexe,hash:base};
      });
    }catch(e){
      if(e instanceof ErreurProjetPlus)throw e;
      throw erreur(e.public?e.status:503,e.public||'Création indisponible. Relis la liste des projets.');
    }
  }
  function ecriture(action){
    return async(q,{req}={})=>{
      controle(req,q);
      const {slug,base}=q;
      const espace=inventaire(outils),fiche=espace.projets.get(slug);
      if(!fiche||!actif(espace.root,req))throw erreur(403,'Projet indisponible.');
      const p=detail(espace,slug,fiche,false);
      acces(espace,fiche,p);
      if(!p.edition)throw erreur(403,'Cette fiche ne peut pas être modifiée.');
      if(p.edition.hash!==base)throw erreur(409,'La fiche a changé. Relis le projet.');
      // L'archive est indépendante du verrou manuel et contrôlée sur la fiche relue.
      if(p.archive){
        const restaurer=q.op?.type==='statut'&&q.op.statut==='actif';
        const annuler=q.op?.type==='undo'&&annulations.get(slug)?.archivage===true;
        const retirerVerrou=action==='mode'&&p.verrouille&&q.verrouille===false;
        if(!retirerVerrou&&!(action==='enregistrer'&&(restaurer||annuler)))
          throw erreur(423,'Projet archivé. Restaure-le avant de le modifier.');
      }
      if(action==='mode'){
        regler(espace.root,slug,q.verrouille);
        return {ok:true,verrouille:q.verrouille};
      }
      return avecEcriture(espace.root,slug,async()=>{
        if(action==='document'){
          const d=enrichir(espace,p).livrables.find(d=>d.chemin===q.fiche);
          if(!d?.commentable||d.hash!==q.hash)throw erreur(409,'Livrable modifié ou indisponible.');
          if(q.action==='valider'&&d.hash&&d.statut==='a-valider')
            return officiel(req,'outbox/valider',{chemins:[d.chemin]});
          if(q.action==='commenter'&&typeof q.texte==='string'&&q.texte.trim()&&q.texte.length<=4000)
            return officiel(req,'commentaires',{action:'ajouter',fiche:d.chemin,texte:q.texte});
          throw erreur(400,'Action indisponible.');
        }
        // Le navigateur décrit le geste. Ni chemin d’écriture ni corps Markdown libre.
        const undo=q.op?.type==='undo';
        let content;
        if(undo){
          const derniere=annulations.get(slug);
          if(derniere?.hash!==base)throw erreur(409,'Annulation indisponible. Relis le projet.');
          content=derniere.content;
        }else{
          try{
            if(q.op?.type==='statut'&&!espace.statuts.includes(q.op.statut))throw Error();
            content=appliquer(p.edition.content,p,q.op,q.date);
            const d=outils.lireProjet(content),h=d.header;
            if(q.op.type==='statut'&&h.statut!==q.op.statut)throw Error();
            verifierProjet(content,{slug,maj:h.maj||'',prochaine:h.prochaine_etape||'',
              echeance:h.echeance||'',jalons:d.jalons,taches:d.taches});
          }catch{throw erreur(422,'Modification incompatible avec la structure de la fiche. Vérifie les champs.');}
        }
        const hash=createHash('sha1').update(content).digest('hex');
        if(q.hash!==hash)throw erreur(409,'L’aperçu a changé. Relis le projet.');
        const result=await officiel(req,'files/save',{path:fiche.p,base,content});
        if(result.path!==fiche.p||result.hash!==hash)throw erreur(409,'La fiche a changé pendant la sauvegarde. Relis le projet.');
        if(undo)annulations.delete(slug);
        else annulations.set(slug,{hash,content:p.edition.content,
          archivage:!p.archive&&q.op.type==='statut'&&estArchive(q.op.statut,espace.fin)});
        return result;
      });
    };
  }
  return {
    get:Object.assign(Object.create(null),{'':lecture(),lire:lecture('lire'),historique:lecture('historique')}),
    post:Object.assign(Object.create(null),{mode:ecriture('mode'),enregistrer:ecriture('enregistrer'),document:ecriture('document'),creer,preparer:(q,ctx)=>creer(q,ctx,true)})
  };
};
class ErreurProjetPlus extends Error {}
function erreur(status,message){return Object.assign(new ErreurProjetPlus(message),{status});}
