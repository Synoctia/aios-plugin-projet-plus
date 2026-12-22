/* Adaptateur entre la discussion, le bloc À examiner et les cartes. */
window.SuiviSmarty=(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  let items=[],projetPlus,version=0,enregistrement=false,affiches=[],projet,erreur='';
  const actif=slug=>!!slug&&slug===projet&&slug===projetPlus.slug();
  function verifier(p){
    if(!actif(p?.projet))throw Error('Le projet a changé. Rouvre ses propositions.');
  }
  const pending=p=>p.statut==='en-attente';
  const attente=()=>actif(projet)?items.filter(pending):[];
  const derniere=()=>actif(projet)&&projetPlus.modifiable()?items.find(p=>p.annulable):undefined;
  async function local(slug,route,body,params={}){
    const path=body?route:route+'?'+new URLSearchParams({slug,...params});
    const res=await fetch('/local/smarty/'+path,{cache:'no-store',signal:AbortSignal.timeout(route==='propositions'?3000:32000),
      ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,slug})}:{})});
    const result=await res.json().catch(()=>null);
    if(!res.ok||!result||result.error)throw Error(result?.error||'Propositions indisponibles.');
    return result;
  }
  async function charger(slug,signal){
    if(signal?.aborted)return false;
    const n=++version;
    if(projet!==slug){
      projet=slug;
      items=[];
      affiches=[];
      erreur='';
      $('smarty-liste').hidden=true;
      $('smarty-origine').close();
    }
    // Le même projet peut être relu après le retrait de Smarty.
    if(!slug)return false;
    try{
      const data=await local(slug,'propositions');
      if(n!==version||signal?.aborted)return false;
      items=data.propositions.map(p=>({...p,projet:slug}));
      erreur='';
    }catch(e){
      if(n!==version||signal?.aborted)return false;
      erreur=e.message;items=[];
    }
    $('smarty-liste').hidden=!items.length;
    $('smarty-liste').textContent='Propositions en attente · '+items.filter(pending).length;
    $('smarty-mode-propositions').title=erreur||'Préparer des changements à examiner sans modifier la fiche';
    return true;
  }
  function groupe(ids){
    return items.filter(p=>ids.includes(p.id));
  }
  // Pendant l’attente, une autre fiche peut avoir pris la place du projet initial.
  async function actualiser(slug){
    return actif(slug)&&await charger(slug)&&actif(slug);
  }
  async function revue(toutes=false){
    if(!await actualiser(projetPlus.slug()))return;
    if(erreur||!projetPlus.autorise())return projetPlus.info(erreur||'Rouvre le projet.',true);
    affiches=(toutes?items:attente()).map(p=>p.id);
    CartesSmarty.ouvrir(groupe(affiches),cb);
  }
  function origine(p){
    verifier(p);
    const d=$('smarty-origine');
    $('so-auteur').textContent=(p.agent==='codex'?'Codex':'Claude Code')+' · '+new Date(p.cree).toLocaleString('fr-FR');
    $('so-question').textContent=p.question;
    $('so-reponse').replaceChildren(window.smartyMarkdown(p.resume||'Voir les propositions de cette demande.'));
    d.showModal();
  }
  async function rafraichir(slug){
    if(!await actualiser(slug))return;
    projetPlus.compteur();
    if($('smarty-dialog').open)ProjetPlusSmarty.cartes();
    if($('smarty-propositions')?.open)CartesSmarty.ouvrir(groupe(affiches),cb);
  }
  async function decider(p,action,op=p?.op){
    verifier(p);
    if(action==='accepter'&&op.type==='debloquer'){
      if(!await ConfirmationProjetPlus.demander({titre:'Lever le blocage ?',contexte:projetPlus.titre(),
        sujet:'Le projet repassera en statut actif. Ses tâches resteront inchangées.',libelleActuel:'Motif du blocage',
        actuel:p.avant.replace(/^Bloqué(?: · )?/,'')||'Motif non renseigné',confirmation:'Lever le blocage'}))return;
    }
    if(action==='annuler'||action==='refuser'){
      if(!await ConfirmationProjetPlus.proposition(p,action))return;
    }
    if(enregistrement)throw Error('Enregistrement en cours.');
    verifier(p);
    if(!projetPlus.autorise())throw Error('Rouvre le projet.');
    if(action!=='refuser'&&!projetPlus.modifiable())throw Error('Le projet est en lecture seule.');
    enregistrement=true;
    projetPlus.verrou(true);
    try{
      const result=await local(p.projet,'decider',{id:p.id,base:p.base,op,action});
      verifier(p);
      if(action!=='refuser')await projetPlus.relire(result.base);
      await rafraichir(p.projet);
      verifier(p);
      if($('smarty-dialog').open&&!$('smarty-propositions')?.open){
        const carte=Array.from($('smarty-fil').querySelectorAll('[data-proposition]')).find(el=>el.dataset.proposition===p.id);
        const bilan=carte?.parentElement.querySelector('.sp-bilan');
        (bilan||carte)?.scrollIntoView({block:'nearest'});
      }
      projetPlus.info(result.index===false?'Modification enregistrée. Index à vérifier.':
        action==='annuler'?'Modification annulée.':action==='refuser'?'Proposition refusée.':'Modification enregistrée.');
    }catch(e){
      projetPlus.info(e.message,true);
      throw e;
    }finally{enregistrement=false;projetPlus.verrou(false);}
  }
  const cb={
    decider,origine,attente,livrables:()=>projetPlus.livrables(),
    titre:()=>projetPlus.titre(),
    modifiable:()=>projetPlus.modifiable(),archive:()=>projetPlus.archive(),
    deverrouiller:()=>projetPlus.deverrouiller(),
    bilan(liste){
      // Dernière demande en premier, ordre de création au sein de chaque demande.
      const lots=new Map(liste.map(p=>[p.lot,[]]));
      for(const p of items)lots.get(p.lot)?.push(p);
      return [...lots.values()].reverse().flat();
    },
    apercu(p,op){
      verifier(p);
      return local(p.projet,'apercu',{id:p.id,base:p.base,op});
    },
    voir(p){
      verifier(p);
      const ids=$('smarty-propositions')?.open?[...affiches]:items.filter(x=>x.lot===p.lot).map(x=>x.id);
      projetPlus.voir(p.op,async()=>{
        if(!await actualiser(p.projet))return;
        if(erreur||!projetPlus.autorise())return projetPlus.info(erreur||'Rouvre le projet.',true);
        affiches=ids;
        CartesSmarty.ouvrir(groupe(ids),cb);
        const cible=Array.from($('smarty-propositions').querySelectorAll('[data-proposition]'))
          .find(c=>c.dataset.proposition===p.id);
        const historique=cible?.closest('details');
        if(historique)historique.open=true;
        cible?.focus({preventScroll:true});
        cible?.scrollIntoView({block:'nearest'});
      });
    }
  };
  function cartes(slug,ids){
    const groupeVisible=actif(slug)?groupe(ids):[];
    return CartesSmarty.cartes(groupeVisible,cb);
  }
  function resume(){
    const liste=attente(),n=liste.length;
    const types={terminer:'tâche à terminer','terminer-sous-tache':'sous-tâche à terminer',debloquer:'déblocage',ajouter:'ajout',modifier:'modification',priorite:'priorité',deplacer:'déplacement'};
    const detail=Object.entries(types).map(([type,nom])=>{
      const nb=liste.filter(p=>p.op.type===type).length;
      return nb?nb+' '+(nb>1?(nom.includes(' à ')?nom.replace(' à ','s à '):nom+'s'):nom):'';
    }).filter(Boolean).join(' · ');
    return {n,titre:n+' proposition'+(n>1?'s':'')+' de Smarty',detail};
  }
  // Une demande peut se terminer après fermeture de la conversation.
  function suivre(slug,agent){
    const verifier=async()=>{
      try{
        if(!actif(slug))return;
        const fil=await local(slug,'fil',null,{agent});
        if(fil.enCours)setTimeout(verifier,1800);
        else if(actif(slug)&&projetPlus.autorise()&&(!$('smarty-dialog').open||!document.querySelector('[data-agent='+agent+'][aria-pressed=true]')))await rafraichir(slug);
      }catch{}
    };
    setTimeout(verifier,1600);
  }
  document.addEventListener('click',async e=>{
    const button=e.target.closest('button[data-unlock]');
    if(!button||!actif(projet))return;
    try{await projetPlus.deverrouiller();}
    catch(error){button.closest('.sp-locked').querySelector('span').textContent=error.message;}
  });
  $('smarty-liste').onclick=()=>revue(true);
  $('so-fermer').onclick=()=>$('smarty-origine').close();
  return {init(api){projetPlus=api;},actif,charger,rafraichir,cartes,revue,resume,derniere,suivre,
    annuler:()=>decider(derniere(),'annuler').catch(e=>projetPlus.info(e.message,true))};
})();
